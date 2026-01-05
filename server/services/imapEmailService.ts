import Imap from 'imap';
import { simpleParser, ParsedMail, Attachment } from 'mailparser';
import { db } from '../db';
import { emailIntegrationConfigs, tasks, files, processedEmails } from '@shared/schema';
import { eq, and, isNotNull } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import * as fs from 'fs';
import * as path from 'path';
import { decryptPassword } from '../encryption';
import { syncTaskToAssigneeCalendarAsync } from './googleCalendarService';

interface ImapConfig {
  id: number;
  name: string;
  targetEmail: string;
  projectId: number;
  defaultPriority: string | null;
  defaultStatus: string | null;
  assigneeId: string | null;
  imapHost: string;
  imapPort: number;
  imapUser: string;
  imapPassword: string;
  imapUseTls: boolean;
  imapFolder: string;
  imapFilterFrom: string | null;
  imapFilterTo: string | null;
  imapStartDate: Date | null;
}

interface EmailToTaskResult {
  success: boolean;
  taskId?: number;
  message: string;
  error?: string;
}

export class ImapEmailService {
  private static uploadsDir = path.join(process.cwd(), 'uploads');

  static async getActiveImapConfigs(): Promise<ImapConfig[]> {
    const configs = await db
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
      );
    
    return configs.filter(c => 
      c.imapHost && c.imapUser && c.imapPassword
    ).map(c => {
      let password = c.imapPassword!;
      try {
        const parts = password.split(':');
        if (parts.length === 4 && parts[0].length > 20) {
          password = decryptPassword(password);
        }
      } catch (e) {
        console.warn(`[IMAP] Could not decrypt password for config ${c.id}, using raw value`);
      }
      return {
        id: c.id,
        name: c.name,
        targetEmail: c.targetEmail,
        projectId: c.projectId,
        defaultPriority: c.defaultPriority,
        defaultStatus: c.defaultStatus,
        assigneeId: c.assigneeId,
        imapHost: c.imapHost!,
        imapPort: c.imapPort || 993,
        imapUser: c.imapUser!,
        imapPassword: password,
        imapUseTls: c.imapUseTls ?? true,
        imapFolder: c.imapFolder || 'INBOX',
        imapFilterFrom: c.imapFilterFrom,
        imapFilterTo: c.imapFilterTo,
        imapStartDate: c.imapLastCheck,
      };
    });
  }

  static async checkEmails(config: ImapConfig): Promise<EmailToTaskResult[]> {
    return new Promise((resolve, reject) => {
      const results: EmailToTaskResult[] = [];
      
      const imap = new Imap({
        user: config.imapUser,
        password: config.imapPassword,
        host: config.imapHost,
        port: config.imapPort,
        tls: config.imapUseTls,
        tlsOptions: { rejectUnauthorized: false },
      });

      imap.once('ready', () => {
        console.log(`[IMAP] Connected to ${config.imapHost} for ${config.name}`);
        
        imap.openBox(config.imapFolder, false, async (err, box) => {
          if (err) {
            console.error(`[IMAP] Error opening folder:`, err);
            imap.end();
            return reject(err);
          }

          const searchCriteria: any[] = ['UNSEEN'];
          
          if (config.imapFilterFrom) {
            searchCriteria.push(['FROM', config.imapFilterFrom]);
          }
          
          // Note: TO filter moved to post-fetch check for distribution list compatibility
          
          if (config.imapStartDate) {
            searchCriteria.push(['SINCE', config.imapStartDate]);
          }
          
          console.log(`[IMAP] Search criteria:`, JSON.stringify(searchCriteria));

          imap.search(searchCriteria, async (searchErr, uids) => {
            if (searchErr) {
              console.error(`[IMAP] Search error:`, searchErr);
              imap.end();
              return reject(searchErr);
            }

            if (!uids || uids.length === 0) {
              console.log(`[IMAP] No new emails for ${config.name}`);
              imap.end();
              return resolve(results);
            }

            console.log(`[IMAP] Found ${uids.length} new emails for ${config.name}`);

            const processEmail = async (uid: number): Promise<void> => {
              return new Promise((resolveEmail) => {
                const fetch = imap.fetch([uid], { bodies: '', markSeen: true });
                
                fetch.on('message', (msg) => {
                  let buffer = '';
                  
                  msg.on('body', (stream) => {
                    stream.on('data', (chunk) => {
                      buffer += chunk.toString('utf8');
                    });
                  });

                  msg.once('end', async () => {
                    try {
                      const parsed = await simpleParser(buffer);
                      
                      // Post-fetch TO filter for distribution list compatibility
                      if (config.imapFilterTo) {
                        const filterTo = config.imapFilterTo.toLowerCase();
                        const toAddresses = this.extractAllRecipients(parsed);
                        
                        if (!toAddresses.some(addr => addr.toLowerCase().includes(filterTo))) {
                          console.log(`[IMAP] Skipping email (TO filter): "${parsed.subject}" - recipients: ${toAddresses.join(', ')}`);
                          resolveEmail();
                          return;
                        }
                      }
                      
                      const result = await this.createTaskFromEmail(parsed, config);
                      results.push(result);
                    } catch (parseErr: any) {
                      console.error(`[IMAP] Parse error:`, parseErr);
                      results.push({
                        success: false,
                        message: 'Failed to parse email',
                        error: parseErr.message,
                      });
                    }
                    resolveEmail();
                  });
                });

                fetch.once('error', (fetchErr) => {
                  console.error(`[IMAP] Fetch error:`, fetchErr);
                  results.push({
                    success: false,
                    message: 'Failed to fetch email',
                    error: fetchErr.message,
                  });
                  resolveEmail();
                });
              });
            };

            for (const uid of uids) {
              await processEmail(uid);
            }

            await db
              .update(emailIntegrationConfigs)
              .set({ imapLastCheck: new Date() })
              .where(eq(emailIntegrationConfigs.id, config.id));

            imap.end();
            resolve(results);
          });
        });
      });

      imap.once('error', (err: any) => {
        console.error(`[IMAP] Connection error for ${config.name}:`, err);
        try {
          imap.end();
        } catch (e) {
          // Ignore cleanup error
        }
        reject(err);
      });

      imap.once('end', () => {
        console.log(`[IMAP] Connection ended for ${config.name}`);
      });

      const connectTimeout = setTimeout(() => {
        try {
          imap.end();
        } catch (e) {
          // Ignore cleanup error
        }
        reject(new Error('IMAP connection timeout after 30s'));
      }, 30000);

      imap.once('ready', () => {
        clearTimeout(connectTimeout);
      });

      imap.connect();
    });
  }

  static async createTaskFromEmail(email: ParsedMail, config: ImapConfig): Promise<EmailToTaskResult> {
    try {
      const messageId = email.messageId || `imap-${Date.now()}-${nanoid(8)}`;
      
      const [existing] = await db
        .select()
        .from(processedEmails)
        .where(eq(processedEmails.messageId, messageId));
      
      if (existing) {
        return {
          success: false,
          message: `Email already processed (messageId: ${messageId})`,
        };
      }

      const fromAddress = email.from?.value?.[0]?.address || 'unknown@email.com';
      const fromName = email.from?.value?.[0]?.name || fromAddress;
      const subject = email.subject || 'Sans objet';
      const textBody = email.text || '';
      const htmlBody = email.html || '';

      const taskTitle = this.cleanSubject(subject);
      const taskDescription = this.formatDescription(fromAddress, fromName, email.date, textBody, htmlBody);

      const [task] = await db
        .insert(tasks)
        .values({
          title: taskTitle,
          description: taskDescription,
          status: config.defaultStatus || 'todo',
          priority: config.defaultPriority || 'medium',
          projectId: config.projectId,
          assigneeId: config.assigneeId,
          position: 0,
          completed: false,
          startDate: email.date || new Date(),
          sourceEmail: fromAddress,
          sourceName: fromName,
          sourceMessageId: messageId,
          sourceConfigId: config.id,
        })
        .returning();

      if (email.attachments && email.attachments.length > 0) {
        await this.processAttachments(email.attachments, task.id, fromAddress);
      }

      await db.insert(processedEmails).values({
        messageId,
        emailIntegrationConfigId: config.id,
        taskId: task.id,
        fromEmail: fromAddress,
        subject,
      });

      console.log(`[IMAP] Task created: ${task.id} - ${taskTitle}`);

      // Sync task to assignee's Google Calendar (async, don't block)
      if (config.assigneeId) {
        void syncTaskToAssigneeCalendarAsync(task.id);
      }

      return {
        success: true,
        taskId: task.id,
        message: `Tache creee: ${taskTitle}`,
      };
    } catch (error: any) {
      console.error(`[IMAP] Error creating task:`, error);
      return {
        success: false,
        message: 'Failed to create task from email',
        error: error.message,
      };
    }
  }

  private static cleanSubject(subject: string): string {
    return subject
      .replace(/^(Re:|Fwd:|Fw:|TR:|RE:)\s*/gi, '')
      .replace(/\[.*?\]\s*/g, '')
      .trim()
      .slice(0, 200) || 'Email sans objet';
  }

  private static extractAllRecipients(email: ParsedMail): string[] {
    const recipients: string[] = [];
    
    // Check To header
    if (email.to) {
      const toArray = Array.isArray(email.to) ? email.to : [email.to];
      for (const addr of toArray) {
        if (addr.value) {
          for (const v of addr.value) {
            if (v.address) recipients.push(v.address);
          }
        }
      }
    }
    
    // Check Cc header
    if (email.cc) {
      const ccArray = Array.isArray(email.cc) ? email.cc : [email.cc];
      for (const addr of ccArray) {
        if (addr.value) {
          for (const v of addr.value) {
            if (v.address) recipients.push(v.address);
          }
        }
      }
    }
    
    // Check Delivered-To header (used by Gmail for forwarded/list emails)
    const headers = email.headers;
    if (headers) {
      const deliveredTo = headers.get('delivered-to');
      if (deliveredTo) {
        if (typeof deliveredTo === 'string') {
          recipients.push(deliveredTo);
        } else if (Array.isArray(deliveredTo)) {
          recipients.push(...deliveredTo.map(d => String(d)));
        }
      }
      
      // Check X-Original-To header
      const xOriginalTo = headers.get('x-original-to');
      if (xOriginalTo) {
        if (typeof xOriginalTo === 'string') {
          recipients.push(xOriginalTo);
        } else if (Array.isArray(xOriginalTo)) {
          recipients.push(...xOriginalTo.map(d => String(d)));
        }
      }
      
      // Check Envelope-To header
      const envelopeTo = headers.get('envelope-to');
      if (envelopeTo) {
        if (typeof envelopeTo === 'string') {
          recipients.push(envelopeTo);
        } else if (Array.isArray(envelopeTo)) {
          recipients.push(...envelopeTo.map(d => String(d)));
        }
      }
    }
    
    return recipients;
  }

  private static formatDescription(
    fromEmail: string,
    fromName: string,
    date: Date | undefined,
    textBody: string,
    htmlBody: string
  ): string {
    const parts: string[] = [];
    
    parts.push(`**Email recu de:** ${fromName} <${fromEmail}>`);
    
    if (date) {
      parts.push(`**Date:** ${date.toLocaleString('fr-FR')}`);
    }
    
    parts.push('---');
    
    const body = textBody || this.stripHtml(htmlBody);
    if (body) {
      const cleanBody = body.trim().slice(0, 5000);
      parts.push(cleanBody);
    }
    
    return parts.join('\n\n');
  }

  private static stripHtml(html: string): string {
    if (!html) return '';
    
    let text = html
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/\n{3,}/g, '\n\n');
    
    return text.trim();
  }

  private static async processAttachments(
    attachments: Attachment[],
    taskId: number,
    uploadedBy: string
  ): Promise<void> {
    try {
      if (!fs.existsSync(this.uploadsDir)) {
        fs.mkdirSync(this.uploadsDir, { recursive: true });
      }

      for (const attachment of attachments) {
        if (!attachment.content) continue;

        const originalName = attachment.filename || `attachment-${nanoid(6)}`;
        const ext = path.extname(originalName) || '';
        const uniqueFilename = `${nanoid()}${ext}`;
        const filePath = path.join(this.uploadsDir, uniqueFilename);

        fs.writeFileSync(filePath, attachment.content);

        await db.insert(files).values({
          filename: uniqueFilename,
          originalName,
          size: attachment.size || attachment.content.length,
          mimeType: attachment.contentType || 'application/octet-stream',
          taskId,
          uploadedBy,
        });

        console.log(`[IMAP] Attachment saved: ${originalName} -> ${uniqueFilename}`);
      }
    } catch (error: any) {
      console.error('[IMAP] Error processing attachments:', error);
    }
  }

  static async checkAllConfigs(): Promise<{ config: string; results: EmailToTaskResult[] }[]> {
    const configs = await this.getActiveImapConfigs();
    const allResults: { config: string; results: EmailToTaskResult[] }[] = [];

    console.log(`[IMAP] Checking ${configs.length} active IMAP configuration(s)`);

    for (const config of configs) {
      try {
        const results = await this.checkEmails(config);
        allResults.push({ config: config.name, results });
      } catch (error: any) {
        console.error(`[IMAP] Error checking ${config.name}:`, error.message);
        allResults.push({
          config: config.name,
          results: [{
            success: false,
            message: `Connection error: ${error.message}`,
            error: error.message,
          }],
        });
      }
    }

    return allResults;
  }

  static async testConnection(configId: number): Promise<{ success: boolean; message: string }> {
    const [config] = await db
      .select()
      .from(emailIntegrationConfigs)
      .where(eq(emailIntegrationConfigs.id, configId));

    if (!config) {
      return { success: false, message: 'Configuration non trouvee' };
    }

    if (!config.imapHost || !config.imapUser || !config.imapPassword) {
      return { success: false, message: 'Configuration IMAP incomplete' };
    }

    let password = config.imapPassword;
    try {
      const parts = password.split(':');
      if (parts.length === 4 && parts[0].length > 20) {
        password = decryptPassword(password);
      }
    } catch (e) {
      console.warn(`[IMAP] Could not decrypt password for test, using raw value`);
    }

    return new Promise((resolve) => {
      const imap = new Imap({
        user: config.imapUser!,
        password: password,
        host: config.imapHost!,
        port: config.imapPort || 993,
        tls: config.imapUseTls ?? true,
        tlsOptions: { rejectUnauthorized: false },
        connTimeout: 10000,
        authTimeout: 10000,
      });

      const timeout = setTimeout(() => {
        imap.end();
        resolve({ success: false, message: 'Connection timeout (10s)' });
      }, 15000);

      imap.once('ready', () => {
        clearTimeout(timeout);
        imap.end();
        resolve({ success: true, message: 'Connexion IMAP reussie!' });
      });

      imap.once('error', (err: any) => {
        clearTimeout(timeout);
        console.error('[IMAP] Test connection error:', err);
        resolve({ success: false, message: `Erreur: ${err.message}` });
      });

      imap.connect();
    });
  }

  static async listFolders(configId: number): Promise<{ success: boolean; folders?: string[]; message: string }> {
    const [config] = await db
      .select()
      .from(emailIntegrationConfigs)
      .where(eq(emailIntegrationConfigs.id, configId));

    if (!config) {
      return { success: false, message: 'Configuration non trouvee', folders: [] };
    }

    if (!config.imapHost || !config.imapUser || !config.imapPassword) {
      return { success: false, message: 'Configuration IMAP incomplete', folders: [] };
    }

    let password = config.imapPassword;
    try {
      const parts = password.split(':');
      if (parts.length === 4 && parts[0].length > 20) {
        password = decryptPassword(password);
      }
    } catch (e) {
      console.warn(`[IMAP] Could not decrypt password for folder list, using raw value`);
    }

    return new Promise((resolve) => {
      const imap = new Imap({
        user: config.imapUser!,
        password: password,
        host: config.imapHost!,
        port: config.imapPort || 993,
        tls: config.imapUseTls ?? true,
        tlsOptions: { rejectUnauthorized: false },
        connTimeout: 10000,
        authTimeout: 10000,
      });

      const timeout = setTimeout(() => {
        imap.end();
        resolve({ success: false, message: 'Connection timeout (10s)', folders: [] });
      }, 15000);

      imap.once('ready', () => {
        imap.getBoxes((err: any, boxes: any) => {
          clearTimeout(timeout);
          if (err) {
            imap.end();
            resolve({ success: false, message: `Erreur: ${err.message}`, folders: [] });
            return;
          }

          const folders: string[] = [];
          const extractFolders = (boxList: any, prefix = '') => {
            for (const name of Object.keys(boxList)) {
              const fullName = prefix ? `${prefix}/${name}` : name;
              folders.push(fullName);
              if (boxList[name].children) {
                extractFolders(boxList[name].children, fullName);
              }
            }
          };
          extractFolders(boxes);

          imap.end();
          resolve({ success: true, message: `${folders.length} dossiers trouves`, folders });
        });
      });

      imap.once('error', (err: any) => {
        clearTimeout(timeout);
        console.error('[IMAP] List folders error:', err);
        resolve({ success: false, message: `Erreur: ${err.message}`, folders: [] });
      });

      imap.connect();
    });
  }

  static async debugRecentEmails(configId: number): Promise<{ success: boolean; emails: any[]; message: string }> {
    const [config] = await db
      .select()
      .from(emailIntegrationConfigs)
      .where(eq(emailIntegrationConfigs.id, configId));

    if (!config || !config.imapHost || !config.imapUser || !config.imapPassword) {
      return { success: false, emails: [], message: 'Configuration incomplete' };
    }

    let password = config.imapPassword;
    try {
      const parts = password.split(':');
      if (parts.length === 4 && parts[0].length > 20) {
        password = decryptPassword(password);
      }
    } catch (e) {
      // Use raw value
    }

    return new Promise((resolve) => {
      const imap = new Imap({
        user: config.imapUser!,
        password: password,
        host: config.imapHost!,
        port: config.imapPort || 993,
        tls: config.imapUseTls ?? true,
        tlsOptions: { rejectUnauthorized: false },
        connTimeout: 15000,
        authTimeout: 15000,
      });

      const timeout = setTimeout(() => {
        imap.end();
        resolve({ success: false, emails: [], message: 'Timeout' });
      }, 30000);

      imap.once('ready', () => {
        const folder = config.imapFolder || 'INBOX';
        imap.openBox(folder, true, (err) => {
          if (err) {
            clearTimeout(timeout);
            imap.end();
            resolve({ success: false, emails: [], message: `Folder error: ${err.message}` });
            return;
          }

          // Search for ALL emails (not just unseen) from the last 7 days
          const sevenDaysAgo = new Date();
          sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
          
          imap.search([['SINCE', sevenDaysAgo]], (searchErr, uids) => {
            if (searchErr || !uids || uids.length === 0) {
              clearTimeout(timeout);
              imap.end();
              resolve({ success: true, emails: [], message: 'No emails found in last 7 days' });
              return;
            }

            const recentUids = uids.slice(-10); // Get last 10 emails
            const emails: any[] = [];
            let processed = 0;

            const fetch = imap.fetch(recentUids, { bodies: 'HEADER.FIELDS (FROM TO SUBJECT DATE)', struct: true });

            fetch.on('message', (msg, seqno) => {
              let headers = '';
              
              msg.on('body', (stream) => {
                stream.on('data', (chunk) => {
                  headers += chunk.toString('utf8');
                });
              });

              msg.once('attributes', (attrs) => {
                msg.once('end', () => {
                  const lines = headers.split('\r\n');
                  const email: any = { uid: seqno, flags: attrs.flags };
                  
                  for (const line of lines) {
                    if (line.toLowerCase().startsWith('from:')) {
                      email.from = line.substring(5).trim();
                    } else if (line.toLowerCase().startsWith('to:')) {
                      email.to = line.substring(3).trim();
                    } else if (line.toLowerCase().startsWith('subject:')) {
                      email.subject = line.substring(8).trim();
                    } else if (line.toLowerCase().startsWith('date:')) {
                      email.date = line.substring(5).trim();
                    }
                  }
                  
                  emails.push(email);
                  processed++;

                  if (processed === recentUids.length) {
                    clearTimeout(timeout);
                    imap.end();
                    resolve({ success: true, emails, message: `${emails.length} emails trouves` });
                  }
                });
              });
            });

            fetch.once('error', (fetchErr) => {
              clearTimeout(timeout);
              imap.end();
              resolve({ success: false, emails: [], message: `Fetch error: ${fetchErr.message}` });
            });

            fetch.once('end', () => {
              if (processed === 0) {
                clearTimeout(timeout);
                imap.end();
                resolve({ success: true, emails: [], message: 'No emails to fetch' });
              }
            });
          });
        });
      });

      imap.once('error', (err: any) => {
        clearTimeout(timeout);
        resolve({ success: false, emails: [], message: `Connection error: ${err.message}` });
      });

      imap.connect();
    });
  }
}
