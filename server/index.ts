import express, { type Request, Response, NextFunction } from "express";
import { createServer } from "http";
import { setupVite, serveStatic, log } from "./vite";
import { registerRoutes } from "./routes";
import { createWebhookHandler } from "./emailIntegrationRoutes";
import { storage } from "./storage";
import { startImapEmailJob } from "./jobs/imapEmailJob";
import { jobQueue } from "./services/jobQueue";
import { registerAllJobHandlers } from "./services/jobHandlers";
import { seedMenuItems } from "./seedMenuItems";
import { seedAiPrompts } from "./seedAiPrompts";
import { migrateWpQualityAudits } from "./wpQualityRoutes";
import { startDrvJob } from "./jobs/drvJob";

const app = express();

app.post(
  '/api/email-integrations/webhook',
  express.raw({ type: 'application/json', limit: '10mb' }),
  createWebhookHandler(storage)
);

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: false, limit: '50mb' }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  const status = err.status || err.statusCode || 500;
  const message = err.message || "Internal Server Error";
  res.status(status).json({ message });
});

(async () => {
  const server = await registerRoutes(app);

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on port 5000
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = 5000;
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, async () => {
    log(`serving on port ${port}`);
    
    // Ensure wp_quality_audits table exists
    await migrateWpQualityAudits();

    // Seed essential menu items (ensures they exist in production)
    await seedMenuItems();
    
    // Seed AI prompts (ensures default prompts exist in production)
    await seedAiPrompts();
    
    // Initialize job queue with handlers and start processing
    registerAllJobHandlers();
    jobQueue.start();
    log('[JobQueue] Background job processing started');
    
    // Start the IMAP email job for automatic email-to-task conversion
    startImapEmailJob();
    
    // Start the DRV job for automatic monthly meeting tasks
    startDrvJob();
  });
})();
