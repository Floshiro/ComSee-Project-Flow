import { db } from '../db';
import { 
  tasks, 
  projects,
  users,
  emailNotificationTemplates, 
  taskEmailNotifications,
  emailIntegrationConfigs 
} from '@shared/schema';
import { eq, and } from 'drizzle-orm';
import nodemailer from 'nodemailer';
import { decryptPassword } from '../encryption';

interface TemplateVariables {
  task_title: string;
  task_id: string;
  sender_name: string;
  sender_email: string;
  status: string;
  assignee_name: string;
  project_name: string;
  date: string;
  original_subject: string;
}

export class TaskNotificationService {

  static renderTemplate(template: string, variables: TemplateVariables): string {
    let rendered = template;
    for (const [key, value] of Object.entries(variables)) {
      const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
      rendered = rendered.replace(regex, value || '');
    }
    return rendered;
  }

  static async getSmtpTransporter(configId: number): Promise<nodemailer.Transporter | null> {
    try {
      const [config] = await db
        .select()
        .from(emailIntegrationConfigs)
        .where(eq(emailIntegrationConfigs.id, configId));
      
      if (!config || !config.imapHost || !config.imapUser || !config.imapPassword) {
        console.error(`[TaskNotification] No valid SMTP config found for configId ${configId}`);
        return null;
      }

      let password = config.imapPassword;
      try {
        const parts = password.split(':');
        if (parts.length === 4 && parts[0].length > 20) {
          password = decryptPassword(password);
        }
      } catch (e) {
        console.warn(`[TaskNotification] Could not decrypt password, using raw value`);
      }

      const smtpHost = config.imapHost.replace('imap.', 'smtp.');
      const smtpPort = 587;

      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: false,
        auth: {
          user: config.imapUser,
          pass: password,
        },
      });

      return transporter;
    } catch (error) {
      console.error(`[TaskNotification] Error creating SMTP transporter:`, error);
      return null;
    }
  }

  static async getTemplateForStatusChange(
    configId: number, 
    newStatus: string, 
    type: 'task_taken' | 'task_closed'
  ): Promise<typeof emailNotificationTemplates.$inferSelect | null> {
    try {
      const [template] = await db
        .select()
        .from(emailNotificationTemplates)
        .where(
          and(
            eq(emailNotificationTemplates.configId, configId),
            eq(emailNotificationTemplates.type, type),
            eq(emailNotificationTemplates.isActive, true)
          )
        );
      
      if (!template) return null;
      
      if (template.triggerStatus && template.triggerStatus !== newStatus) {
        return null;
      }
      
      return template;
    } catch (error) {
      console.error(`[TaskNotification] Error fetching template:`, error);
      return null;
    }
  }

  static async hasAlreadySentNotification(taskId: number, templateId: number): Promise<boolean> {
    try {
      const [existing] = await db
        .select()
        .from(taskEmailNotifications)
        .where(
          and(
            eq(taskEmailNotifications.taskId, taskId),
            eq(taskEmailNotifications.templateId, templateId),
            eq(taskEmailNotifications.status, 'sent')
          )
        );
      return !!existing;
    } catch (error) {
      return false;
    }
  }

  static async hasTaskTakenNotificationEverSent(taskId: number, configId: number): Promise<boolean> {
    try {
      // Find any task_taken template for this config
      const taskTakenTemplates = await db
        .select()
        .from(emailNotificationTemplates)
        .where(
          and(
            eq(emailNotificationTemplates.configId, configId),
            eq(emailNotificationTemplates.type, 'task_taken')
          )
        );
      
      if (taskTakenTemplates.length === 0) {
        return false;
      }

      // Check if any notification was sent for any of these templates
      for (const template of taskTakenTemplates) {
        const [existing] = await db
          .select()
          .from(taskEmailNotifications)
          .where(
            and(
              eq(taskEmailNotifications.taskId, taskId),
              eq(taskEmailNotifications.templateId, template.id),
              eq(taskEmailNotifications.status, 'sent')
            )
          );
        if (existing) {
          return true;
        }
      }
      
      return false;
    } catch (error) {
      console.error(`[TaskNotification] Error checking task_taken history:`, error);
      return false;
    }
  }

  static async logNotification(
    taskId: number, 
    templateId: number, 
    sentTo: string, 
    status: 'sent' | 'failed',
    errorMessage?: string
  ): Promise<void> {
    try {
      await db.insert(taskEmailNotifications).values({
        taskId,
        templateId,
        sentTo,
        status,
        errorMessage,
      });
    } catch (error) {
      console.error(`[TaskNotification] Error logging notification:`, error);
    }
  }

  static async buildVariables(task: typeof tasks.$inferSelect): Promise<TemplateVariables> {
    let projectName = 'N/A';
    let assigneeName = 'Non assigné';

    try {
      if (task.projectId) {
        const [project] = await db
          .select()
          .from(projects)
          .where(eq(projects.id, task.projectId));
        if (project) projectName = project.name;
      }

      if (task.assigneeId) {
        const [user] = await db
          .select()
          .from(users)
          .where(eq(users.id, task.assigneeId));
        if (user) {
          assigneeName = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username || user.email || 'Non assigné';
        }
      }
    } catch (error) {
      console.error(`[TaskNotification] Error building variables:`, error);
    }

    return {
      task_title: task.title || 'Sans titre',
      task_id: String(task.id),
      sender_name: task.sourceName || 'Inconnu',
      sender_email: task.sourceEmail || '',
      status: task.status || 'todo',
      assignee_name: assigneeName,
      project_name: projectName,
      date: new Date().toLocaleDateString('fr-FR'),
      original_subject: task.title || 'Sans objet',
    };
  }

  static async sendNotificationForStatusChange(
    taskId: number,
    oldStatus: string,
    newStatus: string
  ): Promise<{ sent: boolean; type?: string; error?: string }> {
    console.log(`[TaskNotification] === START sendNotificationForStatusChange ===`);
    console.log(`[TaskNotification] taskId: ${taskId}, oldStatus: "${oldStatus}", newStatus: "${newStatus}"`);
    
    try {
      const [task] = await db
        .select()
        .from(tasks)
        .where(eq(tasks.id, taskId));
      
      if (!task) {
        console.log(`[TaskNotification] Task ${taskId} not found`);
        return { sent: false, error: 'Task not found' };
      }

      console.log(`[TaskNotification] Task found: "${task.title}", sourceEmail: ${task.sourceEmail}, sourceConfigId: ${task.sourceConfigId}, assigneeId: ${task.assigneeId}`);

      if (!task.sourceEmail || !task.sourceConfigId) {
        console.log(`[TaskNotification] Task has no source email or config - skipping`);
        return { sent: false, error: 'Task has no source email or config' };
      }

      if (!task.assigneeId) {
        console.log(`[TaskNotification] Task has no assignee - skipping notification`);
        return { sent: false, error: 'Task has no assignee - notification requires an assigned user' };
      }

      let notificationType: 'task_taken' | 'task_closed' | null = null;
      
      console.log(`[TaskNotification] Checking notification type for status change`);
      
      // Check if task_closed should be triggered (task marked as done/completed)
      if (newStatus === 'done' && task.completed) {
        notificationType = 'task_closed';
        console.log(`[TaskNotification] → Type determined: task_closed (task completed)`);
      } else if (newStatus === 'done') {
        // Status is 'done' but completed flag is not set yet - skip notification
        // The task_closed notification will be sent when completed flag is set
        console.log(`[TaskNotification] Status is 'done' but completed=false, waiting for completion flag`);
      } else {
        // For task_taken: check if we already sent a "task_taken" notification for this task
        // If not, any status change (except to initial status or 'done') triggers task_taken
        const hasTaskTakenNotification = await this.hasTaskTakenNotificationEverSent(task.id, task.sourceConfigId);
        console.log(`[TaskNotification] Has task_taken ever been sent? ${hasTaskTakenNotification}`);
        
        if (!hasTaskTakenNotification && newStatus !== 'todo') {
          notificationType = 'task_taken';
          console.log(`[TaskNotification] → Type determined: task_taken (first status change from initial state)`);
        }
      }

      if (!notificationType) {
        console.log(`[TaskNotification] No matching notification type for this transition`);
        return { sent: false, error: 'No matching notification type for this transition' };
      }

      console.log(`[TaskNotification] Looking for template: configId=${task.sourceConfigId}, type=${notificationType}`);
      
      const template = await this.getTemplateForStatusChange(
        task.sourceConfigId,
        newStatus,
        notificationType
      );

      if (!template) {
        console.log(`[TaskNotification] No active template found for ${notificationType}`);
        return { sent: false, error: `No active template for ${notificationType}` };
      }

      console.log(`[TaskNotification] Template found: id=${template.id}, subject="${template.subject}"`);

      const alreadySent = await this.hasAlreadySentNotification(taskId, template.id);
      if (alreadySent) {
        console.log(`[TaskNotification] Notification already sent for this task/template`);
        return { sent: false, error: 'Notification already sent' };
      }

      console.log(`[TaskNotification] Creating SMTP transporter...`);
      const transporter = await this.getSmtpTransporter(task.sourceConfigId);
      if (!transporter) {
        console.log(`[TaskNotification] Failed to create SMTP transporter`);
        return { sent: false, error: 'Could not create SMTP transporter' };
      }
      console.log(`[TaskNotification] SMTP transporter created successfully`);
      console.log(`[TaskNotification] Sending email to ${task.sourceEmail}...`);

      const variables = await this.buildVariables(task);
      const renderedSubject = this.renderTemplate(template.subject, variables);
      const renderedBody = this.renderTemplate(template.body, variables);

      const [config] = await db
        .select()
        .from(emailIntegrationConfigs)
        .where(eq(emailIntegrationConfigs.id, task.sourceConfigId));

      const fromEmail = config?.imapUser || 'noreply@example.com';
      const replyTo = template.replyTo || fromEmail;

      const mailOptions = {
        from: fromEmail,
        to: task.sourceEmail,
        replyTo,
        subject: renderedSubject,
        text: renderedBody,
        html: renderedBody.replace(/\n/g, '<br>'),
      };

      await transporter.sendMail(mailOptions);

      await this.logNotification(taskId, template.id, task.sourceEmail, 'sent');

      console.log(`[TaskNotification] Sent ${notificationType} notification for task ${taskId} to ${task.sourceEmail}`);

      return { sent: true, type: notificationType };
    } catch (error: any) {
      console.error(`[TaskNotification] Error sending notification:`, error);
      return { sent: false, error: error.message };
    }
  }

  static async getTemplatesForConfig(configId: number): Promise<(typeof emailNotificationTemplates.$inferSelect)[]> {
    try {
      return await db
        .select()
        .from(emailNotificationTemplates)
        .where(eq(emailNotificationTemplates.configId, configId));
    } catch (error) {
      console.error(`[TaskNotification] Error fetching templates:`, error);
      return [];
    }
  }

  static async createTemplate(data: {
    configId: number;
    type: string;
    subject: string;
    body: string;
    isActive?: boolean;
    triggerStatus?: string;
    replyTo?: string;
  }): Promise<typeof emailNotificationTemplates.$inferSelect | null> {
    try {
      const [template] = await db
        .insert(emailNotificationTemplates)
        .values({
          configId: data.configId,
          type: data.type,
          subject: data.subject,
          body: data.body,
          isActive: data.isActive ?? true,
          triggerStatus: data.triggerStatus,
          replyTo: data.replyTo,
        })
        .returning();
      return template;
    } catch (error) {
      console.error(`[TaskNotification] Error creating template:`, error);
      return null;
    }
  }

  static async updateTemplate(
    id: number,
    data: {
      subject?: string;
      body?: string;
      isActive?: boolean;
      triggerStatus?: string;
      replyTo?: string;
    }
  ): Promise<typeof emailNotificationTemplates.$inferSelect | null> {
    try {
      const [template] = await db
        .update(emailNotificationTemplates)
        .set({
          ...data,
          updatedAt: new Date(),
        })
        .where(eq(emailNotificationTemplates.id, id))
        .returning();
      return template;
    } catch (error) {
      console.error(`[TaskNotification] Error updating template:`, error);
      return null;
    }
  }

  static async deleteTemplate(id: number): Promise<boolean> {
    try {
      await db
        .delete(emailNotificationTemplates)
        .where(eq(emailNotificationTemplates.id, id));
      return true;
    } catch (error) {
      console.error(`[TaskNotification] Error deleting template:`, error);
      return false;
    }
  }
}
