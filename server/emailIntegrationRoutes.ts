import { Router, type Request, type Response } from 'express';
import type { IStorage } from './storage';
import { EmailToTaskService } from './services/emailToTaskService';
import crypto from 'crypto';
import { insertEmailIntegrationConfigSchema } from '@shared/schema';
import { z } from 'zod';
import express from 'express';

export function createWebhookHandler(storage: IStorage) {
  return async (req: Request, res: Response) => {
    try {
      const emailToTaskService = new EmailToTaskService(storage);
      const signature = req.headers['x-webhook-signature'] as string | undefined;
      const rawBody = req.body.toString('utf8');

      let parsedBody;
      try {
        parsedBody = JSON.parse(rawBody);
      } catch (error) {
        return res.status(400).json({ error: 'Invalid JSON payload' });
      }

      const { to, from, subject, body, messageId, html } = parsedBody;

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

      if (!verifyWebhookSignature(rawBody, signature, config.webhookSecret)) {
        console.warn(`Invalid webhook signature for config ${config.id}`);
        return res.status(401).json({ error: 'Invalid signature' });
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
        body: html || body || '',
        messageId,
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

  router.get('/configs', async (req, res) => {
    try {
      const configs = await storage.getEmailIntegrationConfigs();
      res.json(configs);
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
      
      res.json(config);
    } catch (error: any) {
      console.error('Error fetching email integration config:', error);
      res.status(500).json({ error: 'Failed to fetch email integration config' });
    }
  });

  router.post('/configs', async (req, res) => {
    try {
      const validated = insertEmailIntegrationConfigSchema.parse(req.body);
      const config = await storage.createEmailIntegrationConfig(validated);
      res.status(201).json(config);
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
      const config = await storage.updateEmailIntegrationConfig(id, validated);
      res.json(config);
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

  return router;
}
