import { storage } from "./storage";
import { InsertEmailIntegration, InsertTask, InsertActivity } from "@shared/schema";

interface EmailData {
  from: string;
  to: string;
  subject: string;
  text: string;
  html?: string;
  messageId?: string;
}

export class EmailService {
  private static readonly SAV_EMAIL = "pro@com-see.com";
  private static readonly SAV_PROJECT_NAME = "SAV";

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

      // Marquer l'email comme traité
      await storage.markEmailAsProcessed(emailIntegration.id, task.id);

      // Créer une activité pour tracer l'action
      await storage.createActivity({
        action: "email_processed",
        description: `Email de ${emailData.from} automatiquement converti en tâche`,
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
    const { from, to, text, html } = emailData;
    
    let description = `**Email reçu de:** ${from}\n`;
    description += `**Destinataire:** ${to}\n`;
    description += `**Date:** ${new Date().toLocaleString('fr-FR')}\n\n`;
    description += `**Message:**\n${text || this.stripHtml(html || "")}`;
    
    return description;
  }

  /**
   * Supprime les balises HTML du contenu
   */
  private static stripHtml(html: string): string {
    return html.replace(/<[^>]*>/g, "").trim();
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

    // Format générique
    return {
      from: webhookData.from || "unknown@example.com",
      to: webhookData.to || "pro@com-see.com",
      subject: webhookData.subject || "Email sans sujet",
      text: webhookData.text || webhookData.body || "",
      html: webhookData.html,
      messageId: webhookData.messageId,
    };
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
}