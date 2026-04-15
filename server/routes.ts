import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated, isDemoAuthenticated, isDemoMode } from "./replitAuth";
import teamRoutes from "./teamRoutes";
import authRoutes, { sessionConfig } from "./authRoutes";
import seoRoutes from "./seoRoutes";
import { createEmailIntegrationRoutes } from "./emailIntegrationRoutes";
import { sendTaskToMakeWebhook } from "./webhookService";
import dynamicRoutes from "./dynamicRoutes";
import menuRoutes from "./menuRoutes";
import sparkTrafficRoutes from "./sparkTrafficRoutes";
import googleAdsRoutes from "./googleAdsRoutes";
import socialAdsRoutes from "./socialAdsRoutes";
import timeTrackingRoutes from "./timeTrackingRoutes";
import seoActionsRoutes from "./seoActionsRoutes";
import auditRoutes from "./auditRoutes";
import wireframeRoutes from "./wireframeRoutes";
import keywordStrategyRoutes from "./keywordStrategyRoutes";
import publicationRoutes from "./publicationRoutes";
import aiPromptsRoutes from "./aiPromptsRoutes";
import imagePromptsRoutes from "./imagePromptsRoutes";
import backlinksRoutes from "./backlinksRoutes";
import automationRoutes from "./automationRoutes";
import clientReportsRoutes from "./clientReportsRoutes";
import drvRoutes from "./drvRoutes";
import batchImageCollabRoutes from "./batchImageCollabRoutes";
import imageGenerationRoutes from "./imageGenerationRoutes";
import imageSystemRoutes from "./imageSystemRoutes";
import apiKeysRoutes from "./apiKeysRoutes";
import integrationRoutes from "./integrationRoutes";
import analyticsRoutes from "./analyticsRoutes";
import marketingPlanRoutes from "./marketingPlanRoutes";
import rankTrackerRoutes from "./rankTrackerRoutes";
import wpQualityRoutes from "./wpQualityRoutes";
import mcpRouter from "./mcpServer";
import { google } from 'googleapis';
import { encryptToken } from "./encryption";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { jobQueue } from "./services/jobQueue";
import session from "express-session";
import { requireAuth, requireRole, requireAdmin } from "./auth";
import * as schema from "@shared/schema";
import { z } from "zod";
import { 
  insertSpaceSchema,
  insertProjectSchema, 
  insertTaskSchema, 
  insertCommentSchema,
  insertLabelSchema,
  insertActivitySchema,
  insertEmailIntegrationSchema,
  insertProjectTemplateSchema,
  insertTemplateTaskSchema,
  insertDiscoveryFieldConfigSchema,
  insertDiscoveryTabSchema,
  insertOnboardingTabSchema,
  insertOnboardingFieldConfigSchema,
  insertClientContactSchema,
  taskReorderSchema,
  insertCredentialSchema
} from "@shared/schema";
import { EmailService } from "./emailService";
import { webhookService } from "./webhookService";
import { encryptPassword, decryptPassword } from "./encryption";
import multer from "multer";
import path from "path";
import { db } from "./db";
import { eq, desc } from "drizzle-orm";
import Papa from "papaparse";
import fs from "fs";

function safeParseInt(value: any): number | null {
  if (value === undefined || value === null || value === '' || value === 'undefined' || value === 'null') return null;
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? null : parsed;
}

// Configure multer for file uploads
const upload = multer({
  dest: "uploads/",
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
});

// Middleware conditionnel pour l'authentification
// En mode démo: simule une session admin
// En mode production: vérifie l'authentification Replit Auth
const conditionalAuth = (req: any, res: any, next: any) => {
  if (isDemoMode) {
    // Mode démo: auto-login si pas de session
    if (!req.session.userId) {
      req.session.userId = 'admin-user';
      req.session.userRole = 'admin';
    }
    next();
  } else {
    // Mode production: utilise isAuthenticated de Replit Auth
    isAuthenticated(req, res, next);
  }
};

// Alias pour compatibilité avec le code existant
const simulateDemoSession = conditionalAuth;

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication based on mode
  if (isDemoMode) {
    console.log("Running in DEMO MODE - Using individual authentication");
    app.set("trust proxy", 1);
    app.use(session(sessionConfig));
    
    // Auth routes (login, logout, etc.) for demo mode - MUST be before the auth middleware
    app.use('/api/auth', authRoutes);
    
    // Global middleware to require authentication for all /api routes
    // But allow users to login individually (no auto-login)
    app.use('/api', (req: any, res: any, next: any) => {
      // Skip auth for public endpoints (req.path is relative to mount point /api)
      // Integration routes use API key authentication instead of session
      // Google OAuth callback must be public because user is redirected from Google
      const publicPaths = ['/auth/login', '/auth/logout', '/auth/me', '/integration', '/google/callback', '/analytics/auth'];
      if (publicPaths.some(p => req.path.startsWith(p))) {
        return next();
      }
      // If not authenticated, return 401
      if (!req.session.userId) {
        return res.status(401).json({ message: 'Non authentifié - Veuillez vous connecter' });
      }
      next();
    });
  } else {
    console.log("Running in PRODUCTION MODE - Using Replit Auth with Google/GitHub/Apple login");
    // Setup Replit Auth (handles session configuration internally)
    await setupAuth(app);
    
    // Global middleware to require authentication for all /api routes in production
    // Except for public authentication endpoints
    app.use('/api', async (req: any, res: any, next: any) => {
      // Skip auth for public endpoints (req.path is relative to mount point /api)
      // Integration routes use API key authentication instead of session
      // Google OAuth callback must be public because user is redirected from Google
      const publicPaths = ['/login', '/callback', '/logout', '/auth', '/integration', '/google/callback', '/analytics/auth'];
      if (publicPaths.some(p => req.path.startsWith(p))) {
        return next();
      }
      
      // Check if user is authenticated via Replit Auth
      if (!req.isAuthenticated || !req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized - Please log in' });
      }
      
      // Populate session with user info from Replit Auth claims
      const user = req.user as any;
      if (user?.claims?.sub) {
        req.session.userId = user.claims.sub;
        
        // Look up user role from database - try by ID first, then by email
        try {
          let dbUser = await storage.getUser(user.claims.sub);
          
          // If not found by ID, try to find by email (for users created in demo mode)
          if (!dbUser && user.claims.email) {
            dbUser = await storage.getUserByEmail(user.claims.email);
            // Update the user's ID to match Replit Auth ID for future logins
            if (dbUser) {
              console.log(`Updating user ${dbUser.email} ID from ${dbUser.id} to ${user.claims.sub}`);
              await storage.updateUserReplitId(dbUser.id, user.claims.sub);
              req.session.userId = user.claims.sub;
            }
          }
          
          req.session.userRole = dbUser?.role || 'collaborator';
          console.log('Production auth - userId:', req.session.userId, 'role:', req.session.userRole, 'email:', user.claims.email);
        } catch (error) {
          console.error('Error looking up user role:', error);
          req.session.userRole = 'collaborator';
        }
      }
      
      next();
    });
  }

  // Team management routes
  app.use('/api/team', teamRoutes);

  // SEO workflow routes
  app.use('/api/seo', seoRoutes);

  // Email integration routes
  app.use('/api/email-integrations', createEmailIntegrationRoutes(storage));

  // Dynamic entity routes
  app.use('/api/dynamic', dynamicRoutes);

  // Menu administration routes
  app.use('/api/menu-items', menuRoutes);

  // SparkTraffic routes
  app.use('/api/spark-traffic', sparkTrafficRoutes);
  app.use('/api/google-ads', googleAdsRoutes);
  app.use('/api/social-ads', socialAdsRoutes);
  app.use('/api/time-tracking', timeTrackingRoutes);
  app.use('/api/seo-actions', seoActionsRoutes);
  app.use('/api/audit', auditRoutes);
  app.use('/api', wireframeRoutes);
  app.use('/api/keyword-strategy', keywordStrategyRoutes);
  app.use('/api/publications', publicationRoutes);
  app.use('/api/ai-prompts', aiPromptsRoutes);
  app.use('/api/image-prompts', imagePromptsRoutes);
  app.use('/api/backlinks', backlinksRoutes);
  app.use('/api/automation', automationRoutes);
  app.use('/api/client-reports', clientReportsRoutes);
  app.use('/api/drv', drvRoutes);
  app.use('/api/batch-image-collab', batchImageCollabRoutes);
  
  // Image generation routes (DALL-E + Google Drive)
  app.use('/api/image-generation', imageGenerationRoutes);
  
  // Image System routes (Brand Kits, Styles, Formats, Templates, Pages, Slots)
  app.use('/api/image-system', imageSystemRoutes);
  
  // API Keys management
  app.use('/api/api-keys', apiKeysRoutes);
  
  // External integration API (CM Comsee, etc.)
  app.use('/api/integration', integrationRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/marketing-plans', marketingPlanRoutes);
  app.use('/api/rank-tracker', rankTrackerRoutes);
  app.use('/api/wp-audits', wpQualityRoutes);

  // MCP Server (Model Context Protocol) — open to API key auth, no session needed
  app.use('/mcp', mcpRouter);

  // Google OAuth callback - shared between analytics and image generation
  app.get('/api/google/callback', async (req: any, res: any) => {
    try {
      const { code, state, error: oauthError } = req.query;
      
      if (oauthError) {
        console.error('[Google OAuth] Error from Google:', oauthError);
        return res.redirect('/analytics-intelligence?google_auth_error=' + encodeURIComponent(String(oauthError)));
      }

      if (!code) {
        console.error('[Google OAuth] No authorization code received');
        return res.redirect('/analytics-intelligence?google_auth_error=no_code');
      }

      // Decode state to get type and userId
      let stateType = 'analytics';
      let userId = req.session?.userId || 'admin-user';
      
      if (state) {
        try {
          const stateData = JSON.parse(Buffer.from(String(state), 'base64').toString());
          stateType = stateData.type || 'analytics';
          if (stateData.userId) {
            userId = stateData.userId;
          }
        } catch {
          // Legacy state format (plain string like 'analytics' or 'drive_xxx')
          stateType = String(state).startsWith('drive') ? 'drive' : 'analytics';
        }
      }

      const redirectUri = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/google/callback';
      const oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        redirectUri
      );

      // Exchange code for tokens
      const { tokens } = await oauth2Client.getToken(String(code));
      console.log('[Google OAuth] Tokens received successfully for user', userId);

      // Encrypt and store tokens
      const encryptedAccessToken = encryptToken(tokens.access_token || null);
      const encryptedRefreshToken = encryptToken(tokens.refresh_token || null);
      const tokenExpiry = tokens.expiry_date ? new Date(tokens.expiry_date) : null;

      await db
        .update(schema.users)
        .set({
          googleAccessToken: encryptedAccessToken,
          googleRefreshToken: encryptedRefreshToken,
          googleTokenExpiry: tokenExpiry,
        })
        .where(eq(schema.users.id, userId));

      console.log(`[Google OAuth] Tokens stored for user ${userId}`);

      // Redirect based on type
      if (stateType === 'drive') {
        return res.redirect('/batch-image-generator?google_auth=success');
      }
      return res.redirect('/analytics-intelligence?google_auth=success');
    } catch (error: any) {
      console.error('[Google OAuth] Callback error:', error);
      return res.redirect('/analytics-intelligence?google_auth_error=' + encodeURIComponent(error.message || 'unknown'));
    }
  });
  
  // Object Storage routes for file uploads (cloud storage in production)
  registerObjectStorageRoutes(app);
  
  // SEO KPI Snapshots
  app.get('/api/seo-kpi-snapshots', async (req, res) => {
    try {
      const { clientId } = req.query;
      const parsedClientId = safeParseInt(clientId);
      let snapshots;
      if (parsedClientId !== null) {
        snapshots = await db
          .select()
          .from(schema.seoKpiSnapshots)
          .where(eq(schema.seoKpiSnapshots.clientId, parsedClientId))
          .orderBy(schema.seoKpiSnapshots.date);
      } else {
        snapshots = await db
          .select()
          .from(schema.seoKpiSnapshots)
          .orderBy(schema.seoKpiSnapshots.date);
      }
      res.json(snapshots);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
  
  // Job Queue status endpoint
  app.get('/api/job-queue/status', (req, res) => {
    res.json(jobQueue.getStatus());
  });

  // Documentation routes
  app.get('/MAKE_EMAIL_INTEGRATION.md', (req, res) => {
    res.setHeader('Content-Type', 'text/markdown');
    res.sendFile(path.resolve(process.cwd(), 'MAKE_EMAIL_INTEGRATION.md'));
  });

  app.get('/GOOGLE_WORKSPACE_EMAIL_INTEGRATION.md', (req, res) => {
    res.setHeader('Content-Type', 'text/markdown');
    res.sendFile(path.resolve(process.cwd(), 'GOOGLE_WORKSPACE_EMAIL_INTEGRATION.md'));
  });

  app.get('/google-apps-script.js', (req, res) => {
    res.setHeader('Content-Type', 'text/javascript');
    res.sendFile(path.resolve(process.cwd(), 'google-apps-script.js'));
  });

  // Auth routes - support both demo mode and production (Replit Auth)
  const getUserFromRequest = async (req: any) => {
    if (isDemoMode) {
      // Demo mode: use session userId
      return await storage.getUser(req.session.userId);
    } else {
      // Production mode: use Replit Auth claims
      const userId = req.user?.claims?.sub;
      if (!userId) return null;
      return await storage.getUser(userId);
    }
  };

  app.get('/api/auth/user', isDemoMode ? simulateDemoSession : isAuthenticated, async (req: any, res) => {
    try {
      const user = await getUserFromRequest(req);
      if (!user) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Alias for /api/auth/user to support frontend compatibility
  app.get('/api/auth/me', isDemoMode ? simulateDemoSession : isAuthenticated, async (req: any, res) => {
    try {
      const user = await getUserFromRequest(req);
      if (!user) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Admin routes - Protected by requireAdmin middleware
  app.get('/api/admin/stats', requireAdmin, async (req: any, res) => {
    try {
      const stats = await storage.getAdminStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching admin stats:", error);
      res.status(500).json({ message: "Failed to fetch admin statistics" });
    }
  });

  // Space routes
  app.get('/api/spaces', simulateDemoSession, async (req: any, res) => {
    try {
      const userId = req.session?.userId || "demo-user";
      const isAdmin = req.session?.userRole === 'admin';
      const spaces = await storage.getSpaces(userId, isAdmin);
      res.json(spaces);
    } catch (error) {
      console.error("Error fetching spaces:", error);
      res.status(500).json({ message: "Failed to fetch spaces" });
    }
  });

  app.get('/api/spaces/:id', async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const space = await storage.getSpace(id);
      if (!space) {
        return res.status(404).json({ message: "Space not found" });
      }
      res.json(space);
    } catch (error) {
      console.error("Error fetching space:", error);
      res.status(500).json({ message: "Failed to fetch space" });
    }
  });

  app.post('/api/spaces', simulateDemoSession, async (req: any, res) => {
    try {
      const userId = req.session?.userId || "demo-user";
      const spaceData = insertSpaceSchema.parse({
        ...req.body,
        ownerId: req.session?.userRole === 'admin' ? req.body.ownerId || userId : userId,
      });
      
      const space = await storage.createSpace(spaceData);
      res.json(space);
    } catch (error) {
      console.error("Error creating space:", error);
      res.status(500).json({ message: "Failed to create space" });
    }
  });

  app.put('/api/spaces/:id', simulateDemoSession, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const spaceData = insertSpaceSchema.partial().parse(req.body);
      
      const space = await storage.updateSpace(id, spaceData);
      res.json(space);
    } catch (error) {
      console.error("Error updating space:", error);
      res.status(500).json({ message: "Failed to update space" });
    }
  });

  app.delete('/api/spaces/:id', isDemoAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteSpace(id);
      res.json({ message: "Space deleted successfully" });
    } catch (error) {
      console.error("Error deleting space:", error);
      res.status(500).json({ message: "Failed to delete space" });
    }
  });

  // Project routes
  app.get('/api/projects', simulateDemoSession, async (req: any, res) => {
    try {
      const userId = req.session?.userId || "demo-user";
      const isAdmin = req.session?.userRole === 'admin';
      const projects = await storage.getProjects(userId, isAdmin);
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  app.get('/api/projects/:id', simulateDemoSession, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const project = await storage.getProject(id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      res.json(project);
    } catch (error) {
      console.error("Error fetching project:", error);
      res.status(500).json({ message: "Failed to fetch project" });
    }
  });

  app.post('/api/projects', simulateDemoSession, async (req: any, res) => {
    try {
      const userId = req.session?.userId || "demo-user";
      const projectData = insertProjectSchema.parse({
        ...req.body,
        ownerId: req.session?.userRole === 'admin' ? req.body.ownerId || userId : userId,
      });
      const project = await storage.createProject(projectData);
      
      // Create activity
      await storage.createActivity({
        action: "created",
        description: `Created project "${project.name}"`,
        userId,
        projectId: project.id,
      });
      
      res.json(project);
    } catch (error) {
      console.error("Error creating project:", error);
      res.status(500).json({ message: "Failed to create project" });
    }
  });

  app.put('/api/projects/:id', simulateDemoSession, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.session?.userId || "demo-user";
      const projectData = insertProjectSchema.partial().parse(req.body);
      
      // Get current project to check if client changed
      const currentProject = await storage.getProject(id);
      if (!currentProject) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      // Update the project
      const project = await storage.updateProject(id, projectData);
      
      // Only propagate client changes if clientId was explicitly provided in the request
      if ('clientId' in req.body) {
        const oldClientId = currentProject.clientId;
        const newClientId = projectData.clientId;
        
        // If client changed, update all tasks in this project
        if (oldClientId !== newClientId) {
          await storage.updateProjectTasksClient(id, newClientId ?? null);
          
          // Create activity for client change
          let activityDescription = '';
          if (newClientId && !oldClientId) {
            const client = await storage.getClient(newClientId);
            activityDescription = `Assigned client "${client?.name}" to project "${project.name}"`;
          } else if (!newClientId && oldClientId) {
            activityDescription = `Removed client from project "${project.name}"`;
          } else if (newClientId && oldClientId) {
            const newClient = await storage.getClient(newClientId);
            const oldClient = await storage.getClient(oldClientId);
            activityDescription = `Changed project "${project.name}" client from "${oldClient?.name}" to "${newClient?.name}"`;
          }
          
          if (activityDescription) {
            await storage.createActivity({
              action: "updated",
              description: activityDescription,
              userId,
              projectId: project.id,
            });
          }
        }
      }
      
      res.json(project);
    } catch (error) {
      console.error("Error updating project:", error);
      res.status(500).json({ message: "Failed to update project" });
    }
  });

  app.delete('/api/projects/:id', isDemoAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteProject(id);
      res.json({ message: "Project deleted successfully" });
    } catch (error) {
      console.error("Error deleting project:", error);
      res.status(500).json({ message: "Failed to delete project" });
    }
  });

  // Project Template routes
  app.get('/api/project-templates', simulateDemoSession, async (req: any, res) => {
    try {
      const userId = req.session?.userId || "demo-user";
      const isAdmin = req.session?.userRole === 'admin';
      console.log("Getting project templates for", userId, "isAdmin:", isAdmin);
      const templates = await storage.getProjectTemplates(userId, isAdmin);
      console.log("Templates found:", templates?.length || 0);
      res.json(templates);
    } catch (error) {
      console.error("Error fetching project templates:", error);
      console.error("Error stack:", (error as Error).stack);
      res.status(500).json({ message: "Failed to fetch project templates" });
    }
  });

  app.get('/api/project-templates/:id', async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const template = await storage.getProjectTemplateWithTasks(id);
      if (!template) {
        return res.status(404).json({ message: "Project template not found" });
      }
      res.json(template);
    } catch (error) {
      console.error("Error fetching project template:", error);
      res.status(500).json({ message: "Failed to fetch project template" });
    }
  });

  app.post('/api/project-templates', async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub || "demo-user";
      const templateData = insertProjectTemplateSchema.parse({
        ...req.body,
        ownerId: userId,
      });
      
      const template = await storage.createProjectTemplate(templateData);
      res.json(template);
    } catch (error) {
      console.error("Error creating project template:", error);
      res.status(500).json({ message: "Failed to create project template" });
    }
  });

  app.put('/api/project-templates/:id', async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const templateData = insertProjectTemplateSchema.partial().parse(req.body);
      
      const template = await storage.updateProjectTemplate(id, templateData);
      res.json(template);
    } catch (error) {
      console.error("Error updating project template:", error);
      res.status(500).json({ message: "Failed to update project template" });
    }
  });

  app.delete('/api/project-templates/:id', async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteProjectTemplate(id);
      res.json({ message: "Project template deleted successfully" });
    } catch (error) {
      console.error("Error deleting project template:", error);
      res.status(500).json({ message: "Failed to delete project template" });
    }
  });

  // Deploy project from template
  app.post('/api/project-templates/:id/deploy', async (req: any, res) => {
    try {
      const templateId = parseInt(req.params.id);
      const { name, spaceId, clientId, startDate } = req.body;
      
      if (!name || !spaceId || !startDate) {
        return res.status(400).json({ message: "Name, spaceId and startDate are required" });
      }
      
      const project = await storage.createProjectFromTemplate(templateId, {
        name,
        spaceId: parseInt(spaceId),
        clientId: clientId ? parseInt(clientId) : undefined,
        startDate,
      });
      
      res.json(project);
    } catch (error) {
      console.error("Error deploying project from template:", error);
      res.status(500).json({ message: "Failed to deploy project from template" });
    }
  });

  // Template Task routes
  app.get('/api/project-templates/:templateId/tasks', async (req: any, res) => {
    try {
      const templateId = parseInt(req.params.templateId);
      // Return flat list - frontend will build the tree structure
      const tasks = await storage.getTemplateTasks(templateId);
      res.json(tasks);
    } catch (error) {
      console.error("Error fetching template tasks:", error);
      res.status(500).json({ message: "Failed to fetch template tasks" });
    }
  });

  app.post('/api/project-templates/:templateId/tasks', async (req: any, res) => {
    try {
      const templateId = parseInt(req.params.templateId);
      const taskData = insertTemplateTaskSchema.parse({
        ...req.body,
        templateId,
      });
      
      const task = await storage.createTemplateTask(taskData);
      res.json(task);
    } catch (error) {
      console.error("Error creating template task:", error);
      res.status(500).json({ message: "Failed to create template task" });
    }
  });

  app.put('/api/template-tasks/:id', async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const taskData = insertTemplateTaskSchema.partial().parse(req.body);
      
      const task = await storage.updateTemplateTask(id, taskData);
      res.json(task);
    } catch (error) {
      console.error("Error updating template task:", error);
      res.status(500).json({ message: "Failed to update template task" });
    }
  });

  app.delete('/api/template-tasks/:id', async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteTemplateTask(id);
      res.json({ message: "Template task deleted successfully" });
    } catch (error) {
      console.error("Error deleting template task:", error);
      res.status(500).json({ message: "Failed to delete template task" });
    }
  });

  // Import template tasks from CSV
  app.post('/api/template-tasks/import-csv', async (req: any, res) => {
    try {
      const { csvData, templateId, columnMapping } = req.body;
      
      if (!csvData || !templateId) {
        return res.status(400).json({ message: "CSV data and template ID are required" });
      }

      // Parse CSV using Papaparse for proper handling of quotes, commas, etc.
      const Papa = require('papaparse');
      const parseResult = Papa.parse(csvData, {
        header: false,
        skipEmptyLines: true,
        delimiter: ',',
        quoteChar: '"',
        escapeChar: '"',
      });

      if (!parseResult.data || parseResult.data.length === 0) {
        return res.status(400).json({ message: "CSV file is empty or invalid" });
      }

      const allRows = parseResult.data as string[][];
      const headers = allRows[0].map((h: string) => h.trim());
      const dataRows = allRows.slice(1);

      const createdTasks = [];
      const errors = [];
      const tasksByRowIndex = new Map(); // Map row index to created task
      const processedRows = new Set(); // Track which rows have been processed

      // Get template to verify it exists
      const template = await storage.getProjectTemplate(templateId);
      if (!template) {
        return res.status(404).json({ message: "Template not found" });
      }

      // Helper function to get value from row using column mapping
      const getMappedValue = (row: any, fieldName: string): string => {
        if (!columnMapping) {
          // Fallback to old behavior if no mapping provided
          const possibleNames = {
            title: ['titre', 'title'],
            description: ['description'],
            status: ['statut', 'status'],
            priority: ['priorité', 'priority', 'priorite'],
            estimatedHours: ['heures', 'hours', 'estimated hours', 'heures estimées', 'durée (heures)', 'duree (heures)'],
            parent: ['parent', 'parent_task']
          };
          const names = possibleNames[fieldName as keyof typeof possibleNames] || [fieldName];
          for (const name of names) {
            const lowerName = name.toLowerCase();
            if (row[lowerName]) return row[lowerName];
          }
          return '';
        }

        // Use column mapping to find the CSV column that maps to this field
        for (const [csvColumn, appField] of Object.entries(columnMapping)) {
          if (appField === fieldName && row[csvColumn]) {
            return row[csvColumn];
          }
        }
        return '';
      };

      // Parse all rows first to prepare task data and build title-to-row mapping
      const taskRows = [];
      const titleToRowIndices = new Map<string, number[]>(); // Map title to row indices (for parent lookup)
      
      for (let i = 0; i < dataRows.length; i++) {
        const values = dataRows[i];
        const row: any = {};
        headers.forEach((header: string, index: number) => {
          row[header] = (values[index] || '').toString().trim();
        });
        
        const lineNumber = i + 2; // +2 because: +1 for header row, +1 for 1-based indexing
        const taskTitle = getMappedValue(row, 'title') || `Tâche ${lineNumber}`;
        if (!titleToRowIndices.has(taskTitle)) {
          titleToRowIndices.set(taskTitle, []);
        }
        titleToRowIndices.get(taskTitle)!.push(lineNumber);
        
        taskRows.push({ lineNumber, row });
      }

      // Create tasks in multiple passes to handle parent-child relationships
      // Pass 1: Create tasks without parents (root tasks)
      for (let i = 0; i < taskRows.length; i++) {
        const { lineNumber, row } = taskRows[i];
        const parentTitle = getMappedValue(row, 'parent');
        
        if (!parentTitle) {
          try {
            const taskTitle = getMappedValue(row, 'title') || `Tâche ${lineNumber}`;
            
            // Build template task data
            const taskData: any = {
              title: taskTitle,
              description: getMappedValue(row, 'description') || '',
              status: getMappedValue(row, 'status') || 'todo',
              priority: getMappedValue(row, 'priority') || 'medium',
              templateId: templateId,
              position: lineNumber - 1,
            };

            // Add estimated hours if provided
            const hoursValue = getMappedValue(row, 'estimatedHours');
            if (hoursValue) {
              const hours = parseFloat(hoursValue);
              if (!isNaN(hours)) {
                taskData.estimatedHours = hours;
              }
            }

            const task = await storage.createTemplateTask(taskData);
            createdTasks.push(task);
            tasksByRowIndex.set(lineNumber, task);
            processedRows.add(i);
          } catch (error: any) {
            errors.push({
              line: lineNumber + 1,
              error: error.message || "Unknown error"
            });
          }
        }
      }

      // Pass 2+: Create child tasks (repeat until no more tasks can be created)
      let maxPasses = 10; // Prevent infinite loops
      let passNumber = 0;
      let tasksCreatedInPass = 0;
      
      do {
        tasksCreatedInPass = 0;
        passNumber++;
        
        for (let i = 0; i < taskRows.length; i++) {
          const { lineNumber, row } = taskRows[i];
          
          // Skip if already processed
          if (processedRows.has(i)) {
            continue;
          }
          
          const taskTitle = getMappedValue(row, 'title') || `Tâche ${lineNumber}`;
          const parentTitle = getMappedValue(row, 'parent');
          
          // Skip if has no parent (should have been created in pass 1)
          if (!parentTitle) {
            continue;
          }
          
          // Find parent task by title among tasks that appear BEFORE this line
          // Check the most recent occurrence of parent title (closest ancestor)
          let parentTask = null;
          const parentRowIndices = titleToRowIndices.get(parentTitle) || [];
          
          // Search backwards from current line to find the closest parent
          for (let j = parentRowIndices.length - 1; j >= 0; j--) {
            const parentLineNum = parentRowIndices[j];
            if (parentLineNum < lineNumber && tasksByRowIndex.has(parentLineNum)) {
              parentTask = tasksByRowIndex.get(parentLineNum);
              break;
            }
          }
          
          if (!parentTask) {
            continue; // Parent not created yet, will try in next pass
          }
          
          try {
            // Build template task data
            const taskData: any = {
              title: taskTitle,
              description: getMappedValue(row, 'description') || '',
              status: getMappedValue(row, 'status') || 'todo',
              priority: getMappedValue(row, 'priority') || 'medium',
              templateId: templateId,
              parentId: parentTask.id, // Link to parent
              position: lineNumber - 1,
            };

            // Add estimated hours if provided
            const hoursValue = getMappedValue(row, 'estimatedHours');
            if (hoursValue) {
              const hours = parseFloat(hoursValue);
              if (!isNaN(hours)) {
                taskData.estimatedHours = hours;
              }
            }

            const task = await storage.createTemplateTask(taskData);
            createdTasks.push(task);
            tasksByRowIndex.set(lineNumber, task);
            processedRows.add(i);
            tasksCreatedInPass++;
          } catch (error: any) {
            errors.push({
              line: lineNumber + 1,
              error: error.message || "Unknown error"
            });
          }
        }
      } while (tasksCreatedInPass > 0 && passNumber < maxPasses);

      // Check for orphaned tasks (tasks with parents that were never created)
      for (let i = 0; i < taskRows.length; i++) {
        const { lineNumber, row } = taskRows[i];
        const parentTitle = getMappedValue(row, 'parent');
        
        if (parentTitle && !processedRows.has(i)) {
          errors.push({ 
            line: lineNumber + 1, 
            error: `Parent task "${parentTitle}" not found` 
          });
        }
      }

      res.json({
        tasksCreated: createdTasks.length,
        errors: errors.length > 0 ? errors : undefined
      });
    } catch (error) {
      console.error("Error importing CSV:", error);
      res.status(500).json({ message: "Failed to import CSV" });
    }
  });

  // Client routes
  app.get('/api/clients', async (req: any, res) => {
    try {
      const userId = "demo-user"; // Fixed demo user ID
      const clients = await storage.getClients(userId);
      // Sort clients alphabetically by name
      const sortedClients = clients.sort((a, b) => 
        (a.name || '').localeCompare(b.name || '', 'fr', { sensitivity: 'base' })
      );
      res.json(sortedClients);
    } catch (error) {
      console.error("Error fetching clients:", error);
      res.status(500).json({ message: "Failed to fetch clients" });
    }
  });

  app.post('/api/clients', simulateDemoSession, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub || "demo-user";
      
      // Convertir les emails vides en undefined pour éviter les violations de contrainte d'unicité
      const clientData = { 
        ...req.body, 
        ownerId: userId,
        email: req.body.email && req.body.email.trim() !== '' ? req.body.email : undefined
      };
      
      const client = await storage.createClient(clientData);
      res.json(client);
    } catch (error: any) {
      console.error("Error creating client:", error);
      
      // Gestion spécifique des erreurs de contrainte d'unicité
      if (error.code === '23505') {
        if (error.constraint === 'clients_email_unique') {
          return res.status(400).json({ 
            message: "Cet email est déjà utilisé par un autre client",
            field: "email"
          });
        }
      }
      
      res.status(500).json({ message: "Erreur lors de la création du client" });
    }
  });

  // Import clients and products from CSV
  app.post('/api/clients/import-csv', upload.single('file'), simulateDemoSession, async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "Aucun fichier fourni" });
      }

      const userId = req.user?.claims?.sub || "demo-user";
      const fileContent = fs.readFileSync(req.file.path, 'utf-8');
      
      // Parse CSV with papaparse (delimiter is semicolon based on the file)
      const parseResult = Papa.parse(fileContent, {
        header: true,
        delimiter: ";",
        skipEmptyLines: true,
        transformHeader: (header: string) => header.trim()
      });

      if (parseResult.errors.length > 0) {
        console.error("CSV parsing errors:", parseResult.errors);
        return res.status(400).json({ 
          message: "Erreur lors de l'analyse du fichier CSV",
          errors: parseResult.errors 
        });
      }

      const rows = parseResult.data as any[];
      const results = {
        clientsCreated: 0,
        clientsUpdated: 0,
        productsCreated: 0,
        assignmentsCreated: 0,
        errors: [] as string[]
      };

      // Product columns mapping (column name -> product name)
      const productColumns: { [key: string]: string } = {
        "Site (drop down)": "Site",
        "Abonnement (drop down)": "Abonnement",
        "Community (short text)": "Community",
        "Social Ads": "Social Ads",
        "Google Ads": "Google Ads",
        "Pack Wedoor (short text)": "Pack Wedoor",
        "Pack Réputation (short text)": "Pack Réputation",
        "SEO (short text)": "SEO",
        "Pack Print (short text)": "Pack Print"
      };

      // Cache for products and clients to avoid duplicate lookups
      const productCache = new Map<string, number>();
      const clientCache = new Map<string, any>();
      
      // Preload all existing products and clients
      const existingProducts = await storage.getProducts(userId);
      for (const product of existingProducts) {
        productCache.set(product.name, product.id);
      }
      
      const existingClients = await storage.getClients(userId);
      for (const client of existingClients) {
        clientCache.set(client.name, client);
      }

      // Process each row
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const clientName = row["Task Name"]?.trim();
        
        // Skip rows without client name
        if (!clientName) {
          continue;
        }

        try {
          // Check if client already exists in cache
          let client = clientCache.get(clientName);
          
          if (!client) {
            // Create new client
            client = await storage.createClient({
              name: clientName,
              ownerId: userId,
              status: "active"
            });
            clientCache.set(clientName, client);
            results.clientsCreated++;
          } else {
            results.clientsUpdated++;
          }

          // Process product assignments
          for (const [columnName, productName] of Object.entries(productColumns)) {
            const cellValue = row[columnName]?.trim();
            
            // Skip empty cells
            if (!cellValue) {
              continue;
            }

            // Get or create product
            let productId = productCache.get(productName);
            
            if (!productId) {
              // Create product if it doesn't exist
              const newProduct = await storage.createProduct({
                name: productName,
                description: `Importé depuis CSV`,
                status: "active",
                ownerId: userId
              });
              productId = newProduct.id;
              productCache.set(productName, productId);
              results.productsCreated++;
            }

            // Check if product is already assigned to client
            const clientProducts = await storage.getClientProducts(client.id);
            const alreadyAssigned = clientProducts.some(cp => cp.id === productId);
            
            if (!alreadyAssigned) {
              // Assign product to client with the cell value as notes
              await storage.assignProductToClient(client.id, productId, cellValue);
              results.assignmentsCreated++;
            }
          }
        } catch (error: any) {
          console.error(`Error processing row ${i + 1} (${clientName}):`, error);
          results.errors.push(`Ligne ${i + 1} (${clientName}): ${error.message}`);
        }
      }

      // Clean up uploaded file
      fs.unlinkSync(req.file.path);

      res.json({
        success: true,
        ...results
      });
    } catch (error) {
      console.error("Error importing CSV:", error);
      
      // Clean up file on error
      if (req.file?.path) {
        try {
          fs.unlinkSync(req.file.path);
        } catch (cleanupError) {
          console.error("Error cleaning up file:", cleanupError);
        }
      }
      
      res.status(500).json({ message: "Erreur lors de l'import du CSV" });
    }
  });

  // Task routes
  app.get('/api/tasks', simulateDemoSession, async (req: any, res) => {
    try {
      const userId = req.session.userId;
      const projectId = safeParseInt(req.query.projectId);
      
      if (projectId) {
        const tasks = await storage.getTasks(projectId);
        res.json(tasks);
      } else {
        // Retourner toutes les tâches assignées à l'utilisateur
        const tasks = await storage.getTasksByAssignee(userId);
        res.json(tasks);
      }
    } catch (error) {
      console.error("Error fetching tasks:", error);
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  app.get('/api/projects/:projectId/tasks', async (req: any, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const tasks = await storage.getTasks(projectId);
      res.json(tasks);
    } catch (error) {
      console.error("Error fetching tasks:", error);
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  app.get('/api/tasks/:id', simulateDemoSession, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const task = await storage.getTask(id);
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }
      res.json(task);
    } catch (error) {
      console.error("Error fetching task:", error);
      res.status(500).json({ message: "Failed to fetch task" });
    }
  });

  app.post('/api/tasks', simulateDemoSession, async (req: any, res) => {
    try {
      const userId = req.session?.userId || "demo-user";
      const taskData = insertTaskSchema.parse(req.body);
      
      // If task doesn't have a clientId but has a projectId, inherit the project's client
      if (!taskData.clientId && taskData.projectId) {
        const project = await storage.getProject(taskData.projectId);
        if (project?.clientId) {
          taskData.clientId = project.clientId;
        }
      }
      
      // Auto-populate planningPeriod from startDate
      if (taskData.startDate && !taskData.planningPeriod) {
        const date = new Date(taskData.startDate);
        taskData.planningPeriod = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      }
      
      const task = await storage.createTask(taskData);
      
      // Create activity
      await storage.createActivity({
        action: "created",
        description: `Created task "${task.title}"`,
        userId,
        taskId: task.id,
        projectId: task.projectId,
      });

      // Get task with full details for webhook
      const taskWithDetails = await storage.getTask(task.id);
      if (taskWithDetails) {
        // Send webhook notification
        await webhookService.taskCreated(taskWithDetails);
      }
      
      // Sync task to Make.com webhook (async)
      void sendTaskToMakeWebhook(task.id);
      
      res.json(task);
    } catch (error) {
      console.error("Error creating task:", error);
      res.status(500).json({ message: "Failed to create task" });
    }
  });

  // Import tasks from CSV
  app.post('/api/tasks/import-csv', simulateDemoSession, async (req: any, res) => {
    try {
      const userId = req.session?.userId || "demo-user";
      const { csvData, projectId, columnMapping } = req.body;

      if (!csvData || !projectId) {
        return res.status(400).json({ message: "CSV data and project ID are required" });
      }

      // Parse CSV using Papaparse for proper handling of quotes, commas, etc.
      // Auto-detect delimiter (supports comma, semicolon, tab)
      const parseResult = Papa.parse(csvData, {
        header: false,
        skipEmptyLines: true,
        quoteChar: '"',
        escapeChar: '"',
      });

      if (!parseResult.data || parseResult.data.length < 2) {
        return res.status(400).json({ message: "CSV file is empty or has no data rows" });
      }

      const allRows = parseResult.data as string[][];
      const headers = allRows[0].map((h: string) => h.trim());
      
      const createdTasks = [];
      const errors = [];
      const tasksByRowIndex = new Map(); // Map row index to created task
      const processedRows = new Set(); // Track which rows have been processed

      // Get project lists and users for mapping
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const allLists = await storage.getLists(projectId);
      const allUsers = await storage.getAllUsers();

      // Helper function to get value from row using column mapping
      const getMappedValue = (row: any, fieldName: string): string => {
        if (!columnMapping || Object.keys(columnMapping).length === 0) {
          // Fallback to old behavior if no mapping provided
          const possibleNames: Record<string, string[]> = {
            title: ['titre', 'title'],
            description: ['description'],
            status: ['statut', 'status'],
            priority: ['priorité', 'priority', 'priorite'],
            assigneeEmail: ['assigné', 'assigne', 'assignee', 'assigneeemail'],
            listName: ['liste', 'list', 'listname'],
            duration: ['durée (heures)', 'duree (heures)', 'duration (hours)', 'duration', 'durée', 'duree'],
            deadline: ['deadline', 'date limite', 'date_limite'],
            startDate: ['startdate', 'start_date', 'date début', 'date_debut', 'date de début'],
            parent: ['parent', 'parent_task']
          };
          const names = possibleNames[fieldName] || [fieldName];
          for (const name of names) {
            const normalizedName = name.toLowerCase();
            if (row[normalizedName]) return row[normalizedName];
          }
          return '';
        }

        // Use column mapping to find the CSV column that maps to this field
        for (const [csvColumn, appField] of Object.entries(columnMapping)) {
          if (appField === fieldName && row[csvColumn]) {
            return row[csvColumn];
          }
        }
        return '';
      };

      // Parse all rows first to prepare task data and build title-to-row mapping
      const taskRows = [];
      const titleToRowIndices = new Map<string, number[]>(); // Map title to row indices (for parent lookup)
      
      for (let i = 1; i < allRows.length; i++) {
        const values = allRows[i];
        if (!values || values.every(v => !v || !v.trim())) continue;

        const row: any = {};
        headers.forEach((header: string, index: number) => {
          // Store with original key for columnMapping, and lowercase for fallback
          row[header] = values[index]?.trim() || '';
          row[header.toLowerCase()] = values[index]?.trim() || '';
        });
        
        const taskTitle = getMappedValue(row, 'title') || `Tâche ${i}`;
        if (!titleToRowIndices.has(taskTitle)) {
          titleToRowIndices.set(taskTitle, []);
        }
        titleToRowIndices.get(taskTitle)!.push(i);
        
        taskRows.push({ lineNumber: i, row });
      }

      // Create tasks in multiple passes to handle parent-child relationships
      // Pass 1: Create tasks without parents (root tasks)
      for (let i = 0; i < taskRows.length; i++) {
        const { lineNumber, row } = taskRows[i];
        const parentTitle = getMappedValue(row, 'parent');
        
        if (!parentTitle) {
          try {
            const taskTitle = getMappedValue(row, 'title') || `Tâche ${lineNumber}`;
            
            // Build task data
            const taskData: any = {
              title: taskTitle,
              description: getMappedValue(row, 'description') || '',
              status: getMappedValue(row, 'status') || 'todo',
              priority: getMappedValue(row, 'priority') || 'medium',
              projectId: projectId,
              position: lineNumber - 1,
            };

            // Map assignee by email, username, first name, last name, or full name
            const assigneeIdentifier = getMappedValue(row, 'assigneeEmail');
            if (assigneeIdentifier) {
              const normalizedIdentifier = assigneeIdentifier.toLowerCase().trim();
              const user = allUsers.find((u: any) => {
                const email = (u.email || '').toLowerCase();
                const username = (u.username || '').toLowerCase();
                const firstName = (u.firstName || u.first_name || '').toLowerCase();
                const lastName = (u.lastName || u.last_name || '').toLowerCase();
                const fullName = `${firstName} ${lastName}`.trim();
                const fullNameReversed = `${lastName} ${firstName}`.trim();
                
                return email === normalizedIdentifier || 
                       username === normalizedIdentifier ||
                       firstName === normalizedIdentifier ||
                       lastName === normalizedIdentifier ||
                       fullName === normalizedIdentifier ||
                       fullNameReversed === normalizedIdentifier;
              });
              if (user) {
                taskData.assigneeId = user.id;
                console.log(`[CSV Import] Matched assignee "${assigneeIdentifier}" to user ${user.id} (${user.email})`);
              } else {
                console.log(`[CSV Import] No user found for assignee "${assigneeIdentifier}". Available users:`, allUsers.map((u: any) => ({ email: u.email, username: u.username, firstName: u.firstName || u.first_name, lastName: u.lastName || u.last_name })));
              }
            }

            // Map list by name
            const listName = getMappedValue(row, 'listName');
            if (listName) {
              const list = allLists.find((l: any) => 
                l.name.toLowerCase() === listName.toLowerCase()
              );
              if (list) {
                taskData.listId = list.id;
              }
            }

            // Add duration if provided
            const durationValue = getMappedValue(row, 'duration');
            if (durationValue) {
              const duration = parseFloat(durationValue);
              if (!isNaN(duration)) {
                taskData.duration = duration;
              }
            }

            // Add deadline if provided
            const deadlineValue = getMappedValue(row, 'deadline');
            if (deadlineValue) {
              const deadlineDate = new Date(deadlineValue);
              if (!isNaN(deadlineDate.getTime())) {
                taskData.deadline = deadlineDate;
              }
            }

            // Add startDate if provided
            const startDateValue = getMappedValue(row, 'startDate');
            if (startDateValue) {
              const startDate = new Date(startDateValue);
              if (!isNaN(startDate.getTime())) {
                taskData.startDate = startDate;
              }
            }

            const task = await storage.createTask(taskData);
            createdTasks.push(task);
            tasksByRowIndex.set(lineNumber, task);
            processedRows.add(i);

            // Create activity
            await storage.createActivity({
              action: "created",
              description: `Imported task "${task.title}" from CSV`,
              userId,
              taskId: task.id,
              projectId: task.projectId,
            });

            // Get task with full details for webhook
            const taskWithDetails = await storage.getTask(task.id);
            if (taskWithDetails) {
              // Send webhook notification
              await webhookService.taskCreated(taskWithDetails);
            }
          } catch (error: any) {
            errors.push({ line: lineNumber + 1, error: error.message });
          }
        }
      }

      // Pass 2+: Create child tasks (repeat until no more tasks can be created)
      let maxPasses = 10; // Prevent infinite loops
      let passNumber = 0;
      let tasksCreatedInPass = 0;
      
      do {
        tasksCreatedInPass = 0;
        passNumber++;
        
        for (let i = 0; i < taskRows.length; i++) {
          const { lineNumber, row } = taskRows[i];
          
          // Skip if already processed
          if (processedRows.has(i)) {
            continue;
          }
          
          const taskTitle = getMappedValue(row, 'title') || `Tâche ${lineNumber}`;
          const parentTitle = getMappedValue(row, 'parent');
          
          // Skip if has no parent (should have been created in pass 1)
          if (!parentTitle) {
            continue;
          }
          
          // Find parent task by title among tasks that appear BEFORE this line
          // Check the most recent occurrence of parent title (closest ancestor)
          let parentTask = null;
          const parentRowIndices = titleToRowIndices.get(parentTitle) || [];
          
          // Search backwards from current line to find the closest parent
          for (let j = parentRowIndices.length - 1; j >= 0; j--) {
            const parentLineNum = parentRowIndices[j];
            if (parentLineNum < lineNumber && tasksByRowIndex.has(parentLineNum)) {
              parentTask = tasksByRowIndex.get(parentLineNum);
              break;
            }
          }
          
          if (!parentTask) {
            continue; // Parent not created yet, will try in next pass
          }
          
          try {
            // Build task data
            const taskData: any = {
              title: taskTitle,
              description: getMappedValue(row, 'description') || '',
              status: getMappedValue(row, 'status') || 'todo',
              priority: getMappedValue(row, 'priority') || 'medium',
              projectId: projectId,
              parentTaskId: parentTask.id, // Link to parent
              position: lineNumber - 1,
            };

            // Map assignee by email, username, first name, last name, or full name
            const assigneeIdentifier = getMappedValue(row, 'assigneeEmail');
            if (assigneeIdentifier) {
              const normalizedIdentifier = assigneeIdentifier.toLowerCase().trim();
              const user = allUsers.find((u: any) => {
                const email = (u.email || '').toLowerCase();
                const username = (u.username || '').toLowerCase();
                const firstName = (u.firstName || u.first_name || '').toLowerCase();
                const lastName = (u.lastName || u.last_name || '').toLowerCase();
                const fullName = `${firstName} ${lastName}`.trim();
                const fullNameReversed = `${lastName} ${firstName}`.trim();
                
                return email === normalizedIdentifier || 
                       username === normalizedIdentifier ||
                       firstName === normalizedIdentifier ||
                       lastName === normalizedIdentifier ||
                       fullName === normalizedIdentifier ||
                       fullNameReversed === normalizedIdentifier;
              });
              if (user) {
                taskData.assigneeId = user.id;
                console.log(`[CSV Import] Matched assignee "${assigneeIdentifier}" to user ${user.id} (${user.email})`);
              } else {
                console.log(`[CSV Import] No user found for assignee "${assigneeIdentifier}". Available users:`, allUsers.map((u: any) => ({ email: u.email, username: u.username, firstName: u.firstName || u.first_name, lastName: u.lastName || u.last_name })));
              }
            }

            // Map list by name
            const listName = getMappedValue(row, 'listName');
            if (listName) {
              const list = allLists.find((l: any) => 
                l.name.toLowerCase() === listName.toLowerCase()
              );
              if (list) {
                taskData.listId = list.id;
              }
            }

            // Add duration if provided
            const durationValue = getMappedValue(row, 'duration');
            if (durationValue) {
              const duration = parseFloat(durationValue);
              if (!isNaN(duration)) {
                taskData.duration = duration;
              }
            }

            // Add deadline if provided
            const deadlineValue = getMappedValue(row, 'deadline');
            if (deadlineValue) {
              const deadlineDate = new Date(deadlineValue);
              if (!isNaN(deadlineDate.getTime())) {
                taskData.deadline = deadlineDate;
              }
            }

            // Add startDate if provided
            const startDateValue = getMappedValue(row, 'startDate');
            if (startDateValue) {
              const startDate = new Date(startDateValue);
              if (!isNaN(startDate.getTime())) {
                taskData.startDate = startDate;
              }
            }

            const task = await storage.createTask(taskData);
            createdTasks.push(task);
            tasksByRowIndex.set(lineNumber, task);
            processedRows.add(i);
            tasksCreatedInPass++;

            // Create activity
            await storage.createActivity({
              action: "created",
              description: `Imported subtask "${task.title}" from CSV`,
              userId,
              taskId: task.id,
              projectId: task.projectId,
            });

            // Get task with full details for webhook
            const taskWithDetails = await storage.getTask(task.id);
            if (taskWithDetails) {
              // Send webhook notification
              await webhookService.taskCreated(taskWithDetails);
            }
          } catch (error: any) {
            errors.push({ line: lineNumber + 1, error: error.message });
          }
        }
      } while (tasksCreatedInPass > 0 && passNumber < maxPasses);

      // Check for orphaned tasks (tasks with parents that were never created)
      for (let i = 0; i < taskRows.length; i++) {
        const { lineNumber, row } = taskRows[i];
        const parentTitle = row.parent || row.parent_task || '';
        
        if (parentTitle && !processedRows.has(i)) {
          errors.push({ 
            line: lineNumber + 1, 
            error: `Parent task "${parentTitle}" not found` 
          });
        }
      }

      res.json({
        success: true,
        tasksCreated: createdTasks.length,
        tasks: createdTasks,
        errors: errors.length > 0 ? errors : undefined,
      });
    } catch (error) {
      console.error("Error importing CSV:", error);
      res.status(500).json({ message: "Failed to import CSV" });
    }
  });

  app.put('/api/tasks/:id', simulateDemoSession, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.session?.userId || "demo-user";
      const taskData = insertTaskSchema.partial().parse(req.body);
      
      // Auto-populate planningPeriod from startDate when startDate is updated
      if (taskData.startDate && !taskData.planningPeriod) {
        const date = new Date(taskData.startDate);
        taskData.planningPeriod = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      }
      
      // Get old task to detect status change
      const oldTask = await storage.getTask(id);
      const oldStatus = oldTask?.status || 'todo';
      
      const task = await storage.updateTask(id, taskData);
      
      // Create activity
      await storage.createActivity({
        action: "updated",
        description: `Updated task "${task.title}"`,
        userId,
        taskId: task.id,
        projectId: task.projectId,
      });

      // Get task with full details for webhook
      const taskWithDetails = await storage.getTask(id);
      if (taskWithDetails) {
        // Send webhook notification
        await webhookService.taskUpdated(taskWithDetails, taskData);
      }
      
      // Check if status changed OR assignee changed and send email notification if applicable
      let emailNotification: { sent: boolean; type?: string; error?: string } | null = null;
      
      const oldAssigneeId = oldTask?.assigneeId || null;
      const newAssigneeId = taskData.assigneeId !== undefined ? taskData.assigneeId : oldAssigneeId;
      const statusChanged = taskData.status && taskData.status !== oldStatus;
      const assigneeChanged = newAssigneeId !== oldAssigneeId;
      const currentStatus = taskData.status || oldStatus;
      
      console.log(`[Routes] Task ${id} check: oldStatus="${oldStatus}", newStatus="${currentStatus}", statusChanged=${statusChanged}, oldAssignee="${oldAssigneeId}", newAssignee="${newAssigneeId}", assigneeChanged=${assigneeChanged}`);
      
      // Send notification if status changed OR if assignee was just assigned (from null to someone)
      if (statusChanged || (assigneeChanged && !oldAssigneeId && newAssigneeId)) {
        const reason = statusChanged 
          ? `Status changed from "${oldStatus}" to "${currentStatus}"` 
          : `Assignee changed from null to "${newAssigneeId}" (first assignment)`;
        console.log(`[Routes] ${reason} - calling TaskNotificationService...`);
        try {
          const { TaskNotificationService } = await import('./services/taskNotificationService');
          emailNotification = await TaskNotificationService.sendNotificationForStatusChange(
            id,
            statusChanged ? oldStatus : currentStatus, // If only assignee changed, use current status as "old" to trigger based on current
            currentStatus
          );
          if (emailNotification.sent) {
            console.log(`[TaskNotification] Email sent for task ${id}: ${emailNotification.type}`);
          } else {
            console.log(`[TaskNotification] Email not sent for task ${id}: ${emailNotification.error}`);
          }
        } catch (notifError: any) {
          console.error('[TaskNotification] Error sending notification:', notifError);
          emailNotification = { sent: false, error: notifError.message };
        }
      }
      
      // Sync task to assignee's Google Calendar if relevant fields changed (async, don't block response)
      const dateOrAssigneeChanged = 
        taskData.startDate !== undefined || 
        taskData.dueDate !== undefined || 
        taskData.assigneeId !== undefined ||
        taskData.title !== undefined ||
        taskData.duration !== undefined;
      
      // Sync task to Make.com webhook (async) - always send on update
      void sendTaskToMakeWebhook(task.id);
      
      // Sync status back to linked SEO action if applicable
      if (taskData.status || taskData.assigneeId !== undefined || taskData.startDate !== undefined || taskData.deadline !== undefined) {
        try {
          const { seoActions } = await import('@shared/schema');
          const { eq: eqOp } = await import('drizzle-orm');
          const linkedActions = await db.select().from(seoActions).where(eqOp(seoActions.generatedTaskId, id));
          if (linkedActions.length > 0) {
            const updateData: any = { updatedAt: new Date() };
            if (taskData.status) {
              updateData.status = taskData.status;
            }
            if (taskData.assigneeId !== undefined) {
              updateData.assigneeId = taskData.assigneeId;
            }
            if (taskData.startDate !== undefined) {
              updateData.startDate = taskData.startDate ? new Date(taskData.startDate as any) : null;
            }
            if (taskData.deadline !== undefined) {
              updateData.deadline = taskData.deadline ? new Date(taskData.deadline as any) : null;
            }
            await db.update(seoActions).set(updateData).where(eqOp(seoActions.generatedTaskId, id));
            console.log(`[SeoActionSync] Synced task ${id} changes to SEO action ${linkedActions[0].id}`);
          }
        } catch (syncErr) {
          console.error('[SeoActionSync] Error syncing to SEO action:', syncErr);
        }
      }
      
      // Include email notification result in response
      res.json({ ...task, emailNotification });
    } catch (error) {
      console.error("Error updating task:", error);
      res.status(500).json({ message: "Failed to update task" });
    }
  });

  app.put('/api/tasks/reorder', isDemoAuthenticated, async (req: any, res) => {
    try {
      const data = taskReorderSchema.parse(req.body);
      await storage.reorderTasks(data.items);
      res.status(204).send();
    } catch (error) {
      console.error("Error reordering tasks:", error);
      res.status(500).json({ message: "Failed to reorder tasks" });
    }
  });

  app.delete('/api/tasks/:id', async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      
      // Get task before deletion to retrieve calendarEventId
      const existingTask = await storage.getTask(id);
      const calendarEventId = existingTask ? (existingTask as any).calendarEventId : null;
      
      // Send webhook notification before deletion with calendar event ID
      await webhookService.taskDeleted(id, calendarEventId);
      
      await storage.deleteTask(id);
      res.json({ message: "Task deleted successfully" });
    } catch (error) {
      console.error("Error deleting task:", error);
      res.status(500).json({ message: "Failed to delete task" });
    }
  });

  // Bulk delete tasks
  app.post('/api/tasks/bulk-delete', conditionalAuth, async (req: any, res) => {
    try {
      const { taskIds } = req.body;
      
      if (!Array.isArray(taskIds) || taskIds.length === 0) {
        return res.status(400).json({ message: "taskIds array is required" });
      }
      
      let deletedCount = 0;
      for (const taskId of taskIds) {
        try {
          const existingTask = await storage.getTask(taskId);
          if (existingTask) {
            const calendarEventId = (existingTask as any).calendarEventId;
            await webhookService.taskDeleted(taskId, calendarEventId);
            await storage.deleteTask(taskId);
            deletedCount++;
          }
        } catch (err) {
          console.error(`Error deleting task ${taskId}:`, err);
        }
      }
      
      res.json({ success: true, deletedCount });
    } catch (error) {
      console.error("Error in bulk delete:", error);
      res.status(500).json({ message: "Failed to bulk delete tasks" });
    }
  });

  // Bulk update tasks
  app.post('/api/tasks/bulk-update', conditionalAuth, async (req: any, res) => {
    try {
      const { taskIds, updates } = req.body;
      
      if (!Array.isArray(taskIds) || taskIds.length === 0) {
        return res.status(400).json({ message: "taskIds array is required" });
      }
      
      if (!updates || typeof updates !== 'object') {
        return res.status(400).json({ message: "updates object is required" });
      }
      
      let updatedCount = 0;
      for (const taskId of taskIds) {
        try {
          const existingTask = await storage.getTask(taskId);
          if (existingTask) {
            await storage.updateTask(taskId, updates);
            updatedCount++;
          }
        } catch (err) {
          console.error(`Error updating task ${taskId}:`, err);
        }
      }
      
      res.json({ success: true, updatedCount });
    } catch (error) {
      console.error("Error in bulk update:", error);
      res.status(500).json({ message: "Failed to bulk update tasks" });
    }
  });

  // Comment routes
  app.get('/api/tasks/:taskId/comments', isAuthenticated, async (req: any, res) => {
    try {
      const taskId = parseInt(req.params.taskId);
      const comments = await storage.getComments("task", taskId);
      res.json(comments);
    } catch (error) {
      console.error("Error fetching comments:", error);
      res.status(500).json({ message: "Failed to fetch comments" });
    }
  });

  app.post('/api/tasks/:taskId/comments', isAuthenticated, async (req: any, res) => {
    try {
      const taskId = parseInt(req.params.taskId);
      const userId = req.user.claims.sub;
      const commentData = insertCommentSchema.parse({
        ...req.body,
        entityType: "task",
        entityId: taskId,
        userId,
      });
      const comment = await storage.createComment(commentData);
      
      // Create activity
      const task = await storage.getTask(taskId);
      await storage.createActivity({
        action: "commented",
        description: `Added a comment to task "${task?.title}"`,
        userId,
        taskId,
        projectId: task?.projectId,
      });
      
      res.json(comment);
    } catch (error) {
      console.error("Error creating comment:", error);
      res.status(500).json({ message: "Failed to create comment" });
    }
  });

  // Polymorphic comment routes (for projects, tasks, subtasks) - SECURED
  app.get('/api/comments', simulateDemoSession, async (req: any, res) => {
    try {
      const { entityType, entityId } = req.query;
      
      if (!entityType || !entityId) {
        return res.status(400).json({ message: "entityType and entityId are required" });
      }

      // Validate entityType
      if (!["project", "task", "subtask", "publication"].includes(entityType)) {
        return res.status(400).json({ message: "Invalid entityType. Must be 'project', 'task', 'subtask', or 'publication'" });
      }

      // Verify entity exists before fetching comments
      const entityIdNum = parseInt(entityId);
      let entityExists = false;
      
      try {
        if (entityType === "project") {
          const project = await storage.getProject(entityIdNum);
          entityExists = !!project;
        } else if (entityType === "task") {
          const task = await storage.getTask(entityIdNum);
          entityExists = !!task;
        } else if (entityType === "subtask") {
          const subtask = await storage.getTask(entityIdNum); // subtasks are tasks with parentTaskId
          entityExists = !!subtask;
        } else if (entityType === "publication") {
          const [publication] = await db.select().from(schema.publications).where(eq(schema.publications.id, entityIdNum));
          entityExists = !!publication;
        }
      } catch {
        entityExists = false;
      }

      if (!entityExists) {
        return res.status(404).json({ message: `${entityType} not found` });
      }
      
      const comments = await storage.getComments(entityType, entityIdNum);
      
      // Enrichir les commentaires avec leurs pièces jointes et informations utilisateur
      const commentsWithDetails = await Promise.all(
        comments.map(async (comment) => {
          const attachments = await storage.getCommentAttachments(comment.id);
          const user = await storage.getUser(comment.userId);
          return { 
            ...comment, 
            attachments,
            user: user ? {
              id: user.id,
              firstName: user.firstName,
              lastName: user.lastName,
              email: user.email,
              profileImageUrl: user.profileImageUrl
            } : null
          };
        })
      );
      
      res.json(commentsWithDetails);
    } catch (error) {
      console.error("Error fetching comments:", error);
      res.status(500).json({ message: "Failed to fetch comments" });
    }
  });

  app.post('/api/comments', simulateDemoSession, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub || "admin-user"; // Get userId from session
      
      const commentData = insertCommentSchema.parse(req.body);
      
      // Verify entity exists before creating comment
      let entityExists = false;
      let entityName = "";
      
      try {
        if (commentData.entityType === "project") {
          const project = await storage.getProject(commentData.entityId);
          entityExists = !!project;
          entityName = project?.name || "Unknown project";
        } else if (commentData.entityType === "task") {
          const task = await storage.getTask(commentData.entityId);
          entityExists = !!task;
          entityName = task?.title || "Unknown task";
        } else if (commentData.entityType === "subtask") {
          const subtask = await storage.getTask(commentData.entityId);
          entityExists = !!subtask;
          entityName = subtask?.title || "Unknown subtask";
        } else if (commentData.entityType === "publication") {
          const [publication] = await db.select().from(schema.publications).where(eq(schema.publications.id, commentData.entityId));
          entityExists = !!publication;
          entityName = `Publication #${commentData.entityId}`;
        }
      } catch {
        entityExists = false;
      }

      if (!entityExists) {
        return res.status(404).json({ message: `${commentData.entityType} not found` });
      }
      
      // Create comment with userId from session  
      const commentWithUserId: any = {
        content: commentData.content,
        entityType: commentData.entityType,
        entityId: commentData.entityId,
        userId,
      };
      
      const comment = await storage.createComment(commentWithUserId);
      
      // Create activity based on entity type (skip for publications as they have their own tracking)
      if (commentData.entityType !== "publication") {
        let activityData: any = {
          action: "commented",
          userId,
          description: `Ajouté un commentaire ${commentData.entityType === "project" ? "au projet" : commentData.entityType === "task" ? "à la tâche" : "à la sous-tâche"} "${entityName}"`,
        };
        
        if (commentData.entityType === "task" || commentData.entityType === "subtask") {
          const task = await storage.getTask(commentData.entityId);
          activityData.taskId = commentData.entityId;
          activityData.projectId = task?.projectId;
        } else if (commentData.entityType === "project") {
          activityData.projectId = commentData.entityId;
        }
        
        await storage.createActivity(activityData);
      }
      
      res.json(comment);
    } catch (error) {
      console.error("Error creating comment:", error);
      if (error instanceof Error && error.message.includes("validation")) {
        res.status(400).json({ message: "Invalid comment data" });
      } else {
        res.status(500).json({ message: "Failed to create comment" });
      }
    }
  });

  app.put('/api/comments/:id', simulateDemoSession, async (req: any, res) => {
    try {
      const commentId = parseInt(req.params.id);
      const userId = req.user?.claims?.sub || "admin-user";
      
      // Get existing comment to check ownership
      const existingComment = await storage.getCommentById(commentId);
      if (!existingComment) {
        return res.status(404).json({ message: "Comment not found" });
      }
      
      // Check ownership - only author or admin can update
      const userRole = req.user?.claims?.role || "admin";
      if (existingComment.userId !== userId && userRole !== "admin") {
        return res.status(403).json({ message: "Permission denied. You can only edit your own comments." });
      }
      
      // Only allow content to be updated
      const { content } = req.body;
      if (!content || typeof content !== "string") {
        return res.status(400).json({ message: "Content is required" });
      }
      
      const comment = await storage.updateComment(commentId, { content, updatedAt: new Date() } as any);
      res.json(comment);
    } catch (error) {
      console.error("Error updating comment:", error);
      res.status(500).json({ message: "Failed to update comment" });
    }
  });

  app.delete('/api/comments/:id', simulateDemoSession, async (req: any, res) => {
    try {
      const commentId = parseInt(req.params.id);
      const userId = req.user?.claims?.sub || "admin-user";
      
      // Get existing comment to check ownership
      const existingComment = await storage.getCommentById(commentId);
      if (!existingComment) {
        return res.status(404).json({ message: "Comment not found" });
      }
      
      // Check ownership - only author or admin can delete
      const userRole = req.user?.claims?.role || "admin";
      if (existingComment.userId !== userId && userRole !== "admin") {
        return res.status(403).json({ message: "Permission denied. You can only delete your own comments." });
      }
      
      await storage.deleteComment(commentId);
      res.json({ message: "Comment deleted successfully" });
    } catch (error) {
      console.error("Error deleting comment:", error);
      res.status(500).json({ message: "Failed to delete comment" });
    }
  });

  // File upload routes
  // Get task files
  app.get('/api/tasks/:taskId/files', simulateDemoSession, async (req, res) => {
    try {
      const taskId = parseInt(req.params.taskId);
      const files = await storage.getFiles(taskId);
      res.json(files);
    } catch (error: any) {
      console.error('Error fetching task files:', error);
      res.status(500).json({ message: error.message });
    }
  });

  // Request presigned URL for task file upload (cloud storage)
  app.post('/api/tasks/:taskId/files/request-url', simulateDemoSession, async (req: any, res) => {
    try {
      const taskId = parseInt(req.params.taskId);
      const userId = req.user?.claims?.sub || "admin-user";
      const { name, size, contentType } = req.body;
      
      if (!name) {
        return res.status(400).json({ error: "Missing required field: name" });
      }
      
      const { ObjectStorageService } = await import('./replit_integrations/object_storage');
      const objectStorageService = new ObjectStorageService();
      
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
      
      res.json({
        uploadURL,
        objectPath,
        taskId,
        metadata: { name, size, contentType },
      });
    } catch (error) {
      console.error("Error generating upload URL:", error);
      res.status(500).json({ error: "Failed to generate upload URL" });
    }
  });
  
  // Confirm task file upload after cloud upload is complete
  app.post('/api/tasks/:taskId/files/confirm', simulateDemoSession, async (req: any, res) => {
    try {
      const taskId = parseInt(req.params.taskId);
      const userId = req.user?.claims?.sub || "admin-user";
      const { objectPath, originalName, size, mimeType } = req.body;
      
      if (!objectPath || !originalName) {
        return res.status(400).json({ error: "Missing required fields" });
      }
      
      // Save file metadata to database with objectPath as filename
      const fileData = {
        filename: objectPath,
        originalName,
        size: size || 0,
        mimeType: mimeType || 'application/octet-stream',
        taskId,
        uploadedBy: userId,
      };
      
      const savedFile = await storage.createFile(fileData);
      
      // Create activity
      const task = await storage.getTask(taskId);
      await storage.createActivity({
        action: "uploaded",
        description: `Uploaded file "${originalName}" to task "${task?.title}"`,
        userId,
        taskId,
        projectId: task?.projectId,
      });
      
      res.json(savedFile);
    } catch (error) {
      console.error("Error confirming file upload:", error);
      res.status(500).json({ message: "Failed to confirm file upload" });
    }
  });

  // Legacy local file upload (fallback for development)
  app.post('/api/tasks/:taskId/files', isAuthenticated, upload.single('file'), async (req: any, res) => {
    try {
      const taskId = parseInt(req.params.taskId);
      const userId = req.user.claims.sub;
      const file = req.file;
      
      if (!file) {
        return res.status(400).json({ message: "No file uploaded" });
      }
      
      const fileData = {
        filename: file.filename,
        originalName: file.originalname,
        size: file.size,
        mimeType: file.mimetype,
        taskId,
        uploadedBy: userId,
      };
      
      const savedFile = await storage.createFile(fileData);
      
      // Create activity
      const task = await storage.getTask(taskId);
      await storage.createActivity({
        action: "uploaded",
        description: `Uploaded file "${file.originalname}" to task "${task?.title}"`,
        userId,
        taskId,
        projectId: task?.projectId,
      });
      
      res.json(savedFile);
    } catch (error) {
      console.error("Error uploading file:", error);
      res.status(500).json({ message: "Failed to upload file" });
    }
  });

  // Create Google Doc linked to task
  app.post('/api/tasks/:taskId/create-google-doc', simulateDemoSession, async (req: any, res) => {
    try {
      const taskId = parseInt(req.params.taskId);
      const userId = req.user?.claims?.sub || "admin-user";
      const { title } = req.body;
      
      if (!title) {
        return res.status(400).json({ error: "Le titre du document est requis" });
      }
      
      // Get user's Google tokens
      const user = await storage.getUser(userId);
      if (!user?.googleAccessToken || !user?.googleRefreshToken) {
        return res.status(400).json({ 
          error: "Google Drive non connecté", 
          message: "Veuillez connecter votre compte Google dans les paramètres" 
        });
      }
      
      // Decrypt tokens
      const { decryptToken } = await import('./encryption');
      let accessToken: string;
      let refreshToken: string;
      
      try {
        accessToken = decryptToken(user.googleAccessToken!);
        refreshToken = decryptToken(user.googleRefreshToken!);
      } catch (decryptError) {
        console.error('Token decryption failed:', decryptError);
        return res.status(400).json({ 
          error: "Erreur d'authentification Google",
          message: "Veuillez reconnecter votre compte Google"
        });
      }
      
      // Create OAuth2 client
      const { OAuth2Client } = await import('google-auth-library');
      const oauth2Client = new OAuth2Client(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET
      );
      
      oauth2Client.setCredentials({
        access_token: accessToken,
        refresh_token: refreshToken
      });
      
      // Create Google Doc
      const { GoogleDriveService } = await import('./services/googleDriveService');
      const driveService = new GoogleDriveService(oauth2Client);
      
      const doc = await driveService.createDocument(title);
      
      // Save as file attachment linked to task
      const fileData = {
        filename: `gdoc_${doc.id}`,
        originalName: title,
        size: 0,
        mimeType: 'application/vnd.google-apps.document',
        taskId,
        uploadedBy: userId,
        url: doc.webViewLink
      };
      
      const savedFile = await storage.createFile(fileData);
      
      // Create activity
      const task = await storage.getTask(taskId);
      await storage.createActivity({
        action: "created_doc",
        description: `Created Google Doc "${title}" for task "${task?.title}"`,
        userId,
        taskId,
        projectId: task?.projectId,
      });
      
      res.json({
        ...savedFile,
        googleDocId: doc.id,
        webViewLink: doc.webViewLink
      });
    } catch (error: any) {
      console.error("Error creating Google Doc:", error);
      res.status(500).json({ 
        error: "Erreur lors de la création du document",
        message: error.message 
      });
    }
  });

  // Delete file
  app.delete('/api/files/:fileId', simulateDemoSession, async (req: any, res) => {
    try {
      const fileId = parseInt(req.params.fileId);
      const userId = req.user?.claims?.sub || "admin-user";
      const userRole = req.user?.claims?.role || "admin";
      
      // Get file to check permissions and get filename for deletion
      const file = await db.select().from(schema.files).where(eq(schema.files.id, fileId)).limit(1);
      if (file.length === 0) {
        return res.status(404).json({ message: "File not found" });
      }
      
      // Authorization: only uploader or admin can delete
      if (file[0].uploadedBy !== userId && userRole !== "admin") {
        return res.status(403).json({ message: "Permission denied. Only the uploader or admin can delete this file." });
      }
      
      // Delete physical file
      const filePath = path.join(process.cwd(), 'uploads', file[0].filename);
      try {
        fs.unlinkSync(filePath);
      } catch (e) {
        // File might not exist on disk, continue with DB deletion
      }
      
      // Delete from database
      await db.delete(schema.files).where(eq(schema.files.id, fileId));
      
      res.json({ message: "File deleted successfully" });
    } catch (error) {
      console.error("Error deleting file:", error);
      res.status(500).json({ message: "Failed to delete file" });
    }
  });

  // Comment attachment upload
  app.post('/api/comments/:commentId/attachments', simulateDemoSession, upload.single('file'), async (req: any, res) => {
    try {
      const commentId = parseInt(req.params.commentId);
      const userId = req.user?.claims?.sub || "admin-user"; // Mode démo
      const file = req.file;
      
      if (!file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      // All file types are now accepted (no MIME type restriction)

      // Validation de la taille (10MB max déjà géré par multer, mais vérification supplémentaire)
      const maxSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxSize) {
        return res.status(413).json({ 
          message: "Fichier trop volumineux. Taille maximale: 10MB" 
        });
      }

      // Vérifier que le commentaire existe et appartient à l'utilisateur
      const comment = await storage.getCommentById(commentId);
      if (!comment) {
        return res.status(404).json({ message: "Comment not found" });
      }
      if (comment.userId !== userId) {
        return res.status(403).json({ message: "Unauthorized" });
      }
      
      const attachmentData = {
        commentId,
        filename: file.filename,
        originalName: file.originalname,
        size: file.size,
        mimeType: file.mimetype,
        uploadedBy: userId,
      };
      
      const savedAttachment = await storage.createCommentAttachment(attachmentData);
      
      res.json(savedAttachment);
    } catch (error) {
      console.error("Error uploading comment attachment:", error);
      res.status(500).json({ message: "Failed to upload attachment" });
    }
  });

  // Serve uploaded files (checks local storage first, then object storage)
  app.get('/api/files/:filename', simulateDemoSession, async (req: any, res) => {
    try {
      const path = await import('path');
      const fs = await import('fs');
      const filename = req.params.filename;
      const filePath = path.join(process.cwd(), 'uploads', filename);
      
      // Vérifier d'abord le stockage local
      if (fs.existsSync(filePath)) {
        return res.sendFile(filePath);
      }
      
      // Si le fichier commence par /objects/, c'est un fichier cloud
      if (filename.startsWith('objects/') || filename.startsWith('/objects/')) {
        const { ObjectStorageService, ObjectNotFoundError } = await import('./replit_integrations/object_storage');
        const objectStorageService = new ObjectStorageService();
        try {
          const objectPath = filename.startsWith('/') ? filename : `/${filename}`;
          const objectFile = await objectStorageService.getObjectEntityFile(objectPath);
          return await objectStorageService.downloadObject(objectFile, res);
        } catch (objError) {
          if (objError instanceof ObjectNotFoundError) {
            return res.status(404).json({ message: "File not found" });
          }
          throw objError;
        }
      }
      
      return res.status(404).json({ message: "File not found" });
    } catch (error) {
      console.error("Error serving file:", error);
      res.status(500).json({ message: "Failed to serve file" });
    }
  });

  // Label routes
  app.get('/api/projects/:projectId/labels', isAuthenticated, async (req: any, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const labels = await storage.getLabels(projectId);
      res.json(labels);
    } catch (error) {
      console.error("Error fetching labels:", error);
      res.status(500).json({ message: "Failed to fetch labels" });
    }
  });

  app.post('/api/projects/:projectId/labels', isAuthenticated, async (req: any, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const labelData = insertLabelSchema.parse({
        ...req.body,
        projectId,
      });
      const label = await storage.createLabel(labelData);
      res.json(label);
    } catch (error) {
      console.error("Error creating label:", error);
      res.status(500).json({ message: "Failed to create label" });
    }
  });

  app.post('/api/tasks/:taskId/labels/:labelId', isAuthenticated, async (req: any, res) => {
    try {
      const taskId = parseInt(req.params.taskId);
      const labelId = parseInt(req.params.labelId);
      await storage.addLabelToTask(taskId, labelId);
      res.json({ message: "Label added to task successfully" });
    } catch (error) {
      console.error("Error adding label to task:", error);
      res.status(500).json({ message: "Failed to add label to task" });
    }
  });

  app.delete('/api/tasks/:taskId/labels/:labelId', isAuthenticated, async (req: any, res) => {
    try {
      const taskId = parseInt(req.params.taskId);
      const labelId = parseInt(req.params.labelId);
      await storage.removeLabelFromTask(taskId, labelId);
      res.json({ message: "Label removed from task successfully" });
    } catch (error) {
      console.error("Error removing label from task:", error);
      res.status(500).json({ message: "Failed to remove label from task" });
    }
  });

  // Activity routes
  app.get('/api/projects/:projectId/activities', isAuthenticated, async (req: any, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const activities = await storage.getActivities(projectId);
      res.json(activities);
    } catch (error) {
      console.error("Error fetching activities:", error);
      res.status(500).json({ message: "Failed to fetch activities" });
    }
  });


  // Client routes
  app.get("/api/clients", simulateDemoSession, async (req: any, res) => {
    try {
      const userId = req.session?.userId || "demo-user";
      const isAdmin = req.session?.userRole === 'admin';
      const clients = await storage.getClients(userId, isAdmin);
      // Sort clients alphabetically by name
      const sortedClients = clients.sort((a, b) => 
        (a.name || '').localeCompare(b.name || '', 'fr', { sensitivity: 'base' })
      );
      res.json(sortedClients);
    } catch (error) {
      console.error("Error fetching clients:", error);
      res.status(500).json({ message: "Failed to fetch clients" });
    }
  });

  app.get("/api/clients/:id", simulateDemoSession, async (req, res) => {
    try {
      const client = await storage.getClient(parseInt(req.params.id));
      if (!client) {
        return res.status(404).json({ message: "Client not found" });
      }
      res.json(client);
    } catch (error) {
      console.error("Error fetching client:", error);
      res.status(500).json({ message: "Failed to fetch client" });
    }
  });

  app.patch("/api/clients/:id", simulateDemoSession, async (req, res) => {
    try {
      // Convertir les emails vides en undefined pour éviter les violations de contrainte d'unicité
      const updateData = {
        ...req.body,
        email: req.body.email && req.body.email.trim() !== '' ? req.body.email : undefined
      };
      
      const client = await storage.updateClient(parseInt(req.params.id), updateData);
      res.json(client);
    } catch (error: any) {
      console.error("Error updating client:", error);
      
      // Gestion spécifique des erreurs de contrainte d'unicité
      if (error.code === '23505') {
        if (error.constraint === 'clients_email_unique') {
          return res.status(400).json({ 
            message: "Cet email est déjà utilisé par un autre client",
            field: "email"
          });
        }
      }
      
      res.status(500).json({ message: "Failed to update client" });
    }
  });

  app.delete("/api/clients/:id", simulateDemoSession, async (req, res) => {
    try {
      await storage.deleteClient(parseInt(req.params.id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting client:", error);
      res.status(500).json({ message: "Failed to delete client" });
    }
  });

  // Client lifecycle routes
  app.get("/api/client-lifecycle", simulateDemoSession, async (req: any, res) => {
    try {
      const userId = req.session?.userId || "demo-user";
      const isAdmin = req.session?.userRole === 'admin';
      const lifecycles = await storage.getClientLifecycles(isAdmin ? undefined : userId);
      // Fusionner les champs dynamiques avec les champs standards
      const mergedLifecycles = lifecycles.map(lifecycle => {
        if (lifecycle.dynamicFields && typeof lifecycle.dynamicFields === 'object') {
          return { ...lifecycle, ...lifecycle.dynamicFields };
        }
        return lifecycle;
      });
      res.json(mergedLifecycles);
    } catch (error) {
      console.error("Error fetching client lifecycles:", error);
      res.status(500).json({ message: "Failed to fetch client lifecycles" });
    }
  });

  app.get("/api/client-lifecycle/:id", isDemoAuthenticated, async (req, res) => {
    try {
      const lifecycle = await storage.getClientLifecycle(parseInt(req.params.id));
      if (!lifecycle) {
        return res.status(404).json({ message: "Client lifecycle not found" });
      }
      // Fusionner les champs dynamiques avec les champs standards
      let mergedLifecycle = lifecycle;
      if (lifecycle.dynamicFields && typeof lifecycle.dynamicFields === 'object') {
        mergedLifecycle = { ...lifecycle, ...lifecycle.dynamicFields };
      }
      res.json(mergedLifecycle);
    } catch (error) {
      console.error("Error fetching client lifecycle:", error);
      res.status(500).json({ message: "Failed to fetch client lifecycle" });
    }
  });

  app.post("/api/client-lifecycle", simulateDemoSession, async (req, res) => {
    try {
      const { ...data } = req.body;
      
      // Liste des champs connus du schéma
      const knownFields = [
        'clientId', 'stage', 'title', 'description', 'status', 'priority',
        'businessContext', 'objectives', 'budget', 'timeline', 'contactPerson',
        'companyPresentation', 'businessObjectives', 'currentProblem', 'longTermVision', 'budgetRange',
        'timelineExpected', 'mainTargets', 'prioritySegments', 'clientPainPoints', 'buyingMotivations',
        'customerJourney', 'mainProductsServices', 'uniqueDifferentiators', 'identifiedCompetitors',
        'competitiveBenchmark', 'existingBrandingAssets', 'communicationTone', 'visualUniverse',
        'currentWebState', 'expectedFeatures', 'desiredStructure', 'currentSeo', 'trackingAnalytics',
        'thirdPartyTools', 'usedChannels', 'campaignHistory', 'acquisitionObjectives', 'advertisingTargets',
        'retargetingStrategy', 'mainContactPerson', 'involvedTeam', 'validationWorkflow', 'clientAvailability',
        'expectedInvolvement', 'legalConstraints', 'technicalConstraints', 'identifiedRisks', 'planB',
        'expectedDeliverables', 'successIndicators', 'postProjectMaintenance', 'futureEvolution',
        'finalSummary', 'checkedValidations', 'signedAgreement', 'selectedProducts', 'companySize',
        'currentSolution', 'painPoints', 'successCriteria', 'stakeholders', 'proposedSolution',
        'deliverables', 'pricing', 'termsConditions', 'validUntil', 'quoteNumber', 'kickoffDate',
        'teamAssignment', 'communicationPlan', 'milestones', 'riskAssessment', 'functionalRequirements',
        'technicalRequirements', 'uiUxRequirements', 'integrationRequirements', 'performanceRequirements',
        'securityRequirements', 'acceptanceCriteria', 'userStories', 'contingencyPlan',
        'accessibilityRequirements', 'assignedTo'
      ];
      
      // Séparer les champs connus des champs dynamiques
      const userId = (req as any).session?.userId || "demo-user";
      const lifecycleData: any = {
        ownerId: userId,
      };
      const dynamicFields: any = {};
      
      Object.keys(data).forEach(key => {
        if (knownFields.includes(key)) {
          lifecycleData[key] = data[key];
        } else {
          // Champ dynamique
          dynamicFields[key] = data[key];
        }
      });
      
      // Ajouter les champs dynamiques dans la colonne JSONB
      if (Object.keys(dynamicFields).length > 0) {
        lifecycleData.dynamicFields = dynamicFields;
      }
      
      // Convertir les dates string en objets Date
      if (lifecycleData.kickoffDate) {
        lifecycleData.kickoffDate = new Date(lifecycleData.kickoffDate);
      }
      if (lifecycleData.validUntil) {
        lifecycleData.validUntil = new Date(lifecycleData.validUntil);
      }
      
      const lifecycle = await storage.createClientLifecycle(lifecycleData);
      res.status(201).json(lifecycle);
    } catch (error) {
      console.error("Error creating client lifecycle:", error);
      res.status(500).json({ message: "Failed to create client lifecycle" });
    }
  });

  app.patch("/api/client-lifecycle/:id", simulateDemoSession, async (req, res) => {
    try {
      const { ...data } = req.body;
      
      // Liste des champs connus du schéma
      const knownFields = [
        'clientId', 'stage', 'title', 'description', 'status', 'priority',
        'businessContext', 'objectives', 'budget', 'timeline', 'contactPerson',
        'companyPresentation', 'businessObjectives', 'currentProblem', 'longTermVision', 'budgetRange',
        'timelineExpected', 'mainTargets', 'prioritySegments', 'clientPainPoints', 'buyingMotivations',
        'customerJourney', 'mainProductsServices', 'uniqueDifferentiators', 'identifiedCompetitors',
        'competitiveBenchmark', 'existingBrandingAssets', 'communicationTone', 'visualUniverse',
        'currentWebState', 'expectedFeatures', 'desiredStructure', 'currentSeo', 'trackingAnalytics',
        'thirdPartyTools', 'usedChannels', 'campaignHistory', 'acquisitionObjectives', 'advertisingTargets',
        'retargetingStrategy', 'mainContactPerson', 'involvedTeam', 'validationWorkflow', 'clientAvailability',
        'expectedInvolvement', 'legalConstraints', 'technicalConstraints', 'identifiedRisks', 'planB',
        'expectedDeliverables', 'successIndicators', 'postProjectMaintenance', 'futureEvolution',
        'finalSummary', 'checkedValidations', 'signedAgreement', 'selectedProducts', 'companySize',
        'currentSolution', 'painPoints', 'successCriteria', 'stakeholders', 'proposedSolution',
        'deliverables', 'pricing', 'termsConditions', 'validUntil', 'quoteNumber', 'kickoffDate',
        'teamAssignment', 'communicationPlan', 'milestones', 'riskAssessment', 'functionalRequirements',
        'technicalRequirements', 'uiUxRequirements', 'integrationRequirements', 'performanceRequirements',
        'securityRequirements', 'acceptanceCriteria', 'userStories', 'contingencyPlan',
        'accessibilityRequirements', 'assignedTo', 'createdAt', 'updatedAt', 'ownerId', 'parentId',
        'discoveryData', 'dynamicFields'
      ];
      
      // Récupérer l'existant pour fusionner les champs dynamiques
      const existing = await storage.getClientLifecycle(parseInt(req.params.id));
      const existingDynamicFields = existing?.dynamicFields || {};
      
      // Séparer les champs connus des champs dynamiques
      const lifecycleData: any = {};
      const dynamicFields: any = { ...existingDynamicFields };
      
      Object.keys(data).forEach(key => {
        if (knownFields.includes(key)) {
          lifecycleData[key] = data[key];
        } else {
          // Champ dynamique
          dynamicFields[key] = data[key];
        }
      });
      
      // Ajouter les champs dynamiques dans la colonne JSONB
      lifecycleData.dynamicFields = dynamicFields;
      
      // Convertir toutes les dates string en objets Date ou null
      const dateFields = [
        'kickoffDate', 
        'validUntil', 
        'createdAt', 
        'updatedAt',
        'assignedAt',
        'expiresAt'
      ];
      
      dateFields.forEach(field => {
        if (field in lifecycleData) {
          if (lifecycleData[field] === '' || lifecycleData[field] === null || lifecycleData[field] === undefined) {
            lifecycleData[field] = null;
          } else if (typeof lifecycleData[field] === 'string') {
            lifecycleData[field] = new Date(lifecycleData[field]);
          }
        }
      });
      
      // Gérer aussi les dates potentielles dans discoveryData (JSON)
      if (lifecycleData.discoveryData && typeof lifecycleData.discoveryData === 'object') {
        Object.keys(lifecycleData.discoveryData).forEach(key => {
          if (key.toLowerCase().includes('date') || key.toLowerCase().includes('deadline')) {
            const value = lifecycleData.discoveryData[key];
            if (value === '' || value === null || value === undefined) {
              lifecycleData.discoveryData[key] = null;
            } else if (typeof value === 'string' && value.match(/^\d{4}-\d{2}-\d{2}/)) {
              lifecycleData.discoveryData[key] = new Date(value);
            }
          }
        });
      }
      
      const lifecycle = await storage.updateClientLifecycle(parseInt(req.params.id), lifecycleData);
      res.json(lifecycle);
    } catch (error) {
      console.error("Error updating client lifecycle:", error);
      res.status(500).json({ message: "Failed to update client lifecycle" });
    }
  });

  app.delete("/api/client-lifecycle/:id", simulateDemoSession, async (req, res) => {
    try {
      await storage.deleteClientLifecycle(parseInt(req.params.id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting client lifecycle:", error);
      res.status(500).json({ message: "Failed to delete client lifecycle" });
    }
  });

  // AI Prefill for client lifecycle discovery/onboarding fields
  app.post("/api/client-lifecycle/ai-prefill", simulateDemoSession, async (req: any, res) => {
    try {
      const { summary, stage } = req.body;
      
      if (!summary || typeof summary !== 'string' || summary.trim().length < 10) {
        return res.status(400).json({ 
          message: "Le résumé client est requis (minimum 10 caractères)" 
        });
      }
      
      if (!stage || !['discovery', 'onboarding'].includes(stage)) {
        return res.status(400).json({ 
          message: "L'étape doit être 'discovery' ou 'onboarding'" 
        });
      }
      
      const { openaiService } = await import("./openaiService");
      const result = await openaiService.prefillClientLifecycleFields(summary.trim(), stage);
      
      res.json(result);
    } catch (error: any) {
      console.error("Error in AI prefill:", error);
      res.status(500).json({ 
        message: error.message || "Erreur lors de l'analyse IA" 
      });
    }
  });

  // Client contacts routes
  app.get("/api/client-contacts/:clientId", async (req, res) => {
    try {
      const { clientId } = req.params;
      const contacts = await db.select()
        .from(schema.clientContacts)
        .where(eq(schema.clientContacts.clientId, parseInt(clientId)))
        .orderBy(desc(schema.clientContacts.isPrimary), schema.clientContacts.firstName);
      res.json(contacts);
    } catch (error) {
      console.error("Failed to fetch client contacts:", error);
      res.status(500).json({ error: "Failed to fetch contacts" });
    }
  });

  app.post("/api/client-contacts", async (req, res) => {
    try {
      const contactData = schema.insertClientContactSchema.parse(req.body);
      const [contact] = await db.insert(schema.clientContacts).values(contactData).returning();
      res.json(contact);
    } catch (error) {
      console.error("Failed to create contact:", error);
      res.status(500).json({ error: "Failed to create contact" });
    }
  });

  app.patch("/api/client-contacts/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const contactData = schema.insertClientContactSchema.partial().parse(req.body);
      const [contact] = await db.update(schema.clientContacts)
        .set({
          ...contactData,
          updatedAt: new Date()
        })
        .where(eq(schema.clientContacts.id, parseInt(id)))
        .returning();
      res.json(contact);
    } catch (error) {
      console.error("Failed to update contact:", error);
      res.status(500).json({ error: "Failed to update contact" });
    }
  });

  app.delete("/api/client-contacts/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await db.delete(schema.clientContacts).where(eq(schema.clientContacts.id, parseInt(id)));
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete contact:", error);
      res.status(500).json({ error: "Failed to delete contact" });
    }
  });

  // Product routes
  app.get("/api/products", simulateDemoSession, async (req: any, res) => {
    try {
      const userId = req.session?.userId || "demo-user";
      const isAdmin = req.session?.userRole === 'admin';
      const products = await storage.getProducts(userId, isAdmin);
      res.json(products);
    } catch (error) {
      console.error("Error fetching products:", error);
      res.status(500).json({ message: "Failed to fetch products" });
    }
  });

  app.get("/api/products/:id", async (req, res) => {
    try {
      const product = await storage.getProduct(parseInt(req.params.id));
      if (!product) {
        return res.status(404).json({ message: "Product not found" });
      }
      res.json(product);
    } catch (error) {
      console.error("Error fetching product:", error);
      res.status(500).json({ message: "Failed to fetch product" });
    }
  });

  app.post("/api/products", async (req, res) => {
    try {
      const product = await storage.createProduct(req.body);
      res.status(201).json(product);
    } catch (error) {
      console.error("Error creating product:", error);
      res.status(500).json({ message: "Failed to create product" });
    }
  });

  app.patch("/api/products/:id", async (req, res) => {
    try {
      const product = await storage.updateProduct(parseInt(req.params.id), req.body);
      res.json(product);
    } catch (error) {
      console.error("Error updating product:", error);
      res.status(500).json({ message: "Failed to update product" });
    }
  });

  app.delete("/api/products/:id", async (req, res) => {
    try {
      await storage.deleteProduct(parseInt(req.params.id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting product:", error);
      res.status(500).json({ message: "Failed to delete product" });
    }
  });

  // Client-Product association routes
  app.get("/api/clients/:id/products", async (req, res) => {
    try {
      const clientId = parseInt(req.params.id);
      const products = await storage.getClientProducts(clientId);
      res.json(products);
    } catch (error) {
      console.error("Error fetching client products:", error);
      res.status(500).json({ message: "Failed to fetch client products" });
    }
  });

  app.post("/api/clients/:clientId/products/:productId", async (req, res) => {
    try {
      const clientId = parseInt(req.params.clientId);
      const productId = parseInt(req.params.productId);
      const { notes } = req.body;
      
      await storage.assignProductToClient(clientId, productId, notes);
      res.status(201).json({ message: "Product assigned to client successfully" });
    } catch (error) {
      console.error("Error assigning product to client:", error);
      res.status(500).json({ message: "Failed to assign product to client" });
    }
  });

  app.delete("/api/clients/:clientId/products/:productId", async (req, res) => {
    try {
      const clientId = parseInt(req.params.clientId);
      const productId = parseInt(req.params.productId);
      
      await storage.removeProductFromClient(clientId, productId);
      res.status(204).send();
    } catch (error) {
      console.error("Error removing product from client:", error);
      res.status(500).json({ message: "Failed to remove product from client" });
    }
  });

  // Client-Project routes
  app.get("/api/clients/:id/projects", async (req, res) => {
    try {
      const clientId = parseInt(req.params.id);
      const client = await storage.getClientWithProjects(clientId);
      res.json(client?.projects || []);
    } catch (error) {
      console.error("Error fetching client projects:", error);
      res.status(500).json({ message: "Failed to fetch client projects" });
    }
  });

  app.post("/api/projects/:id/assign-client", async (req, res) => {
    try {
      const projectId = parseInt(req.params.id);
      const { clientId } = req.body;
      
      if (clientId) {
        await storage.assignProjectToClient(projectId, clientId);
      } else {
        await storage.removeProjectFromClient(projectId);
      }
      
      res.json({ message: "Project assignment updated" });
    } catch (error) {
      console.error("Error updating project assignment:", error);
      res.status(500).json({ message: "Failed to update project assignment" });
    }
  });

  // AI Workflow Suggestions - Generate AI-powered optimization suggestions for a project
  app.post("/api/projects/:id/ai-suggestions", simulateDemoSession, async (req: any, res) => {
    try {
      const projectId = parseInt(req.params.id);
      
      // Get project details
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      // Get project tasks
      const tasks = await storage.getTasks(projectId);
      
      // Get team members for assignee names
      const teamMembers = await storage.getAllUsers();
      const memberMap = new Map(teamMembers.map(m => [m.id, `${m.firstName} ${m.lastName}`.trim() || m.email]));

      // Calculate statistics
      const now = new Date();
      const completedCount = tasks.filter(t => t.status === 'done' || t.status === 'Terminé' || t.completed).length;
      const overdueCount = tasks.filter(t => t.deadline && new Date(t.deadline) < now && t.status !== 'done' && t.status !== 'Terminé').length;
      const unassignedCount = tasks.filter(t => !t.assigneeId).length;
      const urgentCount = tasks.filter(t => t.priority === 'urgent').length;

      // Prepare data for OpenAI
      const { openaiService } = await import("./openaiService");
      
      const suggestions = await openaiService.generateWorkflowSuggestions({
        projectName: project.name,
        projectDescription: project.description || undefined,
        projectStatus: project.status,
        tasks: tasks.map(t => ({
          id: t.id,
          title: t.title,
          status: t.status,
          priority: t.priority,
          dueDate: t.deadline ? new Date(t.deadline).toLocaleDateString('fr-FR') : undefined,
          assignee: t.assigneeId ? (memberMap.get(t.assigneeId) || undefined) : undefined,
        })),
        completedCount,
        overdueCount,
        unassignedCount,
        urgentCount,
      });

      res.json({ suggestions });
    } catch (error) {
      console.error("Error generating AI suggestions:", error);
      res.status(500).json({ message: "Failed to generate AI suggestions" });
    }
  });

  // Client-Task routes
  app.get("/api/clients/:id/tasks", async (req, res) => {
    try {
      const clientId = parseInt(req.params.id);
      const tasks = await storage.getTasksByClient(clientId);
      res.json(tasks);
    } catch (error) {
      console.error("Error fetching client tasks:", error);
      res.status(500).json({ message: "Failed to fetch client tasks" });
    }
  });

  app.post("/api/tasks/:id/assign-client", async (req, res) => {
    try {
      const taskId = parseInt(req.params.id);
      const { clientId } = req.body;
      
      if (clientId) {
        await storage.assignTaskToClient(taskId, clientId);
      } else {
        await storage.removeTaskFromClient(taskId);
      }
      
      res.json({ message: "Task assignment updated" });
    } catch (error) {
      console.error("Error updating task assignment:", error);
      res.status(500).json({ message: "Failed to update task assignment" });
    }
  });

  // Email integration routes
  app.post("/api/email/webhook", async (req, res) => {
    try {
      console.log("📧 === WEBHOOK EMAIL REÇU ===");
      console.log("Body brut:", JSON.stringify(req.body, null, 2));
      console.log("From:", req.body.from);
      console.log("To:", req.body.to);
      console.log("Subject:", req.body.subject);
      console.log("Text (100 premiers caractères):", req.body.text?.substring(0, 100));
      console.log("========================");
      
      const result = await EmailService.handleWebhook(req.body);
      res.json(result);
    } catch (error) {
      console.error("Erreur webhook email:", error);
      res.status(500).json({ success: false, message: "Erreur serveur" });
    }
  });

  app.post("/api/email/test", async (req, res) => {
    try {
      const result = await EmailService.testEmailIntegration();
      res.json(result);
    } catch (error) {
      console.error("Erreur test email:", error);
      res.status(500).json({ success: false, message: "Erreur serveur" });
    }
  });

  app.get("/api/email/integrations", async (req, res) => {
    try {
      const emails = await storage.getEmailIntegrations();
      res.json(emails);
    } catch (error) {
      console.error("Erreur récupération emails:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.get("/api/email/integrations/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const email = await storage.getEmailIntegrationById(id);
      if (!email) {
        return res.status(404).json({ message: "Email non trouvé" });
      }
      res.json(email);
    } catch (error) {
      console.error("Erreur récupération email:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // Team management routes
  app.get('/api/team/users', async (req, res) => {
    try {
      const users = await storage.getAllUsers();
      res.json(users);
    } catch (error) {
      console.error('Erreur récupération utilisateurs:', error);
      res.status(500).json({ message: 'Erreur serveur' });
    }
  });

  app.put('/api/team/users/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const userData = req.body;
      
      // Vérifier si l'utilisateur existe
      const existingUser = await storage.getUser(id);
      if (!existingUser) {
        return res.status(404).json({ message: 'Utilisateur non trouvé' });
      }
      
      const updatedUser = await storage.updateUser(id, userData);
      res.json(updatedUser);
    } catch (error) {
      console.error('Erreur mise à jour utilisateur:', error);
      res.status(500).json({ message: 'Erreur lors de la mise à jour' });
    }
  });

  app.delete('/api/team/users/:id', async (req, res) => {
    try {
      const { id } = req.params;
      
      // Vérifier si l'utilisateur existe
      const user = await storage.getUser(id);
      if (!user) {
        return res.status(404).json({ message: 'Utilisateur non trouvé' });
      }
      
      // Empêcher la suppression de l'admin principal
      if (user.role === 'admin' && user.email === 'admin@com-see.com') {
        return res.status(403).json({ message: 'Suppression de l\'admin principal interdite' });
      }
      
      await storage.deleteUser(id);
      res.status(204).send();
    } catch (error) {
      console.error('Erreur suppression utilisateur:', error);
      res.status(500).json({ message: 'Erreur lors de la suppression' });
    }
  });

  // Team invitations
  app.get('/api/team/invitations', simulateDemoSession, async (req: any, res) => {
    try {
      const userId = req.session?.userId || "demo-user";
      const invitations = await storage.getTeamInvitations(userId);
      res.json(invitations);
    } catch (error) {
      console.error('Erreur récupération invitations:', error);
      res.status(500).json({ message: 'Erreur serveur' });
    }
  });

  app.post('/api/team/invitations', async (req, res) => {
    try {
      const invitationData = req.body;
      const invitation = await storage.createTeamInvitation(invitationData);
      res.status(201).json(invitation);
    } catch (error) {
      console.error('Erreur création invitation:', error);
      res.status(500).json({ message: 'Erreur lors de la création' });
    }
  });

  app.get('/api/team/invitations/:token', async (req, res) => {
    try {
      const { token } = req.params;
      const invitation = await storage.getTeamInvitationByToken(token);
      if (!invitation) {
        return res.status(404).json({ message: 'Invitation non trouvée' });
      }
      res.json(invitation);
    } catch (error) {
      console.error('Erreur récupération invitation:', error);
      res.status(500).json({ message: 'Erreur serveur' });
    }
  });

  app.put('/api/team/invitations/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const invitationData = req.body;
      const invitation = await storage.updateTeamInvitation(parseInt(id), invitationData);
      res.json(invitation);
    } catch (error) {
      console.error('Erreur mise à jour invitation:', error);
      res.status(500).json({ message: 'Erreur lors de la mise à jour' });
    }
  });

  app.delete('/api/team/invitations/:id', async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteTeamInvitation(parseInt(id));
      res.status(204).send();
    } catch (error) {
      console.error('Erreur suppression invitation:', error);
      res.status(500).json({ message: 'Erreur lors de la suppression' });
    }
  });

  // Team invitation email route
  app.post('/api/team/send-invitation', async (req, res) => {
    try {
      const { email, role, invitedBy, invitationId } = req.body;
      
      if (!email || !role || !invitedBy || !invitationId) {
        return res.status(400).json({
          success: false,
          message: 'Données manquantes pour l\'envoi de l\'invitation'
        });
      }

      const result = await EmailService.sendInvitationEmail(
        email,
        role,
        invitedBy,
        invitationId
      );

      res.json(result);
    } catch (error) {
      console.error('Erreur envoi invitation:', error);
      res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'envoi de l\'invitation'
      });
    }
  });

  // Webhook configuration routes
  app.get('/api/webhooks/config', async (req, res) => {
    try {
      const config = {
        makeWebhookUrl: process.env.MAKE_WEBHOOK_URL || "",
        webhookSecret: process.env.WEBHOOK_SECRET ? "***configuré***" : "",
        events: ["task.created", "task.updated", "task.deleted"],
        active: !!(process.env.MAKE_WEBHOOK_URL)
      };
      res.json(config);
    } catch (error) {
      console.error("Error fetching webhook config:", error);
      res.status(500).json({ message: "Failed to fetch webhook config" });
    }
  });

  app.post('/api/webhooks/test', async (req, res) => {
    try {
      const testData = {
        id: 999,
        title: "Test Webhook",
        description: "Tâche de test pour valider le webhook Make",
        status: "todo",
        priority: "medium",
        projectId: 1,
        assigneeId: null,
        clientId: null,
        startDate: null,
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        duration: null,
        completed: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        comments: [],
        files: [],
        labels: []
      };

      await webhookService.taskCreated(testData as any);
      res.json({ message: "Webhook de test envoyé avec succès", data: testData });
    } catch (error) {
      console.error("Error sending test webhook:", error);
      res.status(500).json({ message: "Failed to send test webhook" });
    }
  });

  // Custom Status Routes pour la gestion des statuts personnalisés
  app.get("/api/custom-statuses", async (req, res) => {
    try {
      const statuses = await storage.getCustomStatuses();
      res.json(statuses);
    } catch (error) {
      console.error("Error fetching custom statuses:", error);
      res.status(500).json({ error: "Failed to fetch custom statuses" });
    }
  });

  app.get("/api/custom-statuses/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const status = await storage.getCustomStatus(id);
      
      if (!status) {
        return res.status(404).json({ error: "Custom status not found" });
      }
      
      res.json(status);
    } catch (error) {
      console.error("Error fetching custom status:", error);
      res.status(500).json({ error: "Failed to fetch custom status" });
    }
  });

  app.post("/api/custom-statuses", async (req, res) => {
    try {
      const validatedData = schema.insertCustomStatusSchema.parse(req.body);
      const newStatus = await storage.createCustomStatus(validatedData);
      res.status(201).json(newStatus);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      console.error("Error creating custom status:", error);
      res.status(500).json({ error: "Failed to create custom status" });
    }
  });

  app.put("/api/custom-statuses/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      
      const existingStatus = await storage.getCustomStatus(id);
      if (!existingStatus) {
        return res.status(404).json({ error: "Custom status not found" });
      }
      
      const validatedData = schema.insertCustomStatusSchema.partial().parse(req.body);
      const updatedStatus = await storage.updateCustomStatus(id, validatedData);
      res.json(updatedStatus);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      console.error("Error updating custom status:", error);
      res.status(500).json({ error: "Failed to update custom status" });
    }
  });

  app.delete("/api/custom-statuses/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      
      const existingStatus = await storage.getCustomStatus(id);
      if (!existingStatus) {
        return res.status(404).json({ error: "Custom status not found" });
      }
      
      await storage.deleteCustomStatus(id);
      res.json({ message: "Status deleted successfully" });
    } catch (error) {
      console.error("Error deleting custom status:", error);
      res.status(500).json({ error: "Failed to delete custom status" });
    }
  });

  // Discovery field configuration routes
  app.get("/api/discovery-field-configs", async (req, res) => {
    try {
      const configs = await storage.getDiscoveryFieldConfigs();
      res.json(configs);
    } catch (error) {
      console.error("Error fetching discovery field configs:", error);
      res.status(500).json({ message: "Failed to fetch discovery field configs" });
    }
  });

  app.get("/api/discovery-field-configs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const config = await storage.getDiscoveryFieldConfig(id);
      
      if (!config) {
        return res.status(404).json({ message: "Field config not found" });
      }
      
      res.json(config);
    } catch (error) {
      console.error("Error fetching discovery field config:", error);
      res.status(500).json({ message: "Failed to fetch discovery field config" });
    }
  });

  app.post("/api/discovery-field-configs", async (req, res) => {
    try {
      const validatedData = insertDiscoveryFieldConfigSchema.parse(req.body);
      const config = await storage.createDiscoveryFieldConfig(validatedData);
      res.status(201).json(config);
    } catch (error) {
      console.error("Error creating discovery field config:", error);
      res.status(500).json({ message: "Failed to create discovery field config" });
    }
  });

  app.put("/api/discovery-field-configs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const validatedData = insertDiscoveryFieldConfigSchema.partial().parse(req.body);
      const config = await storage.updateDiscoveryFieldConfig(id, validatedData);
      res.json(config);
    } catch (error) {
      console.error("Error updating discovery field config:", error);
      res.status(500).json({ message: "Failed to update discovery field config" });
    }
  });

  app.delete("/api/discovery-field-configs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteDiscoveryFieldConfig(id);
      res.json({ message: "Field config deleted successfully" });
    } catch (error) {
      console.error("Error deleting discovery field config:", error);
      res.status(500).json({ message: "Failed to delete discovery field config" });
    }
  });
  
  // Discovery tabs routes
  app.get("/api/discovery-tabs", async (req, res) => {
    try {
      let tabs = await storage.getDiscoveryTabs();
      
      // Si aucun onglet n'existe, initialiser avec les valeurs par défaut
      if (!tabs || tabs.length === 0) {
        const defaultTabs = [
          { key: "context", label: "Contexte & Objectifs", displayOrder: 1, isActive: true },
          { key: "targets", label: "Cibles & Personas", displayOrder: 2, isActive: true },
          { key: "products", label: "Offre & Produits/Services", displayOrder: 3, isActive: true },
          { key: "branding", label: "Communication & Branding", displayOrder: 4, isActive: true },
          { key: "digital", label: "Site Web / Outils digitaux", displayOrder: 5, isActive: true },
          { key: "marketing", label: "Marketing & Acquisition", displayOrder: 6, isActive: true },
          { key: "organization", label: "Organisation & Process", displayOrder: 7, isActive: true },
          { key: "constraints", label: "Contraintes & Risques", displayOrder: 8, isActive: true },
          { key: "deliverables", label: "Livrables & Suivi", displayOrder: 9, isActive: true },
          { key: "validation", label: "Validation finale", displayOrder: 10, isActive: true }
        ];
        
        // Créer les onglets par défaut
        for (const tab of defaultTabs) {
          await storage.createDiscoveryTab(tab);
        }
        
        // Récupérer les onglets créés
        tabs = await storage.getDiscoveryTabs();
      }
      
      res.json(tabs);
    } catch (error) {
      console.error("Error fetching discovery tabs:", error);
      res.status(500).json({ message: "Failed to fetch discovery tabs" });
    }
  });
  
  app.get("/api/discovery-tabs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const tab = await storage.getDiscoveryTab(id);
      
      if (!tab) {
        return res.status(404).json({ message: "Tab not found" });
      }
      
      res.json(tab);
    } catch (error) {
      console.error("Error fetching discovery tab:", error);
      res.status(500).json({ message: "Failed to fetch discovery tab" });
    }
  });
  
  app.post("/api/discovery-tabs", async (req, res) => {
    try {
      const validatedData = insertDiscoveryTabSchema.parse(req.body);
      const tab = await storage.createDiscoveryTab(validatedData);
      res.status(201).json(tab);
    } catch (error) {
      console.error("Error creating discovery tab:", error);
      res.status(500).json({ message: "Failed to create discovery tab" });
    }
  });
  
  app.put("/api/discovery-tabs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const validatedData = insertDiscoveryTabSchema.partial().parse(req.body);
      const tab = await storage.updateDiscoveryTab(id, validatedData);
      res.json(tab);
    } catch (error) {
      console.error("Error updating discovery tab:", error);
      res.status(500).json({ message: "Failed to update discovery tab" });
    }
  });
  
  app.delete("/api/discovery-tabs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteDiscoveryTab(id);
      res.json({ message: "Tab deleted successfully" });
    } catch (error) {
      console.error("Error deleting discovery tab:", error);
      res.status(500).json({ message: "Failed to delete discovery tab" });
    }
  });
  
  // Onboarding tabs routes
  app.get("/api/onboarding-tabs", async (req, res) => {
    try {
      let tabs = await storage.getOnboardingTabs();
      
      // Si aucun onglet n'existe, initialiser avec les valeurs par défaut
      if (!tabs || tabs.length === 0) {
        const defaultTabs = [
          { key: "launch", label: "Lancement", displayOrder: 1, isActive: true },
          { key: "planning", label: "Planning", displayOrder: 2, isActive: true },
          { key: "risks", label: "Risques", displayOrder: 3, isActive: true }
        ];
        
        // Créer les onglets par défaut
        for (const tab of defaultTabs) {
          await storage.createOnboardingTab(tab);
        }
        
        // Récupérer les onglets créés
        tabs = await storage.getOnboardingTabs();
      }
      
      res.json(tabs);
    } catch (error) {
      console.error("Error fetching onboarding tabs:", error);
      res.status(500).json({ message: "Failed to fetch onboarding tabs" });
    }
  });
  
  app.get("/api/onboarding-tabs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const tab = await storage.getOnboardingTab(id);
      
      if (!tab) {
        return res.status(404).json({ message: "Tab not found" });
      }
      
      res.json(tab);
    } catch (error) {
      console.error("Error fetching onboarding tab:", error);
      res.status(500).json({ message: "Failed to fetch onboarding tab" });
    }
  });
  
  app.post("/api/onboarding-tabs", async (req, res) => {
    try {
      const validatedData = insertOnboardingTabSchema.parse(req.body);
      const tab = await storage.createOnboardingTab(validatedData);
      res.status(201).json(tab);
    } catch (error) {
      console.error("Error creating onboarding tab:", error);
      res.status(500).json({ message: "Failed to create onboarding tab" });
    }
  });
  
  app.put("/api/onboarding-tabs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const validatedData = insertOnboardingTabSchema.partial().parse(req.body);
      const tab = await storage.updateOnboardingTab(id, validatedData);
      res.json(tab);
    } catch (error) {
      console.error("Error updating onboarding tab:", error);
      res.status(500).json({ message: "Failed to update onboarding tab" });
    }
  });
  
  app.delete("/api/onboarding-tabs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteOnboardingTab(id);
      res.json({ message: "Tab deleted successfully" });
    } catch (error) {
      console.error("Error deleting onboarding tab:", error);
      res.status(500).json({ message: "Failed to delete onboarding tab" });
    }
  });
  
  // Onboarding field configuration routes
  app.get("/api/onboarding-field-configs", async (req, res) => {
    try {
      const configs = await storage.getOnboardingFieldConfigs();
      res.json(configs);
    } catch (error) {
      console.error("Error fetching onboarding field configs:", error);
      res.status(500).json({ message: "Failed to fetch onboarding field configs" });
    }
  });

  app.get("/api/onboarding-field-configs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const config = await storage.getOnboardingFieldConfig(id);
      
      if (!config) {
        return res.status(404).json({ message: "Field config not found" });
      }
      
      res.json(config);
    } catch (error) {
      console.error("Error fetching onboarding field config:", error);
      res.status(500).json({ message: "Failed to fetch onboarding field config" });
    }
  });

  app.post("/api/onboarding-field-configs", async (req, res) => {
    try {
      const validatedData = insertOnboardingFieldConfigSchema.parse(req.body);
      const config = await storage.createOnboardingFieldConfig(validatedData);
      res.status(201).json(config);
    } catch (error) {
      console.error("Error creating onboarding field config:", error);
      res.status(500).json({ message: "Failed to create onboarding field config" });
    }
  });

  app.put("/api/onboarding-field-configs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const validatedData = insertOnboardingFieldConfigSchema.partial().parse(req.body);
      const config = await storage.updateOnboardingFieldConfig(id, validatedData);
      res.json(config);
    } catch (error) {
      console.error("Error updating onboarding field config:", error);
      res.status(500).json({ message: "Failed to update onboarding field config" });
    }
  });

  app.delete("/api/onboarding-field-configs/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteOnboardingFieldConfig(id);
      res.json({ message: "Field config deleted successfully" });
    } catch (error) {
      console.error("Error deleting onboarding field config:", error);
      res.status(500).json({ message: "Failed to delete onboarding field config" });
    }
  });

  // (Route dupliquée supprimée - définie plus haut dans le fichier)

  // Route de test pour l'intégration email
  app.post("/api/email/test", async (req, res) => {
    try {
      const { EmailService } = await import("./emailService");
      const result = await EmailService.testEmailIntegration();
      
      if (result.success) {
        res.json({
          success: true,
          message: result.message,
          taskId: result.taskId
        });
      } else {
        res.status(400).json({
          success: false,
          message: result.message
        });
      }
    } catch (error) {
      console.error("Erreur test email:", error);
      res.status(500).json({ 
        success: false,
        message: "Erreur lors du test d'intégration email" 
      });
    }
  });

  // ========== SECURE VAULT / CREDENTIALS ROUTES ==========
  // NOTE: All credentials routes require REAL admin authentication + PIN verification
  
  // Vault PIN verification (additional security layer)
  app.post("/api/vault/verify-pin", async (req: any, res) => {
    try {
      const { pin } = req.body;
      const VAULT_PIN = process.env.VAULT_PIN || "1234"; // Default PIN for development
      
      if (pin === VAULT_PIN) {
        req.session.vaultAccess = true;
        console.log(`[VAULT] PIN verified successfully by user ${req.session.userId || 'anonymous'}`);
        return res.json({ success: true });
      } else {
        console.log(`[VAULT] Failed PIN attempt by user ${req.session.userId || 'anonymous'}`);
        return res.status(401).json({ success: false, message: "Code PIN incorrect" });
      }
    } catch (error) {
      console.error("PIN verification error:", error);
      return res.status(500).json({ message: "Erreur de vérification" });
    }
  });
  
  // Check vault access status
  app.get("/api/vault/access-status", async (req: any, res) => {
    res.json({ hasAccess: req.session.vaultAccess === true });
  });
  
  // Revoke vault access (logout from vault)
  app.post("/api/vault/revoke-access", async (req: any, res) => {
    req.session.vaultAccess = false;
    console.log(`[VAULT] Access revoked for user ${req.session.userId || 'anonymous'}`);
    res.json({ success: true });
  });
  
  // Strict authentication middleware for vault
  const requireVaultAccess = async (req: any, res: any, next: any) => {
    try {
      // Check if user is authenticated
      if (!req.session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      // Verify user exists and is truly admin (from database, not session)
      const user = await storage.getUser(req.session.userId);
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ message: "Access forbidden - Admin only" });
      }
      
      // Additional PIN verification
      if (!req.session.vaultAccess) {
        return res.status(403).json({ message: "Vault PIN required" });
      }
      
      next();
    } catch (error) {
      console.error("Auth check error:", error);
      return res.status(500).json({ message: "Authentication error" });
    }
  };
  
  // Get all credentials (WITHOUT decrypted passwords for security)
  app.get("/api/credentials", requireVaultAccess, async (req: any, res) => {
    try {
      
      const credentials = await db.select().from(schema.credentials).orderBy(desc(schema.credentials.createdAt));
      
      // NEVER send decrypted passwords in list responses
      // Remove encryptedPassword field for security
      const safeCredentials = credentials.map(cred => {
        const { encryptedPassword, ...safeCred } = cred;
        return safeCred;
      });
      
      res.json(safeCredentials);
    } catch (error) {
      console.error("Error fetching credentials:", error);
      res.status(500).json({ message: "Failed to fetch credentials" });
    }
  });

  // Get decrypted password for a single credential (explicit request only)
  app.get("/api/credentials/:id/password", requireVaultAccess, async (req: any, res) => {
    try {
      
      const id = parseInt(req.params.id);
      const [credential] = await db.select().from(schema.credentials).where(eq(schema.credentials.id, id));
      
      if (!credential) {
        return res.status(404).json({ message: "Credential not found" });
      }
      
      // Decrypt password only when explicitly requested
      const decryptedPassword = decryptPassword(credential.encryptedPassword);
      
      // Log access for security audit
      console.log(`[SECURITY AUDIT] User ${req.session.userId} accessed password for credential ${id} (${credential.name}) at ${new Date().toISOString()}`);
      
      res.json({ password: decryptedPassword });
    } catch (error) {
      console.error("Error fetching credential password:", error);
      res.status(500).json({ message: "Failed to fetch credential password" });
    }
  });

  // Create a new credential
  app.post("/api/credentials", requireVaultAccess, async (req: any, res) => {
    try {
      
      const { password, encryptedPassword, ...otherData } = req.body;
      
      // Security: Prevent direct manipulation of encryptedPassword
      if (encryptedPassword) {
        return res.status(400).json({ message: "Cannot set encryptedPassword directly" });
      }
      
      if (!password) {
        return res.status(400).json({ message: "Password is required" });
      }
      
      // Validate data (excluding password which isn't in schema)
      const validatedData = insertCredentialSchema.parse({
        ...otherData,
        encryptedPassword: "placeholder", // Will be replaced
        createdBy: req.session.userId || "admin-user"
      });
      
      // Encrypt the password immediately
      const encrypted = encryptPassword(password);
      
      // Create the credential
      const [credential] = await db.insert(schema.credentials).values({
        ...validatedData,
        encryptedPassword: encrypted
      }).returning();
      
      // Log creation for security audit
      console.log(`[SECURITY AUDIT] User ${req.session.userId} created credential ${credential.id} (${credential.name}) at ${new Date().toISOString()}`);
      
      // NEVER return password in response - client already has it from input
      const { encryptedPassword: _, ...safeCredential } = credential;
      res.status(201).json(safeCredential);
    } catch (error) {
      console.error("Error creating credential:", error);
      res.status(500).json({ message: "Failed to create credential" });
    }
  });

  // Update a credential
  app.put("/api/credentials/:id", requireVaultAccess, async (req: any, res) => {
    try {
      
      const id = parseInt(req.params.id);
      const { password, encryptedPassword, ...otherData } = req.body;
      
      // Security: Prevent direct manipulation of encryptedPassword
      if (encryptedPassword) {
        return res.status(400).json({ message: "Cannot set encryptedPassword directly" });
      }
      
      let updateData: any = { ...otherData };
      
      // If password is provided, encrypt it
      if (password) {
        updateData.encryptedPassword = encryptPassword(password);
      }
      
      const [credential] = await db.update(schema.credentials)
        .set({ ...updateData, updatedAt: new Date() })
        .where(eq(schema.credentials.id, id))
        .returning();
      
      if (!credential) {
        return res.status(404).json({ message: "Credential not found" });
      }
      
      // Log update for security audit
      console.log(`[SECURITY AUDIT] User ${req.session.userId} updated credential ${id} (${credential.name}) at ${new Date().toISOString()}`);
      
      // NEVER return decrypted password - client already has it if they provided it
      const { encryptedPassword: _, ...safeCredential } = credential;
      res.json(safeCredential);
    } catch (error) {
      console.error("Error updating credential:", error);
      res.status(500).json({ message: "Failed to update credential" });
    }
  });

  // Delete a credential
  app.delete("/api/credentials/:id", requireVaultAccess, async (req: any, res) => {
    try {
      
      const id = parseInt(req.params.id);
      
      // Get credential info for audit log before deletion
      const [credential] = await db.select().from(schema.credentials).where(eq(schema.credentials.id, id));
      
      await db.delete(schema.credentials).where(eq(schema.credentials.id, id));
      
      // Log deletion for security audit
      console.log(`[SECURITY AUDIT] User ${req.session.userId} deleted credential ${id} (${credential?.name || 'unknown'}) at ${new Date().toISOString()}`);
      
      res.json({ message: "Credential deleted successfully" });
    } catch (error) {
      console.error("Error deleting credential:", error);
      res.status(500).json({ message: "Failed to delete credential" });
    }
  });

  // ========== TASK DISPLAY PREFERENCES ==========
  
  // Get task display preferences for a user and optional project
  app.get("/api/task-display-preferences", async (req: any, res) => {
    try {
      const userId = req.session.userId || 'admin-user';
      const projectId = safeParseInt(req.query.projectId);
      const viewType = req.query.viewType || 'list';
      
      // First try to find project-specific preferences
      let preferences;
      if (projectId) {
        [preferences] = await db.select()
          .from(schema.taskDisplayPreferences)
          .where(
            eq(schema.taskDisplayPreferences.userId, userId)
          );
        
        // Filter by projectId and viewType
        const allPrefs = await db.select()
          .from(schema.taskDisplayPreferences)
          .where(eq(schema.taskDisplayPreferences.userId, userId));
        
        preferences = allPrefs.find(p => 
          p.projectId === projectId && p.viewType === viewType
        ) || allPrefs.find(p => 
          p.projectId === null && p.viewType === viewType
        );
      } else {
        // Global preferences (no project)
        const allPrefs = await db.select()
          .from(schema.taskDisplayPreferences)
          .where(eq(schema.taskDisplayPreferences.userId, userId));
        
        preferences = allPrefs.find(p => 
          p.projectId === null && p.viewType === viewType
        );
      }
      
      // Return preferences or default values
      if (preferences) {
        res.json(preferences);
      } else {
        res.json({
          id: null,
          userId,
          projectId,
          viewType,
          visibleFields: ['checkbox', 'title', 'priority', 'status', 'assignee', 'dueDate', 'comments', 'files', 'timeTracker'],
          fieldOrder: ['checkbox', 'title', 'priority', 'status', 'assignee', 'dueDate', 'comments', 'files', 'timeTracker'],
        });
      }
    } catch (error) {
      console.error("Error fetching task display preferences:", error);
      res.status(500).json({ message: "Failed to fetch preferences" });
    }
  });
  
  // Save task display preferences
  app.post("/api/task-display-preferences", async (req: any, res) => {
    try {
      const userId = req.session.userId || 'admin-user';
      const { projectId, viewType, visibleFields, fieldOrder } = req.body;
      
      // Check if preferences already exist
      const allPrefs = await db.select()
        .from(schema.taskDisplayPreferences)
        .where(eq(schema.taskDisplayPreferences.userId, userId));
      
      const existingPref = allPrefs.find(p => 
        p.projectId === (projectId || null) && p.viewType === (viewType || 'list')
      );
      
      if (existingPref) {
        // Update existing
        const [updated] = await db.update(schema.taskDisplayPreferences)
          .set({
            visibleFields,
            fieldOrder,
            updatedAt: new Date()
          })
          .where(eq(schema.taskDisplayPreferences.id, existingPref.id))
          .returning();
        
        res.json(updated);
      } else {
        // Create new
        const [created] = await db.insert(schema.taskDisplayPreferences)
          .values({
            userId,
            projectId: projectId || null,
            viewType: viewType || 'list',
            visibleFields,
            fieldOrder
          })
          .returning();
        
        res.json(created);
      }
    } catch (error) {
      console.error("Error saving task display preferences:", error);
      res.status(500).json({ message: "Failed to save preferences" });
    }
  });

  // ============================================
  // WordPress Multi-Sites Manager
  // ============================================
  
  const { wordpressService } = await import("./services/wordpressService");
  
  // Get all WordPress sites (with optional client filter)
  app.get("/api/wordpress-sites", simulateDemoSession, async (req: any, res) => {
    try {
      const clientId = safeParseInt(req.query.clientId) ?? undefined;
      const sites = await wordpressService.getSites(clientId);
      // Don't send application password to client
      const safeSites = sites.map(s => ({ ...s, applicationPassword: s.applicationPassword ? '***' : null }));
      res.json(safeSites);
    } catch (error) {
      console.error("Error fetching WordPress sites:", error);
      res.status(500).json({ message: "Erreur lors de la récupération des sites" });
    }
  });

  // Get single WordPress site
  app.get("/api/wordpress-sites/:id", simulateDemoSession, async (req: any, res) => {
    try {
      const site = await wordpressService.getSiteById(parseInt(req.params.id));
      if (!site) {
        return res.status(404).json({ message: "Site non trouvé" });
      }
      res.json({ ...site, applicationPassword: site.applicationPassword ? '***' : null });
    } catch (error) {
      console.error("Error fetching WordPress site:", error);
      res.status(500).json({ message: "Erreur lors de la récupération du site" });
    }
  });

  // Test WordPress connection
  app.post("/api/wordpress-sites/test-connection", simulateDemoSession, async (req: any, res) => {
    try {
      const { siteUrl, username, applicationPassword } = req.body;
      const result = await wordpressService.testConnection(siteUrl, username, applicationPassword);
      res.json(result);
    } catch (error) {
      console.error("Error testing WordPress connection:", error);
      res.status(500).json({ success: false, message: "Erreur de test de connexion" });
    }
  });

  // Create WordPress site
  app.post("/api/wordpress-sites", simulateDemoSession, async (req: any, res) => {
    try {
      const site = await wordpressService.createSite(req.body);
      res.status(201).json({ ...site, applicationPassword: '***' });
    } catch (error) {
      console.error("Error creating WordPress site:", error);
      res.status(500).json({ message: "Erreur lors de la création du site" });
    }
  });

  // Update WordPress site
  app.put("/api/wordpress-sites/:id", simulateDemoSession, async (req: any, res) => {
    try {
      const site = await wordpressService.updateSite(parseInt(req.params.id), req.body);
      res.json({ ...site, applicationPassword: site.applicationPassword ? '***' : null });
    } catch (error) {
      console.error("Error updating WordPress site:", error);
      res.status(500).json({ message: "Erreur lors de la mise à jour du site" });
    }
  });

  // Delete WordPress site
  app.delete("/api/wordpress-sites/:id", simulateDemoSession, async (req: any, res) => {
    try {
      await wordpressService.deleteSite(parseInt(req.params.id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting WordPress site:", error);
      res.status(500).json({ message: "Erreur lors de la suppression du site" });
    }
  });

  // Sync WordPress site content
  app.post("/api/wordpress-sites/:id/sync", simulateDemoSession, async (req: any, res) => {
    try {
      const result = await wordpressService.syncSiteContent(parseInt(req.params.id));
      res.json(result);
    } catch (error) {
      console.error("Error syncing WordPress site:", error);
      res.status(500).json({ success: false, message: "Erreur de synchronisation" });
    }
  });

  // Get post types for a site
  app.get("/api/wordpress-sites/:id/post-types", simulateDemoSession, async (req: any, res) => {
    try {
      const postTypes = await wordpressService.getPostTypes(parseInt(req.params.id));
      res.json(postTypes);
    } catch (error) {
      console.error("Error fetching post types:", error);
      res.status(500).json({ message: "Erreur lors de la récupération des types de contenu" });
    }
  });

  // Get content for a site
  app.get("/api/wordpress-sites/:id/content", simulateDemoSession, async (req: any, res) => {
    try {
      const postType = req.query.postType as string | undefined;
      const content = await wordpressService.getContent(parseInt(req.params.id), postType);
      res.json(content);
    } catch (error) {
      console.error("Error fetching WordPress content:", error);
      res.status(500).json({ message: "Erreur lors de la récupération du contenu" });
    }
  });

  // Get single content item
  app.get("/api/wordpress-content/:id", simulateDemoSession, async (req: any, res) => {
    try {
      const content = await wordpressService.getContentById(parseInt(req.params.id));
      if (!content) {
        return res.status(404).json({ message: "Contenu non trouvé" });
      }
      res.json(content);
    } catch (error) {
      console.error("Error fetching WordPress content:", error);
      res.status(500).json({ message: "Erreur lors de la récupération du contenu" });
    }
  });

  // Update content ACF fields locally
  app.put("/api/wordpress-content/:id", simulateDemoSession, async (req: any, res) => {
    try {
      const userId = req.session?.userId || 'admin-user';
      const { acfFields } = req.body;
      const result = await wordpressService.updateContent(parseInt(req.params.id), userId, acfFields);
      res.json(result);
    } catch (error) {
      console.error("Error updating WordPress content:", error);
      res.status(500).json({ success: false, message: "Erreur lors de la mise à jour du contenu" });
    }
  });

  // Push content to WordPress
  app.post("/api/wordpress-content/:id/push", simulateDemoSession, async (req: any, res) => {
    try {
      const userId = req.session?.userId || 'admin-user';
      const result = await wordpressService.pushContentToWordPress(parseInt(req.params.id), userId);
      res.json(result);
    } catch (error) {
      console.error("Error pushing content to WordPress:", error);
      res.status(500).json({ success: false, message: "Erreur lors de la publication" });
    }
  });

  // Get content history
  app.get("/api/wordpress-content/:id/history", simulateDemoSession, async (req: any, res) => {
    try {
      const history = await wordpressService.getContentHistory(parseInt(req.params.id));
      res.json(history);
    } catch (error) {
      console.error("Error fetching content history:", error);
      res.status(500).json({ message: "Erreur lors de la récupération de l'historique" });
    }
  });

  // Import ACF schema for a site
  app.post("/api/wordpress-sites/:id/import-acf-schema", simulateDemoSession, async (req: any, res) => {
    try {
      const { schema } = req.body;
      const result = await wordpressService.importAcfSchema(parseInt(req.params.id), schema);
      res.json(result);
    } catch (error) {
      console.error("Error importing ACF schema:", error);
      res.status(500).json({ success: false, message: "Erreur lors de l'importation du schéma ACF" });
    }
  });

  // Get ACF schema for a site
  app.get("/api/wordpress-sites/:id/acf-schema", simulateDemoSession, async (req: any, res) => {
    try {
      const schema = await wordpressService.getAcfSchema(parseInt(req.params.id));
      res.json(schema);
    } catch (error) {
      console.error("Error fetching ACF schema:", error);
      res.status(500).json({ message: "Erreur lors de la récupération du schéma ACF" });
    }
  });

  // Upload media to WordPress site
  app.post("/api/wordpress-sites/:id/upload-media", simulateDemoSession, upload.single('file'), async (req: any, res) => {
    try {
      const siteId = parseInt(req.params.id);
      const file = req.file;
      
      if (!file) {
        return res.status(400).json({ success: false, message: "Aucun fichier fourni" });
      }

      const result = await wordpressService.uploadMedia(siteId, {
        buffer: file.buffer || fs.readFileSync(file.path),
        filename: file.originalname,
        mimetype: file.mimetype,
      });

      // Clean up temp file if exists
      if (file.path) {
        try {
          fs.unlinkSync(file.path);
        } catch (e) {}
      }

      res.json(result);
    } catch (error) {
      console.error("Error uploading media to WordPress:", error);
      res.status(500).json({ success: false, message: "Erreur lors de l'upload du média" });
    }
  });

  // ==================== TASK DOCUMENTS ROUTES ====================
  // Documents locaux attachés aux tâches (alternative à Google Docs)
  
  // Get all documents for a task
  app.get('/api/tasks/:taskId/documents', simulateDemoSession, async (req, res) => {
    try {
      const taskId = parseInt(req.params.taskId);
      const documents = await storage.getTaskDocuments(taskId);
      res.json(documents);
    } catch (error: any) {
      console.error('Error fetching task documents:', error);
      res.status(500).json({ message: error.message });
    }
  });

  // Create a new document for a task
  app.post('/api/tasks/:taskId/documents', simulateDemoSession, async (req: any, res) => {
    try {
      const taskId = parseInt(req.params.taskId);
      const userId = req.user?.claims?.sub || "admin-user";
      const { title, content } = req.body;
      
      if (!title) {
        return res.status(400).json({ message: "Le titre est requis" });
      }
      
      const document = await storage.createTaskDocument({
        title,
        content: content || "",
        taskId,
        createdBy: userId,
      });
      
      res.status(201).json(document);
    } catch (error: any) {
      console.error('Error creating task document:', error);
      res.status(500).json({ message: error.message });
    }
  });

  // Get a single document
  app.get('/api/documents/:id', simulateDemoSession, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const document = await storage.getTaskDocument(id);
      if (!document) {
        return res.status(404).json({ message: "Document non trouvé" });
      }
      res.json(document);
    } catch (error: any) {
      console.error('Error fetching document:', error);
      res.status(500).json({ message: error.message });
    }
  });

  // Update a document
  app.patch('/api/documents/:id', simulateDemoSession, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user?.claims?.sub || "admin-user";
      const { title, content } = req.body;
      
      const document = await storage.updateTaskDocument(id, {
        title,
        content,
        updatedBy: userId,
      });
      
      if (!document) {
        return res.status(404).json({ message: "Document non trouvé" });
      }
      
      res.json(document);
    } catch (error: any) {
      console.error('Error updating document:', error);
      res.status(500).json({ message: error.message });
    }
  });

  app.put('/api/documents/:id', simulateDemoSession, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user?.claims?.sub || "admin-user";
      const { title, content } = req.body;
      
      const document = await storage.updateTaskDocument(id, {
        title,
        content,
        updatedBy: userId,
      });
      
      if (!document) {
        return res.status(404).json({ message: "Document non trouvé" });
      }
      
      res.json(document);
    } catch (error: any) {
      console.error('Error updating document:', error);
      res.status(500).json({ message: error.message });
    }
  });

  // Delete a document
  app.delete('/api/documents/:id', simulateDemoSession, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteTaskDocument(id);
      res.status(204).send();
    } catch (error: any) {
      console.error('Error deleting document:', error);
      res.status(500).json({ message: error.message });
    }
  });

  // Export document as PDF
  app.get('/api/documents/:id/export/pdf', simulateDemoSession, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const document = await storage.getTaskDocument(id);
      if (!document) {
        return res.status(404).json({ message: "Document non trouvé" });
      }

      const PDFDocument = (await import('pdfkit')).default;
      const doc = new PDFDocument({ margin: 50 });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${document.title.replace(/[^a-zA-Z0-9-_]/g, '_')}.pdf"`);

      doc.pipe(res);
      doc.fontSize(20).font('Helvetica-Bold').text(document.title, { align: 'center' });
      doc.moveDown();
      doc.fontSize(10).font('Helvetica').fillColor('#666').text(`Créé le: ${new Date(document.createdAt!).toLocaleDateString('fr-FR')}`);
      doc.moveDown(2);
      doc.fontSize(12).font('Helvetica').fillColor('#000').text(document.content || '', { align: 'left', lineGap: 4 });
      doc.end();
    } catch (error: any) {
      console.error('Error exporting document to PDF:', error);
      res.status(500).json({ message: error.message });
    }
  });

  // Export document as TXT
  app.get('/api/documents/:id/export/txt', simulateDemoSession, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const document = await storage.getTaskDocument(id);
      if (!document) {
        return res.status(404).json({ message: "Document non trouvé" });
      }

      const content = `${document.title}\n${'='.repeat(document.title.length)}\n\nCréé le: ${new Date(document.createdAt!).toLocaleDateString('fr-FR')}\n\n${document.content || ''}`;

      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${document.title.replace(/[^a-zA-Z0-9-_]/g, '_')}.txt"`);
      res.send(content);
    } catch (error: any) {
      console.error('Error exporting document to TXT:', error);
      res.status(500).json({ message: error.message });
    }
  });

  const httpServer = createServer(app);
  
  // Setup WebSocket for batch image collaboration
  const { setupBatchImageWebSocket } = await import("./batchImageWebSocket");
  setupBatchImageWebSocket(httpServer);
  
  return httpServer;
}
