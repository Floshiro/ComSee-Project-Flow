import { IStorage } from "../storage";
import * as fs from "fs";
import * as path from "path";
import { nanoid } from "nanoid";

interface EmailAttachment {
  name?: string;
  filename?: string;
  url?: string;
  data?: any; // peut être string, Buffer, ou objet avec data.data
  mimeType?: string;
  size?: number;
}

interface IncomingEmail {
  from: string;
  to: string;
  subject: string;
  text?: string;
  html?: string;
  messageId?: string;
  date?: string;
  attachments?: EmailAttachment[];
}

interface EmailToTaskResult {
  success: boolean;
  taskId?: number;
  message: string;
  error?: string;
}

export class EmailToTaskService {
  constructor(private storage: IStorage) {}

  async processIncomingEmail(emailData: IncomingEmail): Promise<EmailToTaskResult> {
    try {
      const targetEmail = this.extractTargetEmail(emailData.to);
      
      const config = await this.storage.getEmailIntegrationConfigByTargetEmail(targetEmail);
      
      if (!config) {
        return {
          success: false,
          message: `No email integration found for ${targetEmail}`,
        };
      }

      if (!config.isActive) {
        return {
          success: false,
          message: `Email integration for ${targetEmail} is inactive`,
        };
      }

      if (emailData.messageId) {
        const alreadyProcessed = await this.storage.checkEmailProcessed(emailData.messageId);
        if (alreadyProcessed) {
          return {
            success: false,
            message: `Email already processed (messageId: ${emailData.messageId})`,
          };
        }
      }

      const taskTitle = this.extractTaskTitle(emailData.subject);
      const taskDescription = this.extractTaskDescription(emailData);

      const taskData = {
        title: taskTitle,
        description: taskDescription,
        status: config.defaultStatus || "todo",
        priority: config.defaultPriority || "medium",
        projectId: config.projectId,
        assigneeId: config.assigneeId || null,
        position: 0,
        completed: false,
      };

      const task = await this.storage.createTask(taskData);

      if (emailData.attachments && emailData.attachments.length > 0) {
        await this.processAttachments(emailData.attachments, task.id, emailData.from);
      }

      if (emailData.messageId) {
        await this.storage.markEmailAsProcessed({
          messageId: emailData.messageId,
          emailIntegrationConfigId: config.id,
          taskId: task.id,
          fromEmail: emailData.from,
          subject: emailData.subject,
        });
      }

      const attachmentCount = emailData.attachments?.length || 0;
      const message = attachmentCount > 0
        ? `Task created successfully from email: ${taskTitle} (${attachmentCount} attachment${attachmentCount > 1 ? 's' : ''})`
        : `Task created successfully from email: ${taskTitle}`;

      return {
        success: true,
        taskId: task.id,
        message,
      };
    } catch (error: any) {
      console.error("Error processing email to task:", error);
      return {
        success: false,
        message: "Failed to process email",
        error: error.message,
      };
    }
  }

  private extractTargetEmail(toField: string): string {
    const emailMatch = toField.match(/<(.+?)>/) || toField.match(/([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/);
    return emailMatch ? emailMatch[1] : toField.trim();
  }

  private extractTaskTitle(subject: string): string {
    if (!subject || subject.trim() === "") {
      return "Email sans objet";
    }
    
    let cleanSubject = subject.trim();
    cleanSubject = cleanSubject.replace(/^(Re:|Fwd:|RE:|FW:)\s*/gi, "");
    
    if (cleanSubject.length > 100) {
      cleanSubject = cleanSubject.substring(0, 97) + "...";
    }
    
    return cleanSubject;
  }

  private async processAttachments(
    attachments: EmailAttachment[],
    taskId: number,
    uploadedBy: string
  ): Promise<void> {
    try {
      const uploadsDir = path.join(process.cwd(), 'uploads');
      
      // Créer le répertoire uploads s'il n'existe pas
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      for (let i = 0; i < attachments.length; i++) {
        const attachment = attachments[i];
        
        // Gérer les différents formats d'attachments de Make.com
        const fileName = attachment.name || attachment.filename || `attachment-${i + 1}`;
        const mimeType = attachment.mimeType || 'application/octet-stream';
        
        // Extraire les données du fichier
        let fileBuffer: Buffer | null = null;
        
        if (attachment.data) {
          if (Buffer.isBuffer(attachment.data)) {
            fileBuffer = attachment.data;
          } else if (attachment.data.type === 'Buffer' && Array.isArray(attachment.data.data)) {
            // Format : {type: "Buffer", data: [bytes...]}
            fileBuffer = Buffer.from(attachment.data.data);
          } else if (typeof attachment.data === 'string') {
            // Assume base64
            fileBuffer = Buffer.from(attachment.data, 'base64');
          }
        }
        
        if (!fileBuffer) {
          console.warn(`[Email-to-Task] No file data for attachment: ${fileName}`);
          continue;
        }

        // Générer un nom de fichier unique
        const uniqueFilename = nanoid() + path.extname(fileName);
        const filePath = path.join(uploadsDir, uniqueFilename);
        
        // Sauvegarder le fichier sur le disque
        fs.writeFileSync(filePath, fileBuffer);

        console.log(`[Email-to-Task] Processing attachment ${i + 1}: ${fileName} (${fileBuffer.length} bytes, ${mimeType})`);
        
        const fileData = {
          filename: uniqueFilename,
          originalName: fileName,
          size: fileBuffer.length,
          mimeType: mimeType,
          taskId,
          uploadedBy,
        };

        await this.storage.createFile(fileData);
        console.log(`[Email-to-Task] Attachment saved to disk: ${fileName} -> ${uniqueFilename}`);
      }
    } catch (error: any) {
      console.error('[Email-to-Task] Error processing attachments:', error);
    }
  }

  private extractTaskDescription(emailData: IncomingEmail): string {
    const parts: string[] = [];
    
    parts.push(`📧 **Email reçu de:** ${emailData.from}`);
    
    if (emailData.date) {
      parts.push(`📅 **Date:** ${emailData.date}`);
    }

    if (emailData.attachments && emailData.attachments.length > 0) {
      parts.push(`📎 **Pièces jointes:** ${emailData.attachments.length}`);
    }
    
    parts.push(`\n---\n`);
    
    if (emailData.text) {
      const cleanText = this.cleanEmailText(emailData.text);
      parts.push(cleanText);
    } else if (emailData.html) {
      const textFromHtml = this.stripHtml(emailData.html);
      parts.push(textFromHtml);
    } else {
      parts.push("*(Email sans contenu)*");
    }
    
    return parts.join("\n");
  }

  private cleanEmailText(text: string): string {
    let cleanText = text.trim();
    
    const signaturePatterns = [
      /^--\s*$/m,
      /^_{3,}$/m,
      /^Sent from my/m,
      /^Get Outlook for/m,
    ];
    
    for (const pattern of signaturePatterns) {
      const match = cleanText.match(pattern);
      if (match && match.index !== undefined) {
        cleanText = cleanText.substring(0, match.index).trim();
      }
    }
    
    if (cleanText.length > 2000) {
      cleanText = cleanText.substring(0, 1997) + "...";
    }
    
    return cleanText;
  }

  private stripHtml(html: string): string {
    let text = html.replace(/<style[^>]*>.*?<\/style>/gi, "");
    text = text.replace(/<script[^>]*>.*?<\/script>/gi, "");
    text = text.replace(/<br\s*\/?>/gi, "\n");
    text = text.replace(/<\/p>/gi, "\n\n");
    text = text.replace(/<[^>]+>/g, "");
    text = text.replace(/&nbsp;/g, " ");
    text = text.replace(/&amp;/g, "&");
    text = text.replace(/&lt;/g, "<");
    text = text.replace(/&gt;/g, ">");
    text = text.replace(/&quot;/g, '"');
    
    text = text.replace(/\n{3,}/g, "\n\n");
    
    return text.trim();
  }
}
