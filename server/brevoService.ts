export interface EmailRecipient {
  email: string;
  name: string;
}

export interface ValidationEmailData {
  clientName: string;
  articleTitle: string;
  articleOutline: string;
  validationUrl: string;
  rejectionUrl: string;
}

export class BrevoService {
  private apiKey: string;
  private apiUrl = "https://api.brevo.com/v3/smtp/email";

  constructor() {
    this.apiKey = process.env.BREVO_API_KEY || "";
    if (!this.apiKey) {
      console.warn("BREVO_API_KEY n'est pas défini dans les variables d'environnement");
    }
  }

  // Send validation email to client for article approval
  async sendValidationEmail(
    to: EmailRecipient,
    data: ValidationEmailData,
    from: EmailRecipient = { email: "no-reply@projectflow.com", name: "ProjectFlow" }
  ): Promise<boolean> {
    try {
      const htmlContent = this.buildValidationEmailTemplate(data);

      const payload = {
        sender: from,
        to: [to],
        subject: `Nouvel article à valider : ${data.articleTitle}`,
        htmlContent: htmlContent,
      };

      const response = await fetch(this.apiUrl, {
        method: "POST",
        headers: {
          "accept": "application/json",
          "api-key": this.apiKey,
          "content-type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.text();
        console.error("Erreur Brevo:", error);
        throw new Error(`Erreur lors de l'envoi de l'email: ${response.status}`);
      }

      const result = await response.json();
      console.log("Email envoyé avec succès:", result);
      return true;
    } catch (error) {
      console.error("Erreur lors de l'envoi de l'email via Brevo:", error);
      throw error;
    }
  }

  // Build HTML template for validation email
  private buildValidationEmailTemplate(data: ValidationEmailData): string {
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
    }
    .header {
      background: linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%);
      color: white;
      padding: 30px;
      border-radius: 10px 10px 0 0;
      text-align: center;
    }
    .content {
      background: #f9fafb;
      padding: 30px;
      border-radius: 0 0 10px 10px;
    }
    .article-preview {
      background: white;
      padding: 20px;
      border-radius: 8px;
      margin: 20px 0;
      border-left: 4px solid #6366F1;
    }
    .button-container {
      text-align: center;
      margin: 30px 0;
    }
    .button {
      display: inline-block;
      padding: 12px 30px;
      margin: 0 10px;
      border-radius: 6px;
      text-decoration: none;
      font-weight: 600;
      transition: opacity 0.3s;
    }
    .button:hover {
      opacity: 0.9;
    }
    .button-validate {
      background: #10b981;
      color: white;
    }
    .button-reject {
      background: #ef4444;
      color: white;
    }
    .footer {
      text-align: center;
      margin-top: 30px;
      padding-top: 20px;
      border-top: 1px solid #e5e7eb;
      color: #6b7280;
      font-size: 14px;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1 style="margin: 0;">📝 Nouvel article à valider</h1>
  </div>
  
  <div class="content">
    <p>Bonjour <strong>${data.clientName}</strong>,</p>
    
    <p>Nous avons généré un nouvel article de blog pour votre site web. Voici un aperçu :</p>
    
    <div class="article-preview">
      <h2 style="color: #6366F1; margin-top: 0;">${data.articleTitle}</h2>
      <div style="white-space: pre-line; color: #6b7280;">
        ${data.articleOutline}
      </div>
    </div>
    
    <p>Veuillez valider ou refuser cet article en cliquant sur l'un des boutons ci-dessous :</p>
    
    <div class="button-container">
      <a href="${data.validationUrl}" class="button button-validate">
        ✓ Valider l'article
      </a>
      <a href="${data.rejectionUrl}" class="button button-reject">
        ✗ Refuser l'article
      </a>
    </div>
    
    <p style="color: #6b7280; font-size: 14px;">
      Une fois validé, l'article complet sera généré avec le contenu optimisé SEO et une image d'illustration, puis publié automatiquement sur votre site WordPress.
    </p>
  </div>
  
  <div class="footer">
    <p>Cet email a été envoyé par ProjectFlow - Plateforme de gestion de projets</p>
  </div>
</body>
</html>
    `.trim();
  }

  // Send simple notification email
  async sendNotificationEmail(
    to: EmailRecipient,
    subject: string,
    message: string,
    from: EmailRecipient = { email: "no-reply@projectflow.com", name: "ProjectFlow" }
  ): Promise<boolean> {
    try {
      const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
  </style>
</head>
<body>
  <div style="background: #6366F1; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
    <h2 style="margin: 0;">ProjectFlow</h2>
  </div>
  <div style="background: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px;">
    <p>${message}</p>
  </div>
</body>
</html>
      `.trim();

      const payload = {
        sender: from,
        to: [to],
        subject: subject,
        htmlContent: htmlContent,
      };

      const response = await fetch(this.apiUrl, {
        method: "POST",
        headers: {
          "accept": "application/json",
          "api-key": this.apiKey,
          "content-type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.text();
        console.error("Erreur Brevo:", error);
        return false;
      }

      return true;
    } catch (error) {
      console.error("Erreur lors de l'envoi de l'email via Brevo:", error);
      return false;
    }
  }
}

export const brevoService = new BrevoService();
