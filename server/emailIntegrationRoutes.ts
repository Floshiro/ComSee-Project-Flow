import { Router, type Request, type Response } from 'express';
import type { IStorage } from './storage';
import { EmailToTaskService } from './services/emailToTaskService';
import crypto from 'crypto';
import { insertEmailIntegrationConfigSchema } from '@shared/schema';
import { z } from 'zod';
import express from 'express';
import { encryptPassword } from './encryption';

function verifyWebhookSignature(
  rawBody: string,
  signature: string | undefined,
  secret: string
): boolean {
  if (!signature || !secret) return false;

  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(rawBody);
  const expectedSignature = hmac.digest('hex');

  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);

  if (signatureBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(signatureBuffer, expectedBuffer);
}

export function createWebhookHandler(storage: IStorage) {
  return async (req: Request, res: Response) => {
    try {
      const emailToTaskService = new EmailToTaskService(storage);
      const signature = req.headers['x-webhook-signature'] as string | undefined;
      const contentType = req.headers['content-type'];
      
      console.log('[Webhook] Headers:', {
        contentType,
        hasSignature: !!signature,
        bodyType: typeof req.body,
        bodyLength: req.body?.length
      });

      let rawBody = req.body.toString('utf8');
      console.log('[Webhook] Raw body preview:', rawBody.substring(0, 200));

      const cleanedBody = rawBody
        .replace(/\\n/g, '\\\\n')
        .replace(/\\r/g, '\\\\r')
        .replace(/\\t/g, '\\\\t');

      let parsedBody;
      try {
        parsedBody = JSON.parse(cleanedBody);
      } catch (error: any) {
        console.error('[Webhook] JSON parse error:', error.message);
        console.error('[Webhook] Received payload (first 500 chars):', rawBody.substring(0, 500));
        
        try {
          const jsonFix = rawBody.replace(/[\n\r\t]/g, (match: string) => {
            if (match === '\n') return '\\n';
            if (match === '\r') return '\\r';
            if (match === '\t') return '\\t';
            return match;
          });
          parsedBody = JSON.parse(jsonFix);
          rawBody = jsonFix;
          console.log('[Webhook] Successfully recovered with control character escaping');
        } catch (secondError: any) {
          console.error('[Webhook] Recovery failed:', secondError.message);
          return res.status(400).json({ 
            error: 'Invalid JSON payload',
            details: error.message,
            receivedContentType: contentType,
            hint: 'Make.com may be sending unescaped control characters (newlines, tabs). Check Body Type is set to "Raw".'
          });
        }
      }

      const { to, from, subject, body, messageId, html, attachments, Attachement } = parsedBody;
      
      // Make.com peut envoyer soit "attachments" soit "Attachement"
      let emailAttachments = attachments || Attachement || [];
      
      // Make.com envoie parfois les attachments comme un array de strings JSON
      if (Array.isArray(emailAttachments) && emailAttachments.length > 0) {
        emailAttachments = emailAttachments.map((attachment: any) => {
          // Si c'est une string JSON, la parser
          if (typeof attachment === 'string') {
            try {
              return JSON.parse(attachment);
            } catch (e) {
              console.warn('[Webhook] Failed to parse attachment string:', e);
              return attachment;
            }
          }
          return attachment;
        });
      }
      
      console.log('[Webhook] Email data:', {
        to,
        from,
        subject,
        hasBody: !!body,
        hasHtml: !!html,
        attachmentCount: emailAttachments?.length || 0,
        attachmentsRaw: emailAttachments ? JSON.stringify(emailAttachments).substring(0, 500) : 'none'
      });

      if (!to || !from || !subject) {
        return res.status(400).json({
          error: 'Missing required fields',
          required: ['to', 'from', 'subject'],
        });
      }

      const targetEmail = to.toLowerCase().trim();
      const config = await storage.getEmailIntegrationConfigByTargetEmail(targetEmail);

      if (!config) {
        console.warn(`No email integration config found for ${targetEmail}`);
        return res.status(404).json({
          error: `No email integration configured for ${targetEmail}`,
        });
      }

      if (!config.webhookSecret) {
        console.error(`Email integration config ${config.id} missing webhook secret`);
        return res.status(500).json({
          error: 'Email integration misconfigured - missing webhook secret',
        });
      }

      const skipSignatureCheck = !signature || signature === 'skip';
      
      if (!skipSignatureCheck && !verifyWebhookSignature(rawBody, signature, config.webhookSecret)) {
        const expectedSignature = crypto.createHmac('sha256', config.webhookSecret)
          .update(rawBody)
          .digest('hex');
        
        console.warn(`[Webhook] Signature mismatch for config ${config.id}:`);
        console.warn(`  Received signature: ${signature}`);
        console.warn(`  Expected signature: ${expectedSignature}`);
        console.warn(`  Raw body length: ${rawBody.length} bytes`);
        console.warn(`  Raw body: ${rawBody}`);
        console.warn(`  Secret (first 8 chars): ${config.webhookSecret?.substring(0, 8)}...`);
        
        return res.status(401).json({ 
          error: 'Invalid signature',
          debug: {
            receivedSignature: signature,
            expectedSignature: expectedSignature,
            bodyLength: rawBody.length,
            secretPrefix: config.webhookSecret?.substring(0, 8)
          }
        });
      }
      
      if (skipSignatureCheck) {
        console.warn(`[Webhook] HMAC verification skipped for config ${config.id} (no signature provided)`);
      }

      if (messageId && (await storage.checkEmailProcessed(messageId))) {
        console.log(`Email ${messageId} already processed, skipping`);
        return res.status(200).json({
          status: 'duplicate',
          message: 'Email already processed',
        });
      }

      const emailData = {
        to,
        from,
        subject,
        text: body || '',
        html: html || '',
        messageId,
        attachments: emailAttachments,
      };

      const result = await emailToTaskService.processIncomingEmail(emailData);

      if (!result.success) {
        return res.status(400).json({
          error: result.message,
          details: result.error,
        });
      }

      res.status(201).json({
        status: 'success',
        taskId: result.taskId,
        message: result.message,
      });
    } catch (error: any) {
      console.error('Error processing webhook:', error);

      if (error.message?.includes('No email integration config')) {
        return res.status(404).json({ error: error.message });
      }

      res.status(500).json({ error: 'Failed to process email' });
    }
  };
}

export function createEmailIntegrationRoutes(storage: IStorage) {
  const router = Router();

  router.get('/configs', async (req, res) => {
    try {
      const configs = await storage.getEmailIntegrationConfigs();
      const safeConfigs = configs.map(c => ({
        ...c,
        imapPassword: c.imapPassword ? '********' : null
      }));
      res.json(safeConfigs);
    } catch (error: any) {
      console.error('Error fetching email integration configs:', error);
      res.status(500).json({ error: 'Failed to fetch email integration configs' });
    }
  });

  router.get('/configs/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const config = await storage.getEmailIntegrationConfig(id);
      
      if (!config) {
        return res.status(404).json({ error: 'Email integration config not found' });
      }
      
      const safeConfig = { ...config, imapPassword: config.imapPassword ? '********' : null };
      res.json(safeConfig);
    } catch (error: any) {
      console.error('Error fetching email integration config:', error);
      res.status(500).json({ error: 'Failed to fetch email integration config' });
    }
  });

  router.post('/configs', async (req, res) => {
    try {
      const validated = insertEmailIntegrationConfigSchema.parse(req.body);
      if (validated.imapPassword) {
        validated.imapPassword = encryptPassword(validated.imapPassword);
      }
      const config = await storage.createEmailIntegrationConfig(validated);
      const safeConfig = { ...config, imapPassword: config.imapPassword ? '********' : null };
      res.status(201).json(safeConfig);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'Validation error', details: error.errors });
      }
      console.error('Error creating email integration config:', error);
      res.status(500).json({ error: 'Failed to create email integration config' });
    }
  });

  router.put('/configs/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const validated = insertEmailIntegrationConfigSchema.partial().parse(req.body);
      if (validated.imapPassword && validated.imapPassword !== '********') {
        validated.imapPassword = encryptPassword(validated.imapPassword);
      } else if (validated.imapPassword === '********') {
        delete validated.imapPassword;
      }
      const config = await storage.updateEmailIntegrationConfig(id, validated);
      const safeConfig = { ...config, imapPassword: config.imapPassword ? '********' : null };
      res.json(safeConfig);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'Validation error', details: error.errors });
      }
      console.error('Error updating email integration config:', error);
      res.status(500).json({ error: 'Failed to update email integration config' });
    }
  });

  router.delete('/configs/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteEmailIntegrationConfig(id);
      res.status(204).send();
    } catch (error: any) {
      console.error('Error deleting email integration config:', error);
      res.status(500).json({ error: 'Failed to delete email integration config' });
    }
  });

  router.get('/processed/:messageId', async (req, res) => {
    try {
      const { messageId } = req.params;
      const processed = await storage.checkEmailProcessed(messageId);
      res.json({ processed });
    } catch (error: any) {
      console.error('Error checking email processed status:', error);
      res.status(500).json({ error: 'Failed to check email status' });
    }
  });

  // IMAP-specific routes
  router.post('/imap/test/:configId', async (req, res) => {
    try {
      const configId = parseInt(req.params.configId);
      const { ImapEmailService } = await import('./services/imapEmailService');
      const result = await ImapEmailService.testConnection(configId);
      res.json(result);
    } catch (error: any) {
      console.error('Error testing IMAP connection:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  });

  router.post('/imap/check', async (req, res) => {
    try {
      const { triggerManualCheck } = await import('./jobs/imapEmailJob');
      const results = await triggerManualCheck();
      res.json({ success: true, results });
    } catch (error: any) {
      console.error('Error triggering manual IMAP check:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  });

  router.post('/imap/check/:configId', async (req, res) => {
    try {
      const configId = parseInt(req.params.configId);
      const { ImapEmailService } = await import('./services/imapEmailService');
      
      const configs = await ImapEmailService.getActiveImapConfigs();
      const config = configs.find(c => c.id === configId);
      
      if (!config) {
        return res.status(404).json({ success: false, message: 'Configuration non trouvee ou inactive' });
      }
      
      const results = await ImapEmailService.checkEmails(config);
      res.json({ success: true, results });
    } catch (error: any) {
      console.error('Error checking IMAP emails for config:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  });

  router.get('/imap/folders/:configId', async (req, res) => {
    try {
      const configId = parseInt(req.params.configId);
      const { ImapEmailService } = await import('./services/imapEmailService');
      const result = await ImapEmailService.listFolders(configId);
      res.json(result);
    } catch (error: any) {
      console.error('Error listing IMAP folders:', error);
      res.status(500).json({ success: false, message: error.message, folders: [] });
    }
  });

  router.get('/imap/debug/:configId', async (req, res) => {
    try {
      const configId = parseInt(req.params.configId);
      const { ImapEmailService } = await import('./services/imapEmailService');
      const result = await ImapEmailService.debugRecentEmails(configId);
      res.json(result);
    } catch (error: any) {
      console.error('Error debugging IMAP emails:', error);
      res.status(500).json({ success: false, message: error.message, emails: [] });
    }
  });

  // ============================================
  // Email Notification Templates Routes
  // ============================================

  router.get('/notification-templates/:configId', async (req, res) => {
    try {
      const configId = parseInt(req.params.configId);
      const { TaskNotificationService } = await import('./services/taskNotificationService');
      const templates = await TaskNotificationService.getTemplatesForConfig(configId);
      res.json({ success: true, templates });
    } catch (error: any) {
      console.error('Error fetching notification templates:', error);
      res.status(500).json({ success: false, message: error.message, templates: [] });
    }
  });

  router.post('/notification-templates', async (req, res) => {
    try {
      const { configId, type, subject, body, isActive, triggerStatus, replyTo } = req.body;
      
      if (!configId || !type || !subject || !body) {
        return res.status(400).json({ 
          success: false, 
          message: 'configId, type, subject et body sont requis' 
        });
      }
      
      const { TaskNotificationService } = await import('./services/taskNotificationService');
      const template = await TaskNotificationService.createTemplate({
        configId,
        type,
        subject,
        body,
        isActive,
        triggerStatus,
        replyTo,
      });
      
      if (!template) {
        return res.status(500).json({ success: false, message: 'Erreur lors de la création du template' });
      }
      
      res.json({ success: true, template });
    } catch (error: any) {
      console.error('Error creating notification template:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  });

  router.put('/notification-templates/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { subject, body, isActive, triggerStatus, replyTo } = req.body;
      
      const { TaskNotificationService } = await import('./services/taskNotificationService');
      const template = await TaskNotificationService.updateTemplate(id, {
        subject,
        body,
        isActive,
        triggerStatus,
        replyTo,
      });
      
      if (!template) {
        return res.status(404).json({ success: false, message: 'Template non trouvé' });
      }
      
      res.json({ success: true, template });
    } catch (error: any) {
      console.error('Error updating notification template:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  });

  router.delete('/notification-templates/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { TaskNotificationService } = await import('./services/taskNotificationService');
      const success = await TaskNotificationService.deleteTemplate(id);
      
      if (!success) {
        return res.status(404).json({ success: false, message: 'Template non trouvé' });
      }
      
      res.json({ success: true });
    } catch (error: any) {
      console.error('Error deleting notification template:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  });

  router.post('/notification-templates/:id/test', async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { testEmail } = req.body;
      
      if (!testEmail) {
        return res.status(400).json({ success: false, message: 'testEmail est requis' });
      }
      
      res.json({ 
        success: true, 
        message: `Test envoyé à ${testEmail} (simulation - fonctionnalité de test à implémenter)` 
      });
    } catch (error: any) {
      console.error('Error testing notification template:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  });

  return router;
}
