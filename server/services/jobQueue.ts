import { db } from '../db';
import { eq } from 'drizzle-orm';

interface Job {
  id: string;
  type: string;
  data: any;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  attempts: number;
  maxAttempts: number;
  createdAt: Date;
  lastAttemptAt?: Date;
  error?: string;
  result?: any;
}

interface JobHandler {
  (data: any): Promise<any>;
}

interface JobQueueConfig {
  maxConcurrency: number;
  retryDelay: number; // ms
  maxRetries: number;
}

const defaultConfig: JobQueueConfig = {
  maxConcurrency: 3,
  retryDelay: 5000, // 5 secondes
  maxRetries: 3,
};

class JobQueue {
  private jobs: Map<string, Job> = new Map();
  private handlers: Map<string, JobHandler> = new Map();
  private processingCount = 0;
  private config: JobQueueConfig;
  private isRunning = false;
  private processInterval: NodeJS.Timeout | null = null;
  private jobHistory: Job[] = [];
  private maxHistorySize = 100;

  constructor(config: Partial<JobQueueConfig> = {}) {
    this.config = { ...defaultConfig, ...config };
  }

  registerHandler(type: string, handler: JobHandler): void {
    this.handlers.set(type, handler);
    console.log(`[JobQueue] Registered handler for job type: ${type}`);
  }

  async addJob(type: string, data: any, options?: { maxAttempts?: number }): Promise<string> {
    const id = `${type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const job: Job = {
      id,
      type,
      data,
      status: 'pending',
      attempts: 0,
      maxAttempts: options?.maxAttempts ?? this.config.maxRetries,
      createdAt: new Date(),
    };

    this.jobs.set(id, job);
    console.log(`[JobQueue] Added job: ${id} (type: ${type})`);

    if (this.isRunning) {
      void this.processNextJob();
    }

    return id;
  }

  private async processNextJob(): Promise<void> {
    if (this.processingCount >= this.config.maxConcurrency) {
      return;
    }

    const pendingJobs = Array.from(this.jobs.values())
      .filter(job => job.status === 'pending')
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    if (pendingJobs.length === 0) {
      return;
    }

    const job = pendingJobs[0];
    const handler = this.handlers.get(job.type);

    if (!handler) {
      console.error(`[JobQueue] No handler for job type: ${job.type}`);
      job.status = 'failed';
      job.error = 'No handler registered';
      this.moveToHistory(job);
      return;
    }

    job.status = 'processing';
    job.attempts++;
    job.lastAttemptAt = new Date();
    this.processingCount++;

    try {
      console.log(`[JobQueue] Processing job: ${job.id} (attempt ${job.attempts}/${job.maxAttempts})`);
      const result = await handler(job.data);
      
      job.status = 'completed';
      job.result = result;
      console.log(`[JobQueue] Job completed: ${job.id}`);
      this.moveToHistory(job);

    } catch (error: any) {
      console.error(`[JobQueue] Job failed: ${job.id}`, error.message);
      job.error = error.message;

      if (job.attempts < job.maxAttempts) {
        job.status = 'pending';
        console.log(`[JobQueue] Scheduling retry for job: ${job.id} in ${this.config.retryDelay}ms`);
        setTimeout(() => {
          if (this.jobs.has(job.id)) {
            void this.processNextJob();
          }
        }, this.config.retryDelay);
      } else {
        job.status = 'failed';
        console.error(`[JobQueue] Job permanently failed after ${job.attempts} attempts: ${job.id}`);
        this.moveToHistory(job);
      }
    } finally {
      this.processingCount--;
      void this.processNextJob();
    }
  }

  private moveToHistory(job: Job): void {
    this.jobs.delete(job.id);
    this.jobHistory.unshift(job);
    if (this.jobHistory.length > this.maxHistorySize) {
      this.jobHistory.pop();
    }
  }

  start(): void {
    if (this.isRunning) return;
    
    this.isRunning = true;
    console.log('[JobQueue] Started');

    this.processInterval = setInterval(() => {
      void this.processNextJob();
    }, 1000);
  }

  stop(): void {
    if (!this.isRunning) return;

    this.isRunning = false;
    if (this.processInterval) {
      clearInterval(this.processInterval);
      this.processInterval = null;
    }
    console.log('[JobQueue] Stopped');
  }

  getStatus(): {
    isRunning: boolean;
    pendingJobs: number;
    processingJobs: number;
    completedJobs: number;
    failedJobs: number;
    handlers: string[];
  } {
    const pending = Array.from(this.jobs.values()).filter(j => j.status === 'pending').length;
    const processing = Array.from(this.jobs.values()).filter(j => j.status === 'processing').length;
    const completed = this.jobHistory.filter(j => j.status === 'completed').length;
    const failed = this.jobHistory.filter(j => j.status === 'failed').length;

    return {
      isRunning: this.isRunning,
      pendingJobs: pending,
      processingJobs: processing,
      completedJobs: completed,
      failedJobs: failed,
      handlers: Array.from(this.handlers.keys()),
    };
  }

  getJobHistory(): Job[] {
    return [...this.jobHistory];
  }

  getJob(id: string): Job | undefined {
    return this.jobs.get(id) || this.jobHistory.find(j => j.id === id);
  }
}

export const jobQueue = new JobQueue();

export type { Job, JobHandler, JobQueueConfig };
