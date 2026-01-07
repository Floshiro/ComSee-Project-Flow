import { jobQueue } from './jobQueue';
import { syncTaskToAssigneeCalendarAsync } from './googleCalendarService';

export const JOB_TYPES = {
  SYNC_GOOGLE_CALENDAR: 'sync_google_calendar',
  SEND_EMAIL_NOTIFICATION: 'send_email_notification',
  SEND_GOOGLE_CHAT: 'send_google_chat',
  PROCESS_INCOMING_EMAIL: 'process_incoming_email',
} as const;

export function registerAllJobHandlers(): void {
  jobQueue.registerHandler(JOB_TYPES.SYNC_GOOGLE_CALENDAR, async (data: { taskId: number }) => {
    await syncTaskToAssigneeCalendarAsync(data.taskId);
    return { success: true, taskId: data.taskId };
  });

  jobQueue.registerHandler(JOB_TYPES.SEND_EMAIL_NOTIFICATION, async (data: {
    to: string;
    subject: string;
    html: string;
  }) => {
    const nodemailer = await import('nodemailer');
    
    const smtpHost = process.env.SMTP_HOST;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    
    if (!smtpHost || !smtpUser || !smtpPass) {
      console.log('[JobHandler] SMTP not configured, skipping email');
      return { success: false, reason: 'SMTP not configured' };
    }

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_PORT === '465',
      auth: { user: smtpUser, pass: smtpPass },
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM || smtpUser,
      to: data.to,
      subject: data.subject,
      html: data.html,
    });

    return { success: true, to: data.to };
  });

  jobQueue.registerHandler(JOB_TYPES.SEND_GOOGLE_CHAT, async (data: {
    webhookUrl: string;
    message: string;
  }) => {
    const response = await fetch(data.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: data.message }),
    });

    if (!response.ok) {
      throw new Error(`Google Chat webhook failed: ${response.status}`);
    }

    return { success: true };
  });

  console.log('[JobHandlers] All handlers registered');
}

export async function queueGoogleCalendarSync(taskId: number): Promise<string> {
  return jobQueue.addJob(JOB_TYPES.SYNC_GOOGLE_CALENDAR, { taskId });
}

export async function queueEmailNotification(
  to: string,
  subject: string,
  html: string
): Promise<string> {
  return jobQueue.addJob(JOB_TYPES.SEND_EMAIL_NOTIFICATION, { to, subject, html });
}

export async function queueGoogleChatNotification(
  webhookUrl: string,
  message: string
): Promise<string> {
  return jobQueue.addJob(JOB_TYPES.SEND_GOOGLE_CHAT, { webhookUrl, message });
}
