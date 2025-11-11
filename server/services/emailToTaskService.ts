import { IStorage } from "../storage";

interface IncomingEmail {
  from: string;
  to: string;
  subject: string;
  text?: string;
  html?: string;
  messageId?: string;
  date?: string;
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

      if (emailData.messageId) {
        await this.storage.markEmailAsProcessed({
          messageId: emailData.messageId,
          emailIntegrationConfigId: config.id,
          taskId: task.id,
          fromEmail: emailData.from,
          subject: emailData.subject,
        });
      }

      return {
        success: true,
        taskId: task.id,
        message: `Task created successfully from email: ${taskTitle}`,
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

  private extractTaskDescription(emailData: IncomingEmail): string {
    const parts: string[] = [];
    
    parts.push(`📧 **Email reçu de:** ${emailData.from}`);
    
    if (emailData.date) {
      parts.push(`📅 **Date:** ${emailData.date}`);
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
    let text = html.replace(/<style[^>]*>.*?<\/style>/gis, "");
    text = text.replace(/<script[^>]*>.*?<\/script>/gis, "");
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
