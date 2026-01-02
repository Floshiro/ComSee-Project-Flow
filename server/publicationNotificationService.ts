import nodemailer from "nodemailer";
import { db } from "./db";
import { 
  publicationNotificationConfigs, 
  publicationNotificationLogs,
  publications,
  clients,
  users,
  PUBLICATION_STATUS_LABELS
} from "@shared/schema";
import { eq, and } from "drizzle-orm";

const fetchImpl = globalThis.fetch || (async (...args: Parameters<typeof fetch>) => {
  const nodeFetch = await import("node-fetch");
  return (nodeFetch.default as unknown as typeof fetch)(...args);
});

const MONTHS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
];

interface PublicationData {
  id: number;
  clientName?: string;
  canal: string;
  periodMonth: number;
  periodYear: number;
  status: string;
  responsableName?: string;
  notes?: string;
}

function replaceVariables(template: string, data: PublicationData): string {
  const period = `${MONTHS[data.periodMonth - 1]} ${data.periodYear}`;
  const statusLabel = PUBLICATION_STATUS_LABELS[data.status] || data.status;
  
  return template
    .replace(/\{\{client_name\}\}/g, data.clientName || "Non défini")
    .replace(/\{\{canal\}\}/g, data.canal || "Non défini")
    .replace(/\{\{period\}\}/g, period)
    .replace(/\{\{status\}\}/g, statusLabel)
    .replace(/\{\{responsable\}\}/g, data.responsableName || "Non assigné")
    .replace(/\{\{date\}\}/g, new Date().toLocaleDateString("fr-FR"))
    .replace(/\{\{notes\}\}/g, data.notes || "Aucune note");
}

async function sendEmail(
  recipients: string[],
  subject: string,
  body: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.sendgrid.net",
      port: parseInt(process.env.SMTP_PORT || "587"),
      secure: false,
      auth: {
        user: process.env.SMTP_USER || "apikey",
        pass: process.env.SMTP_PASSWORD || process.env.SENDGRID_API_KEY,
      },
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM || "notifications@projectflow.com",
      to: recipients.join(", "),
      subject: subject,
      html: body,
    });

    return { success: true };
  } catch (error: any) {
    console.error("Error sending email notification:", error);
    return { success: false, error: error.message };
  }
}

async function sendGoogleChatMessage(
  webhookUrl: string,
  message: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await fetchImpl(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        text: message,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return { success: true };
  } catch (error: any) {
    console.error("Error sending Google Chat notification:", error);
    return { success: false, error: error.message };
  }
}

export async function sendPublicationNotifications(
  publicationId: number,
  newStatus: string
): Promise<void> {
  try {
    const configs = await db
      .select()
      .from(publicationNotificationConfigs)
      .where(
        and(
          eq(publicationNotificationConfigs.triggerStatus, newStatus),
          eq(publicationNotificationConfigs.isActive, true)
        )
      );

    if (configs.length === 0) {
      console.log(`[Publication Notification] No active configs for status: ${newStatus}`);
      return;
    }

    const [publication] = await db
      .select()
      .from(publications)
      .where(eq(publications.id, publicationId));

    if (!publication) {
      console.error(`[Publication Notification] Publication not found: ${publicationId}`);
      return;
    }

    let clientName = "Non défini";
    if (publication.clientId) {
      const [client] = await db
        .select()
        .from(clients)
        .where(eq(clients.id, publication.clientId));
      if (client) {
        clientName = client.name;
      }
    }

    let responsableName = "Non assigné";
    if (publication.responsableAgenceId) {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, publication.responsableAgenceId));
      if (user) {
        responsableName = `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.username || "Non assigné";
      }
    }

    const pubData: PublicationData = {
      id: publication.id,
      clientName,
      canal: publication.canal,
      periodMonth: publication.periodMonth,
      periodYear: publication.periodYear,
      status: newStatus,
      responsableName,
      notes: publication.notes || undefined,
    };

    for (const config of configs) {
      if (config.emailEnabled && config.emailRecipients && config.emailSubject && config.emailBody) {
        const recipients = config.emailRecipients.split(",").map((e) => e.trim()).filter(Boolean);
        const subject = replaceVariables(config.emailSubject, pubData);
        const body = replaceVariables(config.emailBody, pubData);

        const result = await sendEmail(recipients, subject, body);

        await db.insert(publicationNotificationLogs).values({
          configId: config.id,
          publicationId: publicationId,
          channel: "email",
          recipient: config.emailRecipients,
          status: result.success ? "sent" : "failed",
          errorMessage: result.error || null,
        });

        console.log(`[Publication Notification] Email ${result.success ? "sent" : "failed"} for publication ${publicationId}`);
      }

      if (config.googleChatEnabled && config.googleChatWebhookUrl && config.googleChatMessage) {
        const message = replaceVariables(config.googleChatMessage, pubData);

        const result = await sendGoogleChatMessage(config.googleChatWebhookUrl, message);

        await db.insert(publicationNotificationLogs).values({
          configId: config.id,
          publicationId: publicationId,
          channel: "google_chat",
          recipient: config.googleChatWebhookUrl,
          status: result.success ? "sent" : "failed",
          errorMessage: result.error || null,
        });

        console.log(`[Publication Notification] Google Chat ${result.success ? "sent" : "failed"} for publication ${publicationId}`);
      }
    }
  } catch (error: any) {
    console.error("[Publication Notification] Error:", error);
  }
}
