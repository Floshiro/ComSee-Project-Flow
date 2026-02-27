import { db } from "../db";
import { drvSettings, drvSchedule, rdvConfigs, clients, clientProducts, products, users, tasks, projects } from "@shared/schema";
import { eq, and, sql, gte, ilike } from "drizzle-orm";
import { storage } from "../storage";
import { jobQueue } from "./jobQueue";

export class DrvService {

  async getSettings() {
    const [settings] = await db.select().from(drvSettings).limit(1);
    return settings;
  }

  async updateSettings(updates: Partial<{
    isEnabled: boolean;
    assigneeEmail: string;
    defaultDayOfMonth: number;
    reminderDaysBefore: number;
    secondReminderDaysBefore: number;
    taskTitleTemplate: string;
    taskDescriptionTemplate: string;
    subscriptionType: string;
  }>) {
    const [settings] = await db.select().from(drvSettings).limit(1);
    if (settings) {
      const [updated] = await db
        .update(drvSettings)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(drvSettings.id, settings.id))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(drvSettings)
        .values(updates as any)
        .returning();
      return created;
    }
  }

  // === RDV CONFIGS (per subscription level) ===

  async getRdvConfigs() {
    return db.select().from(rdvConfigs).orderBy(rdvConfigs.frequencyMonths);
  }

  async getRdvConfig(id: number) {
    const [config] = await db.select().from(rdvConfigs).where(eq(rdvConfigs.id, id));
    return config;
  }

  async updateRdvConfig(id: number, updates: Partial<typeof rdvConfigs.$inferSelect>) {
    const [updated] = await db
      .update(rdvConfigs)
      .set({ ...updates, updatedAt: new Date() } as any)
      .where(eq(rdvConfigs.id, id))
      .returning();
    return updated;
  }

  // === CLIENTS BY LEVEL ===

  async getClientsByLevel(level: string) {
    const clientsWithProducts = await db
      .select({
        id: clients.id,
        name: clients.name,
        email: clients.email,
        status: clients.status,
      })
      .from(clients)
      .innerJoin(clientProducts, eq(clients.id, clientProducts.clientId))
      .innerJoin(products, eq(clientProducts.productId, products.id))
      .where(
        and(
          ilike(products.name, `%${level}%`),
          eq(clients.status, 'active')
        )
      );
    return Array.from(new Map(clientsWithProducts.map(c => [c.id, c])).values());
  }

  async getPlatinumClients() {
    return this.getClientsByLevel('platin');
  }

  async getScheduleForMonth(year: number, month: number) {
    return db
      .select()
      .from(drvSchedule)
      .where(and(eq(drvSchedule.year, year), eq(drvSchedule.month, month)));
  }

  async getScheduleForClient(clientId: number, year: number) {
    return db
      .select()
      .from(drvSchedule)
      .where(and(eq(drvSchedule.clientId, clientId), eq(drvSchedule.year, year)));
  }

  async getAllSchedules(year: number) {
    const schedules = await db
      .select({
        schedule: drvSchedule,
        clientName: clients.name,
      })
      .from(drvSchedule)
      .leftJoin(clients, eq(drvSchedule.clientId, clients.id))
      .where(eq(drvSchedule.year, year));

    return schedules.map(s => ({
      ...s.schedule,
      clientName: s.clientName,
    }));
  }

  async getUserByEmail(email: string) {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email));
    return user;
  }

  async getProjectForClient(clientId: number) {
    const [project] = await db
      .select()
      .from(projects)
      .where(eq(projects.clientId, clientId))
      .limit(1);
    return project;
  }

  // Calculate the next RDV date based on frequency in months
  private getNextRdvDate(frequencyMonths: number, dayOfMonth: number): { year: number; month: number; date: Date } {
    const now = new Date();
    const currentMonth = now.getMonth() + 1; // 1-12
    const currentYear = now.getFullYear();

    if (frequencyMonths === 1) {
      // Monthly → next month
      const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1;
      const nextYear = currentMonth === 12 ? currentYear + 1 : currentYear;
      const day = Math.min(dayOfMonth, 28);
      return { year: nextYear, month: nextMonth, date: new Date(nextYear, nextMonth - 1, day, 10, 0, 0) };
    }

    // For quarterly (3), semi-annual (6), annual (12):
    // Find the next period start that is in the future
    // Period boundaries for quarterly: Jan, Apr, Jul, Oct (months 1, 4, 7, 10)
    // Period boundaries for semi-annual: Jan, Jul (months 1, 7)
    // Period boundaries for annual: Jan (month 1)

    const periodStarts: number[] = [];
    for (let m = 1; m <= 12; m += frequencyMonths) {
      periodStarts.push(m);
    }

    // Find the next period start after current month
    let targetMonth: number | null = null;
    let targetYear = currentYear;

    for (const ps of periodStarts) {
      if (ps > currentMonth) {
        targetMonth = ps;
        break;
      }
    }

    if (targetMonth === null) {
      // Wrap to next year
      targetMonth = periodStarts[0];
      targetYear = currentYear + 1;
    }

    const day = Math.min(dayOfMonth, 28);
    return {
      year: targetYear,
      month: targetMonth,
      date: new Date(targetYear, targetMonth - 1, day, 10, 0, 0)
    };
  }

  async generateAllRdvTasks() {
    const configs = await this.getRdvConfigs();
    let totalCreated = 0;
    let totalSkipped = 0;

    for (const config of configs) {
      if (!config.isEnabled) continue;

      const result = await this.generateRdvTasksForConfig(config);
      totalCreated += result.created;
      totalSkipped += result.skipped;
    }

    return { created: totalCreated, skipped: totalSkipped };
  }

  async generateRdvTasksForConfig(config: typeof rdvConfigs.$inferSelect) {
    const clients = await this.getClientsByLevel(config.subscriptionLevel);
    console.log(`[RDV] Level ${config.subscriptionLevel}: found ${clients.length} clients`);

    const assignee = await this.getUserByEmail(config.assigneeEmail || 'johana@com-see.com');
    if (!assignee) {
      console.error(`[RDV] Assignee not found: ${config.assigneeEmail}`);
      return { created: 0, skipped: 0, error: 'Assignee not found' };
    }

    const { year, month, date: scheduledDate } = this.getNextRdvDate(
      config.frequencyMonths,
      config.defaultDayOfMonth || 15
    );

    let created = 0;
    let skipped = 0;

    for (const client of clients) {
      const existing = await db
        .select()
        .from(drvSchedule)
        .where(
          and(
            eq(drvSchedule.clientId, client.id),
            eq(drvSchedule.year, year),
            eq(drvSchedule.month, month)
          )
        );

      if (existing.length > 0) {
        console.log(`[RDV] Schedule already exists for ${client.name} (${month}/${year})`);
        skipped++;
        continue;
      }

      const project = await this.getProjectForClient(client.id);
      if (!project) {
        console.log(`[RDV] No project found for client ${client.name}, skipping`);
        skipped++;
        continue;
      }

      const levelLabel = config.label || config.subscriptionLevel;
      const title = (config.taskTitleTemplate || 'RDV {{level}} - {{clientName}}')
        .replace(/\{\{clientName\}\}/g, client.name)
        .replace(/\{\{level\}\}/g, levelLabel);
      const description = (config.taskDescriptionTemplate || '')
        .replace(/\{\{clientName\}\}/g, client.name)
        .replace(/\{\{level\}\}/g, levelLabel);

      try {
        const task = await storage.createTask({
          title,
          description,
          projectId: project.id,
          clientId: client.id,
          assigneeId: assignee.id,
          status: 'todo',
          priority: 'high',
          dueDate: scheduledDate,
          position: 0,
        });

        await db.insert(drvSchedule).values({
          clientId: client.id,
          year,
          month,
          scheduledDate,
          taskId: task.id,
          status: 'scheduled',
          subscriptionLevel: config.subscriptionLevel,
        } as any);

        await storage.createActivity({
          action: 'created',
          description: `Tâche RDV ${levelLabel} créée automatiquement pour ${client.name}`,
          userId: 'system',
          taskId: task.id,
          projectId: project.id,
        });

        // Notification Google Chat si configurée
        if (config.googleChatWebhookUrl) {
          const scheduledDateStr = scheduledDate.toLocaleDateString('fr-FR', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
          });
          const msg = `📅 *Nouveau RDV planifié*\nClient : *${client.name}* (${levelLabel})\nDate : ${scheduledDateStr}\nAssigné à : ${config.assigneeEmail}`;
          await jobQueue.addJob('send_google_chat', { webhookUrl: config.googleChatWebhookUrl, message: msg });
        }

        console.log(`[RDV] Created task for ${client.name}: ${title}`);
        created++;
      } catch (error) {
        console.error(`[RDV] Error creating task for ${client.name}:`, error);
      }
    }

    return { created, skipped };
  }

  // Keep backward compat
  async generateMonthlyDrvTasks() {
    return this.generateAllRdvTasks();
  }

  async checkAndSendReminders() {
    const configs = await this.getRdvConfigs();
    const now = new Date();

    const upcomingSchedules = await db
      .select({
        schedule: drvSchedule,
        clientName: clients.name,
        clientEmail: clients.email,
      })
      .from(drvSchedule)
      .leftJoin(clients, eq(drvSchedule.clientId, clients.id))
      .where(
        and(
          eq(drvSchedule.status, 'scheduled'),
          gte(drvSchedule.scheduledDate, now)
        )
      );

    let sent = 0;

    // Build a map of config by subscription level
    const configMap = new Map(configs.map(c => [c.subscriptionLevel, c]));

    for (const { schedule, clientName } of upcomingSchedules) {
      const level = (schedule as any).subscriptionLevel || 'platinum';
      const config = configMap.get(level);
      const reminderDays = config?.reminderDaysBefore ?? 7;
      const secondReminderDays = config?.secondReminderDaysBefore ?? 1;
      const assigneeEmail = config?.assigneeEmail || 'johana@com-see.com';
      const googleChatWebhookUrl = config?.googleChatWebhookUrl;
      const levelLabel = config?.label || level;

      const daysUntil = Math.ceil((schedule.scheduledDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      if (daysUntil === reminderDays && !schedule.reminderSentAt) {
        await this.sendReminderNotifications(schedule, clientName || 'Client', assigneeEmail, googleChatWebhookUrl, 'first', levelLabel);
        await db
          .update(drvSchedule)
          .set({ reminderSentAt: new Date() })
          .where(eq(drvSchedule.id, schedule.id));
        sent++;
      }

      if (daysUntil === secondReminderDays && !schedule.secondReminderSentAt) {
        await this.sendReminderNotifications(schedule, clientName || 'Client', assigneeEmail, googleChatWebhookUrl, 'second', levelLabel);
        await db
          .update(drvSchedule)
          .set({ secondReminderSentAt: new Date() })
          .where(eq(drvSchedule.id, schedule.id));
        sent++;
      }
    }

    return { sent };
  }

  private async sendReminderNotifications(
    schedule: typeof drvSchedule.$inferSelect,
    clientName: string,
    assigneeEmail: string,
    googleChatWebhookUrl: string | null | undefined,
    type: 'first' | 'second',
    levelLabel: string
  ) {
    const daysText = type === 'first' ? `${7} jours` : '1 jour';
    const scheduledDate = new Date(schedule.scheduledDate).toLocaleDateString('fr-FR', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    });

    // Email
    const subject = `Rappel RDV ${levelLabel}: ${clientName} dans ${daysText}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Rappel RDV - ${clientName}</h2>
        <p>Bonjour,</p>
        <p>Ceci est un rappel pour votre rendez-vous <strong>${levelLabel}</strong> avec <strong>${clientName}</strong>.</p>
        <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 0;"><strong>Date :</strong> ${scheduledDate}</p>
          <p style="margin: 10px 0 0 0;"><strong>Client :</strong> ${clientName}</p>
          <p style="margin: 10px 0 0 0;"><strong>Abonnement :</strong> ${levelLabel}</p>
        </div>
        <p>N'oubliez pas de préparer les éléments suivants :</p>
        <ul>
          <li>Rapport de performances</li>
          <li>Points sur les projets en cours</li>
          <li>Nouvelles opportunités à présenter</li>
        </ul>
        <p style="color: #6b7280; font-size: 12px; margin-top: 30px;">
          Ce message a été envoyé automatiquement par le système de gestion RDV.
        </p>
      </div>
    `;

    try {
      await jobQueue.addJob('send_email_notification', { to: assigneeEmail, subject, html });
      console.log(`[RDV] Reminder email queued for ${clientName} (${type})`);
    } catch (error) {
      console.error(`[RDV] Error queuing reminder email:`, error);
    }

    // Google Chat
    if (googleChatWebhookUrl) {
      const emoji = type === 'first' ? '⚠️' : '🔔';
      const msg = `${emoji} *Rappel RDV ${levelLabel}*\nClient : *${clientName}*\nDate : ${scheduledDate}\nReste : ${daysText}`;
      try {
        await jobQueue.addJob('send_google_chat', { webhookUrl: googleChatWebhookUrl, message: msg });
        console.log(`[RDV] Google Chat reminder queued for ${clientName} (${type})`);
      } catch (error) {
        console.error(`[RDV] Error queuing Google Chat notification:`, error);
      }
    }
  }

  async markScheduleCompleted(scheduleId: number) {
    const [updated] = await db
      .update(drvSchedule)
      .set({ status: 'completed', completedAt: new Date(), updatedAt: new Date() })
      .where(eq(drvSchedule.id, scheduleId))
      .returning();
    return updated;
  }

  async cancelSchedule(scheduleId: number) {
    const [updated] = await db
      .update(drvSchedule)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(eq(drvSchedule.id, scheduleId))
      .returning();
    return updated;
  }
}

export const drvService = new DrvService();
