import { storage } from "./storage";
import { InsertEmailIntegration, InsertTask, InsertActivity } from "@shared/schema";

interface EmailData {
  from: string;
  to: string;
  subject: string;
  text: string;
  html?: string;
  messageId?: string;
  attachments?: EmailAttachment[];
}

interface EmailAttachment {
  filename: string;
  content?: string; // Base64 encoded content
  contentType?: string;
  size?: number;
  url?: string; // URL alternative pour télécharger le fichier
}

export class EmailService {
  private static readonly SAV_EMAIL = "pro@com-see.com";
  private static readonly SAV_PROJECT_NAME = "SAV";
  private static readonly FROM_EMAIL = "noreply@com-see.com";

  /**
   * Traite un email reçu et crée une tâche dans le projet SAV
   */
  static async processIncomingEmail(emailData: EmailData): Promise<{ taskId: number; emailId: number }> {
    try {
      // Vérifier si l'email est destiné au SAV
      if (!this.isTargetEmail(emailData.to)) {
        throw new Error(`Email non destiné au SAV: ${emailData.to}`);
      }

      // Trouver le projet SAV
      const savProject = await storage.findSAVProject();
      if (!savProject) {
        throw new Error("Projet SAV non trouvé");
      }

      // Enregistrer l'email dans la base de données
      const emailIntegration = await storage.createEmailIntegration({
        fromEmail: emailData.from,
        toEmail: emailData.to,
        subject: emailData.subject,
        body: emailData.text || emailData.html || "",
        messageId: emailData.messageId,
        projectId: savProject.id,
        processed: false,
      });

      // Créer la tâche automatiquement
      const task = await this.createTaskFromEmail(emailData, savProject.id);

      // Traiter les pièces jointes si présentes
      if (emailData.attachments && emailData.attachments.length > 0) {
        await this.processAttachments(emailData.attachments, task.id);
      }

      // Marquer l'email comme traité
      await storage.markEmailAsProcessed(emailIntegration.id, task.id);

      // Créer une activité pour tracer l'action
      await storage.createActivity({
        action: "email_processed",
        description: `Email de ${emailData.from} automatiquement converti en tâche${emailData.attachments?.length ? ` avec ${emailData.attachments.length} pièce(s) jointe(s)` : ''}`,
        userId: "system",
        projectId: savProject.id,
        taskId: task.id,
      });

      return { taskId: task.id, emailId: emailIntegration.id };
    } catch (error) {
      console.error("Erreur lors du traitement de l'email:", error);
      throw error;
    }
  }

  /**
   * Crée une tâche à partir d'un email
   */
  private static async createTaskFromEmail(emailData: EmailData, projectId: number) {
    const now = new Date();
    const taskData: InsertTask = {
      title: this.cleanSubject(emailData.subject),
      description: this.formatEmailBody(emailData),
      status: "todo",
      priority: "medium",
      projectId,
      assigneeId: null,
      clientId: null,
      listId: null,
      parentTaskId: null,
      startDate: now, // Ajouter la date de début
      dueDate: null,
      completed: false,
    };

    return await storage.createTask(taskData);
  }

  /**
   * Nettoie le sujet de l'email pour en faire un titre de tâche
   */
  private static cleanSubject(subject: string): string {
    // Supprimer les préfixes comme "Re:", "Fwd:", etc.
    const cleaned = subject
      .replace(/^(re|fwd|fw|tr|réf|rép):\s*/i, "")
      .trim();
    
    // Limiter la longueur
    return cleaned.length > 100 ? cleaned.substring(0, 97) + "..." : cleaned;
  }

  /**
   * Formate le corps de l'email pour la description de la tâche
   */
  private static formatEmailBody(emailData: EmailData): string {
    const { from, to, text, html, attachments } = emailData;
    
    let description = `**Email reçu de:** ${from}\n`;
    description += `**Destinataire:** ${to}\n`;
    description += `**Date:** ${new Date().toLocaleString('fr-FR')}\n`;
    
    if (attachments && attachments.length > 0) {
      description += `\n**Pièces jointes (${attachments.length}):**\n`;
      attachments.forEach(att => {
        description += `- ${att.filename}${att.size ? ` (${this.formatFileSize(att.size)})` : ''}\n`;
      });
    }
    
    description += `\n**Message:**\n${text || this.stripHtml(html || "")}`;
    
    return description;
  }

  /**
   * Formate la taille d'un fichier en format lisible
   */
  private static formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  }

  /**
   * Traite et sauvegarde les pièces jointes
   */
  private static async processAttachments(attachments: EmailAttachment[], taskId: number): Promise<void> {
    const fs = await import('fs').then(m => m.promises);
    const path = await import('path');
    const crypto = await import('crypto');
    
    // Créer le dossier uploads s'il n'existe pas
    const uploadsDir = path.join(process.cwd(), 'uploads');
    try {
      await fs.mkdir(uploadsDir, { recursive: true });
    } catch (error) {
      console.error('Erreur lors de la création du dossier uploads:', error);
    }

    for (const attachment of attachments) {
      try {
        let fileBuffer: Buffer;
        let filename = attachment.filename || 'attachment';
        
        // Si nous avons le contenu en base64
        if (attachment.content) {
          fileBuffer = Buffer.from(attachment.content, 'base64');
        } 
        // Si nous avons une URL, télécharger le fichier
        else if (attachment.url) {
          const response = await fetch(attachment.url);
          if (!response.ok) {
            console.error(`Impossible de télécharger ${filename} depuis ${attachment.url}`);
            continue;
          }
          fileBuffer = Buffer.from(await response.arrayBuffer());
        } else {
          console.error(`Pas de contenu pour la pièce jointe ${filename}`);
          continue;
        }

        // Générer un nom de fichier unique
        const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}-${filename}`;
        const filePath = path.join(uploadsDir, uniqueName);
        
        // Sauvegarder le fichier sur le disque
        await fs.writeFile(filePath, fileBuffer);
        
        // Enregistrer dans la base de données
        await storage.createFile({
          filename: uniqueName,
          originalName: filename,
          size: fileBuffer.length,
          mimeType: attachment.contentType || this.getMimeTypeFromFilename(filename),
          taskId: taskId,
          uploadedBy: 'system-email',
        });
        
        console.log(`Pièce jointe sauvegardée: ${filename} -> ${uniqueName}`);
      } catch (error) {
        console.error(`Erreur lors du traitement de la pièce jointe ${attachment.filename}:`, error);
      }
    }
  }

  /**
   * Supprime les balises HTML du contenu
   */
  private static stripHtml(html: string): string {
    return html.replace(/<[^>]*>/g, "").trim();
  }

  /**
   * Détermine le type MIME basé sur l'extension du fichier
   */
  private static getMimeTypeFromFilename(filename: string): string {
    const ext = filename.split('.').pop()?.toLowerCase();
    const mimeTypes: Record<string, string> = {
      'pdf': 'application/pdf',
      'doc': 'application/msword',
      'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'xls': 'application/vnd.ms-excel',
      'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'png': 'image/png',
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'gif': 'image/gif',
      'txt': 'text/plain',
      'zip': 'application/zip',
      'rar': 'application/x-rar-compressed'
    };
    return mimeTypes[ext || ''] || 'application/octet-stream';
  }

  /**
   * Vérifie si l'email est destiné au SAV
   */
  private static isTargetEmail(to: string): boolean {
    return to.toLowerCase().includes(this.SAV_EMAIL.toLowerCase());
  }

  /**
   * Webhook pour recevoir les emails (pour les services comme Mailgun, SendGrid, etc.)
   */
  static async handleWebhook(webhookData: any): Promise<{ success: boolean; message: string; taskId?: number }> {
    try {
      // Adapter selon le format du webhook utilisé
      const emailData = this.parseWebhookData(webhookData);
      
      const result = await this.processIncomingEmail(emailData);
      
      return {
        success: true,
        message: `Email traité avec succès. Tâche créée: ${result.taskId}`,
        taskId: result.taskId,
      };
    } catch (error) {
      console.error("Erreur webhook:", error);
      return {
        success: false,
        message: error instanceof Error ? error.message : "Erreur inconnue",
      };
    }
  }

  /**
   * Parse les données du webhook selon le format du service email
   */
  private static parseWebhookData(webhookData: any): EmailData {
    // Format Make.com spécifique avec structure JSON personnalisée
    if (webhookData.Sujet && webhookData.email && webhookData.texte) {
      console.log("📥 Format Make.com détecté - Données reçues:", {
        email: webhookData.email,
        Sujet: webhookData.Sujet,
        date: webhookData.date,
        texte: webhookData.texte?.substring(0, 100),
      });
      
      return {
        from: webhookData.email,
        to: "pro@com-see.com", // Toujours destiné au SAV
        subject: webhookData.Sujet,
        text: webhookData.texte,
        html: webhookData.html,
        messageId: webhookData.messageId || `make-${Date.now()}`,
      };
    }
    
    // Format générique - à adapter selon le service utilisé
    // Exemple pour Mailgun:
    if (webhookData.sender && webhookData.recipient) {
      return {
        from: webhookData.sender,
        to: webhookData.recipient,
        subject: webhookData.subject || "Aucun sujet",
        text: webhookData["stripped-text"] || webhookData["body-plain"] || "",
        html: webhookData["stripped-html"] || webhookData["body-html"],
        messageId: webhookData["Message-Id"],
      };
    }

    // Format pour SendGrid:
    if (webhookData.from && webhookData.to) {
      return {
        from: webhookData.from,
        to: webhookData.to,
        subject: webhookData.subject || "Aucun sujet",
        text: webhookData.text || "",
        html: webhookData.html,
        messageId: webhookData.messageId,
      };
    }

    // Format générique pour Make.com ou autres
    console.log("📥 parseWebhookData - Format générique - Données reçues:", {
      from: webhookData.from,
      to: webhookData.to,
      subject: webhookData.subject,
      text: webhookData.text?.substring(0, 100),
    });
    
    const emailData: EmailData = {
      from: webhookData.from || "unknown@example.com",
      to: webhookData.to || "pro@com-see.com",
      subject: webhookData.subject || "Email sans sujet",
      text: webhookData.text || webhookData.body || "",
      html: webhookData.html,
      messageId: webhookData.messageId,
    };

    // Gérer les pièces jointes si présentes
    if (webhookData.attachments && Array.isArray(webhookData.attachments)) {
      emailData.attachments = webhookData.attachments.map((att: any) => {
        // Nettoyer la taille - gérer les cas [Buffer], undefined, ou valeurs invalides
        let size = 0;
        if (att.size && typeof att.size === 'number') {
          size = att.size;
        } else if (att.length && typeof att.length === 'number') {
          size = att.length;
        } else if (att.content) {
          // Calculer la taille approximative depuis le base64
          size = Math.round((att.content.length * 3) / 4);
        }
        
        return {
          filename: att.filename || att.name || 'attachment',
          content: att.content || att.data, // Base64
          contentType: att.contentType || att.mimeType || att.type || 'application/octet-stream',
          size: size,
          url: att.url || att.downloadUrl
        };
      });
    }

    return emailData;
  }

  /**
   * Teste l'intégration avec un email simulé
   */
  static async testEmailIntegration(): Promise<{ success: boolean; message: string; taskId?: number }> {
    const testEmail: EmailData = {
      from: "client@example.com",
      to: "pro@com-see.com",
      subject: "Problème avec le site web",
      text: "Bonjour,\n\nJ'ai un problème avec mon site web. Il ne se charge plus correctement depuis ce matin.\n\nMerci de votre aide.\n\nCordialement,\nClient Test",
      messageId: `test-${Date.now()}@example.com`,
    };

    try {
      const result = await this.processIncomingEmail(testEmail);
      return {
        success: true,
        message: `Test réussi. Tâche créée: ${result.taskId}`,
        taskId: result.taskId,
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : "Erreur de test",
      };
    }
  }

  /**
   * Envoie un email d'invitation à un nouveau membre
   */
  static async sendInvitationEmail(
    email: string,
    role: 'admin' | 'collaborator' | 'client',
    invitedBy: string,
    invitationId: number
  ): Promise<{ success: boolean; message: string }> {
    try {
      const baseUrl = process.env.REPLIT_DOMAINS?.split(',')[0] || 'localhost:5000';
      const invitationLink = `https://${baseUrl}/invite/${invitationId}`;
      
      const roleText = role === 'admin' ? 'Administrateur' : 
                      role === 'collaborator' ? 'Collaborateur' : 'Client';
      
      const emailContent = this.generateInvitationEmailContent(
        email,
        roleText,
        invitedBy,
        invitationLink
      );

      // Configuration pour l'envoi réel d'emails
      if (process.env.BREVO_API_KEY) {
        return await this.sendWithBrevo(email, emailContent);
      } else if (process.env.SENDGRID_API_KEY) {
        return await this.sendWithSendGrid(email, emailContent);
      } else if (process.env.MAILGUN_API_KEY) {
        return await this.sendWithMailgun(email, emailContent);
      } else {
        // Mode démonstration - afficher dans la console
        console.log('📧 [MODE DEMO] Email d\'invitation généré pour:', email);
        console.log('📧 [MODE DEMO] Contenu:', emailContent);
        console.log('📧 [INFO] Pour envoyer de vrais emails, configurez BREVO_API_KEY, SENDGRID_API_KEY ou MAILGUN_API_KEY');
        
        return {
          success: true,
          message: `[MODE DEMO] Invitation générée pour ${email} - Consultez la console pour le contenu`
        };
      }
    } catch (error) {
      console.error('Erreur lors de l\'envoi de l\'invitation:', error);
      return {
        success: false,
        message: `Erreur lors de l'envoi: ${error instanceof Error ? error.message : 'Erreur inconnue'}`
      };
    }
  }

  /**
   * Génère le contenu HTML de l'email d'invitation
   */
  private static generateInvitationEmailContent(
    email: string,
    role: string,
    invitedBy: string,
    invitationLink: string
  ): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background-color: #f8f9fa; padding: 30px; border-radius: 8px;">
          <h1 style="color: #2563eb; margin-bottom: 20px;">Invitation à rejoindre ProjectFlow</h1>
          
          <p style="font-size: 16px; line-height: 1.5; color: #374151;">
            Bonjour,
          </p>
          
          <p style="font-size: 16px; line-height: 1.5; color: #374151;">
            <strong>${invitedBy}</strong> vous invite à rejoindre l'équipe sur ProjectFlow en tant que <strong>${role}</strong>.
          </p>
          
          <div style="margin: 30px 0; padding: 20px; background-color: #e0f2fe; border-radius: 6px;">
            <h3 style="color: #0369a1; margin-bottom: 10px;">Votre rôle : ${role}</h3>
            <p style="margin: 0; color: #0369a1;">
              ${role === 'Administrateur' ? 'Accès complet à tous les projets et gestion des utilisateurs' :
                role === 'Collaborateur' ? 'Accès aux projets assignés et gestion des tâches' :
                'Accès en lecture aux projets clients'}
            </p>
          </div>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${invitationLink}" 
               style="background-color: #2563eb; color: white; padding: 12px 24px; 
                      text-decoration: none; border-radius: 6px; font-weight: bold;
                      display: inline-block;">
              Accepter l'invitation
            </a>
          </div>
          
          <p style="font-size: 14px; color: #6b7280; margin-top: 20px;">
            Cette invitation expire dans 7 jours. Si vous ne pouvez pas cliquer sur le bouton, 
            copiez et collez ce lien dans votre navigateur :
          </p>
          
          <p style="font-size: 12px; color: #6b7280; word-break: break-all;">
            ${invitationLink}
          </p>
          
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
          
          <p style="font-size: 12px; color: #9ca3af; text-align: center;">
            © 2025 ProjectFlow - Plateforme de gestion de projets
          </p>
        </div>
      </div>
    `;
  }

  /**
   * Envoie un email via Brevo (SendinBlue)
   */
  private static async sendWithBrevo(
    email: string,
    htmlContent: string
  ): Promise<{ success: boolean; message: string }> {
    try {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': process.env.BREVO_API_KEY!,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sender: {
            email: process.env.FROM_EMAIL || this.FROM_EMAIL,
            name: 'ProjectFlow'
          },
          to: [{
            email: email,
            name: email.split('@')[0]
          }],
          subject: 'Invitation à rejoindre ProjectFlow',
          htmlContent: htmlContent
        })
      });

      if (response.ok) {
        return {
          success: true,
          message: `Email envoyé avec succès à ${email} via Brevo`
        };
      } else {
        const errorData = await response.json();
        throw new Error(`Brevo API Error: ${response.status} - ${errorData.message || 'Erreur inconnue'}`);
      }
    } catch (error) {
      console.error('Erreur Brevo:', error);
      return {
        success: false,
        message: `Erreur Brevo: ${error instanceof Error ? error.message : 'Erreur inconnue'}`
      };
    }
  }

  /**
   * Envoie un email via SendGrid
   */
  private static async sendWithSendGrid(
    email: string,
    htmlContent: string
  ): Promise<{ success: boolean; message: string }> {
    try {
      const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.SENDGRID_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          personalizations: [{
            to: [{ email }],
            subject: 'Invitation à rejoindre ProjectFlow'
          }],
          from: {
            email: process.env.FROM_EMAIL || this.FROM_EMAIL,
            name: 'ProjectFlow'
          },
          content: [{
            type: 'text/html',
            value: htmlContent
          }]
        })
      });

      if (response.ok) {
        return {
          success: true,
          message: `Email envoyé avec succès à ${email} via SendGrid`
        };
      } else {
        throw new Error(`SendGrid API Error: ${response.status}`);
      }
    } catch (error) {
      console.error('Erreur SendGrid:', error);
      return {
        success: false,
        message: `Erreur SendGrid: ${error instanceof Error ? error.message : 'Erreur inconnue'}`
      };
    }
  }

  /**
   * Envoie un email via Mailgun
   */
  private static async sendWithMailgun(
    email: string,
    htmlContent: string
  ): Promise<{ success: boolean; message: string }> {
    try {
      const domain = process.env.MAILGUN_DOMAIN;
      const apiKey = process.env.MAILGUN_API_KEY;
      
      if (!domain || !apiKey) {
        throw new Error('Configuration Mailgun incomplète');
      }

      const formData = new URLSearchParams();
      formData.append('from', `ProjectFlow <${process.env.FROM_EMAIL || this.FROM_EMAIL}>`);
      formData.append('to', email);
      formData.append('subject', 'Invitation à rejoindre ProjectFlow');
      formData.append('html', htmlContent);

      const response = await fetch(`https://api.mailgun.net/v3/${domain}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${Buffer.from(`api:${apiKey}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: formData
      });

      if (response.ok) {
        return {
          success: true,
          message: `Email envoyé avec succès à ${email} via Mailgun`
        };
      } else {
        throw new Error(`Mailgun API Error: ${response.status}`);
      }
    } catch (error) {
      console.error('Erreur Mailgun:', error);
      return {
        success: false,
        message: `Erreur Mailgun: ${error instanceof Error ? error.message : 'Erreur inconnue'}`
      };
    }
  }
}