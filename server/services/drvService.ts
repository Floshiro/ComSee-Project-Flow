import { db } from "../db";
import { drvSettings, drvSchedule, clients, clientProducts, products, users, tasks, projects } from "@shared/schema";
import { eq, and, sql, gte, lte } from "drizzle-orm";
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

  async getPlatinumClients() {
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
          sql`LOWER(${products.name}) LIKE '%platinum%' OR LOWER(${products.name}) LIKE '%platinium%'`,
          eq(clients.status, 'active')
        )
      );

    return Array.from(new Map(clientsWithProducts.map(c => [c.id, c])).values());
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

  async generateMonthlyDrvTasks() {
    const settings = await this.getSettings();
    
    if (!settings || !settings.isEnabled) {
      console.log('[DRV] Service disabled, skipping task generation');
      return { created: 0, skipped: 0 };
    }

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1;
    const nextMonthYear = currentMonth === 12 ? currentYear + 1 : currentYear;

    const platinumClients = await this.getPlatinumClients();
    console.log(`[DRV] Found ${platinumClients.length} Platinum clients`);

    const assignee = await this.getUserByEmail(settings.assigneeEmail || 'johana@com-see.com');
    if (!assignee) {
      console.error(`[DRV] Assignee not found: ${settings.assigneeEmail}`);
      return { created: 0, skipped: 0, error: 'Assignee not found' };
    }

    let created = 0;
    let skipped = 0;

    for (const client of platinumClients) {
      const existingSchedule = await db
        .select()
        .from(drvSchedule)
        .where(
          and(
            eq(drvSchedule.clientId, client.id),
            eq(drvSchedule.year, nextMonthYear),
            eq(drvSchedule.month, nextMonth)
          )
        );

      if (existingSchedule.length > 0) {
        console.log(`[DRV] Schedule already exists for ${client.name} (${nextMonth}/${nextMonthYear})`);
        skipped++;
        continue;
      }

      const dayOfMonth = Math.min(settings.defaultDayOfMonth || 15, 28);
      const scheduledDate = new Date(nextMonthYear, nextMonth - 1, dayOfMonth, 10, 0, 0);

      const title = (settings.taskTitleTemplate || 'DRV Mensuel - {{clientName}}')
        .replace('{{clientName}}', client.name);
      const description = (settings.taskDescriptionTemplate || '')
        .replace(/\{\{clientName\}\}/g, client.name);

      const project = await this.getProjectForClient(client.id);

      if (!project) {
        console.log(`[DRV] No project found for client ${client.name}, skipping`);
        skipped++;
        continue;
      }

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
          year: nextMonthYear,
          month: nextMonth,
          scheduledDate,
          taskId: task.id,
          status: 'scheduled',
        });

        await storage.createActivity({
          action: 'created',
          description: `Tâche DRV créée automatiquement pour ${client.name}`,
          userId: 'system',
          taskId: task.id,
          projectId: project.id,
        });

        console.log(`[DRV] Created task for ${client.name}: ${title}`);
        created++;
      } catch (error) {
        console.error(`[DRV] Error creating task for ${client.name}:`, error);
      }
    }

    return { created, skipped };
  }

  async checkAndSendReminders() {
    const settings = await this.getSettings();
    
    if (!settings || !settings.isEnabled) {
      return { sent: 0 };
    }

    const now = new Date();
    const reminderDays = settings.reminderDaysBefore || 7;
    const secondReminderDays = settings.secondReminderDaysBefore || 1;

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

    for (const { schedule, clientName, clientEmail } of upcomingSchedules) {
      const daysUntil = Math.ceil((schedule.scheduledDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      if (daysUntil === reminderDays && !schedule.reminderSentAt) {
        await this.sendReminderEmail(schedule, clientName || 'Client', settings.assigneeEmail || '', 'first');
        await db
          .update(drvSchedule)
          .set({ reminderSentAt: new Date() })
          .where(eq(drvSchedule.id, schedule.id));
        sent++;
      }

      if (daysUntil === secondReminderDays && !schedule.secondReminderSentAt) {
        await this.sendReminderEmail(schedule, clientName || 'Client', settings.assigneeEmail || '', 'second');
        await db
          .update(drvSchedule)
          .set({ secondReminderSentAt: new Date() })
          .where(eq(drvSchedule.id, schedule.id));
        sent++;
      }
    }

    return { sent };
  }

  private async sendReminderEmail(schedule: typeof drvSchedule.$inferSelect, clientName: string, assigneeEmail: string, type: 'first' | 'second') {
    const daysText = type === 'first' ? '7 jours' : '1 jour';
    const subject = `Rappel DRV: ${clientName} dans ${daysText}`;
    const scheduledDate = new Date(schedule.scheduledDate).toLocaleDateString('fr-FR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Rappel DRV - ${clientName}</h2>
        <p>Bonjour,</p>
        <p>Ceci est un rappel pour votre rendez-vous mensuel avec <strong>${clientName}</strong>.</p>
        <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 0;"><strong>Date:</strong> ${scheduledDate}</p>
          <p style="margin: 10px 0 0 0;"><strong>Client:</strong> ${clientName}</p>
        </div>
        <p>N'oubliez pas de préparer les éléments suivants:</p>
        <ul>
          <li>Rapport de performances</li>
          <li>Points sur les projets en cours</li>
          <li>Nouvelles opportunités à présenter</li>
        </ul>
        <p style="color: #6b7280; font-size: 12px; margin-top: 30px;">
          Ce message a été envoyé automatiquement par le système de gestion DRV.
        </p>
      </div>
    `;

    try {
      await jobQueue.addJob('send_email_notification', {
        to: assigneeEmail,
        subject,
        html,
      });
      console.log(`[DRV] Reminder email queued for ${clientName} (${type})`);
    } catch (error) {
      console.error(`[DRV] Error sending reminder email:`, error);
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
