import cron from 'node-cron';
import { drvService } from '../services/drvService';

export function startDrvJob() {
  console.log('[DRV Job] Starting DRV scheduler');
  
  cron.schedule('0 8 * * *', async () => {
    console.log('[DRV Job] Running daily DRV check...');
    
    try {
      const taskResult = await drvService.generateMonthlyDrvTasks();
      console.log(`[DRV Job] Task generation: ${taskResult.created} created, ${taskResult.skipped} skipped`);
      
      const reminderResult = await drvService.checkAndSendReminders();
      console.log(`[DRV Job] Reminders: ${reminderResult.sent} sent`);
    } catch (error) {
      console.error('[DRV Job] Error:', error);
    }
  }, {
    timezone: 'Europe/Paris'
  });
  
  setTimeout(async () => {
    console.log('[DRV Job] Running initial DRV check...');
    try {
      const taskResult = await drvService.generateMonthlyDrvTasks();
      console.log(`[DRV Job] Initial task generation: ${taskResult.created} created, ${taskResult.skipped} skipped`);
      
      const reminderResult = await drvService.checkAndSendReminders();
      console.log(`[DRV Job] Initial reminders: ${reminderResult.sent} sent`);
    } catch (error) {
      console.error('[DRV Job] Initial check error:', error);
    }
  }, 10000);
}
