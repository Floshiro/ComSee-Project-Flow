import nodemailer from "nodemailer";
import { db } from "./db";
import { 
  publicationNotificationConfigs, 
  publicationNotificationLogs,
  publications,
  clients,
  users,
  emailIntegrationConfigs,
  PUBLICATION_STATUS_LABELS
} from "@shared/schema";
import { eq, and, isNotNull } from "drizzle-orm";
import { decryptPassword } from "./encryption";

const fetchImpl = globalThis.fetch || (async (...args: Parameters<typeof fetch>) => {
  const nodeFetch = await import("node-fetch");
  return (nodeFetch.default as unknown as typeof fetch)(...args);
});

// Get SMTP config from active email integration config (reuse SAV email settings)
async function getSmtpConfig(): Promise<{ host: string; port: number; user: string; pass: string; from: string } | null> {
  try {
    const [config] = await db
      .select()
      .from(emailIntegrationConfigs)
      .where(
        and(
          eq(emailIntegrationConfigs.isActive, true),
          eq(emailIntegrationConfigs.imapEnabled, true),
          isNotNull(emailIntegrationConfigs.imapHost),
          isNotNull(emailIntegrationConfigs.imapUser),
          isNotNull(emailIntegrationConfigs.imapPassword)
        )
      )
      .limit(1);
    
    if (!config || !config.imapHost || !config.imapUser || !config.imapPassword) {
      return null;
    }
    
    // Decrypt password if encrypted
    let password = config.imapPassword;
    try {
      const parts = password.split(':');
      if (parts.length === 4 && parts[0].length > 20) {
        password = decryptPassword(password);
      }
    } catch (e) {
      console.warn(`[SMTP] Could not decrypt password, using raw value`);
    }
    
    // Convert IMAP host to SMTP host (e.g., imap.gmail.com -> smtp.gmail.com)
    const smtpHost = config.imapHost.replace('imap.', 'smtp.');
    
    return {
      host: smtpHost,
      port: 587, // Standard SMTP port with STARTTLS
      user: config.imapUser,
      pass: password,
      from: config.imapUser // Use the same email as sender
    };
  } catch (error) {
    console.error("[SMTP] Error getting config:", error);
    return null;
  }
}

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
    // Get SMTP config from database (reusing SAV email settings)
    const smtpConfig = await getSmtpConfig();
    
    if (!smtpConfig) {
      return { success: false, error: "Configuration SMTP non trouvée. Configurez d'abord la réception email dans le SAV." };
    }
    
    const transporter = nodemailer.createTransport({
      host: smtpConfig.host,
      port: smtpConfig.port,
      secure: false,
      auth: {
        user: smtpConfig.user,
        pass: smtpConfig.pass,
      },
    });

    await transporter.sendMail({
      from: smtpConfig.from,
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
  console.log(`[Publication Notification] Triggered for publication ${publicationId}, status: ${newStatus}`);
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
      if (config.emailEnabled && config.emailRecipients) {
        const recipients = config.emailRecipients.split(",").map((e) => e.trim()).filter(Boolean);
        const defaultSubject = "[Publication] {{client_name}} - {{canal}} - {{status}}";
        const defaultBody = `<p>La publication pour <strong>{{client_name}}</strong> ({{canal}}) - {{period}} est passée au statut <strong>{{status}}</strong>.</p><p>Responsable: {{responsable}}</p><p>Date: {{date}}</p>`;
        const subject = replaceVariables(config.emailSubject || defaultSubject, pubData);
        const body = replaceVariables(config.emailBody || defaultBody, pubData);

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
