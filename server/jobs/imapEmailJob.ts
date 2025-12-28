import cron from 'node-cron';
import { ImapEmailService } from '../services/imapEmailService';

let isRunning = false;

export function startImapEmailJob() {
  console.log('[IMAP Job] Starting email check scheduler (every 5 minutes)');
  
  cron.schedule('*/5 * * * *', async () => {
    if (isRunning) {
      console.log('[IMAP Job] Previous check still running, skipping...');
      return;
    }

    isRunning = true;
    console.log('[IMAP Job] Checking emails...');

    try {
      const results = await ImapEmailService.checkAllConfigs();
      
      let totalTasks = 0;
      for (const result of results) {
        const tasksCreated = result.results.filter(r => r.success).length;
        totalTasks += tasksCreated;
        if (tasksCreated > 0) {
          console.log(`[IMAP Job] ${result.config}: ${tasksCreated} task(s) created`);
        }
      }
      
      if (totalTasks > 0) {
        console.log(`[IMAP Job] Total: ${totalTasks} task(s) created from emails`);
      }
    } catch (error: any) {
      console.error('[IMAP Job] Error during email check:', error.message);
    } finally {
      isRunning = false;
    }
  });

  setTimeout(async () => {
    console.log('[IMAP Job] Running initial email check...');
    try {
      await ImapEmailService.checkAllConfigs();
    } catch (error: any) {
      console.error('[IMAP Job] Initial check error:', error.message);
    }
  }, 10000);
}

export async function triggerManualCheck(): Promise<{ config: string; results: any[] }[]> {
  if (isRunning) {
    throw new Error('Une verification est deja en cours');
  }

  isRunning = true;
  try {
    return await ImapEmailService.checkAllConfigs();
  } finally {
    isRunning = false;
  }
}
