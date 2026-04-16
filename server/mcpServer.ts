/**
 * MCP Server (Model Context Protocol) — Streamable HTTP Transport
 * Compatible avec : Claude Desktop, OpenClaw, n8n, LangChain, toute librairie MCP
 *
 * Authentification : Clé API via header Authorization: Bearer <key>
 * Endpoint : POST /mcp  (JSON-RPC 2.0)
 */

import { Router, type Request, type Response } from "express";
import { db } from "./db";
import { validateApiKey } from "./apiKeysRoutes";
import * as schema from "@shared/schema";
import { eq, desc } from "drizzle-orm";
import { storage } from "./storage";

const router = Router();

// ─── MCP Protocol types ───────────────────────────────────────────────────────

interface McpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

interface McpRequest {
  jsonrpc: "2.0";
  id: string | number;
  method: string;
  params?: Record<string, unknown>;
}

interface McpResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

// ─── Tool catalogue ───────────────────────────────────────────────────────────

const TOOLS: McpTool[] = [
  {
    name: "list_clients",
    description: "Liste tous les clients de l'agence",
    inputSchema: {
      type: "object",
      properties: {
        search: { type: "string", description: "Filtre par nom (optionnel)" },
      },
    },
  },
  {
    name: "get_client",
    description: "Récupère les détails d'un client par son ID",
    inputSchema: {
      type: "object",
      properties: { id: { type: "number" } },
      required: ["id"],
    },
  },
  {
    name: "list_spaces",
    description: "Liste tous les espaces de travail",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "list_projects",
    description: "Liste les projets (filtrable par client, espace, statut)",
    inputSchema: {
      type: "object",
      properties: {
        clientId: { type: "number" },
        spaceId: { type: "number" },
        status: { type: "string", description: "active | completed | archived" },
      },
    },
  },
  {
    name: "get_project",
    description: "Récupère les détails d'un projet",
    inputSchema: {
      type: "object",
      properties: { id: { type: "number" } },
      required: ["id"],
    },
  },
  {
    name: "create_project",
    description: "Crée un nouveau projet",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        description: { type: "string" },
        spaceId: { type: "number" },
        clientId: { type: "number" },
        status: { type: "string", enum: ["active", "completed", "archived"] },
        color: { type: "string" },
      },
      required: ["name", "spaceId"],
    },
  },
  {
    name: "list_tasks",
    description: "Liste les tâches d'un projet (projectId requis)",
    inputSchema: {
      type: "object",
      properties: {
        projectId: { type: "number", description: "ID du projet (requis)" },
        status: { type: "string" },
        assigneeId: { type: "string" },
        limit: { type: "number", description: "Max résultats (défaut 50)" },
      },
      required: ["projectId"],
    },
  },
  {
    name: "get_task",
    description: "Récupère les détails d'une tâche avec ses commentaires",
    inputSchema: {
      type: "object",
      properties: { id: { type: "number" } },
      required: ["id"],
    },
  },
  {
    name: "create_task",
    description: "Crée une nouvelle tâche dans un projet",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        description: { type: "string" },
        projectId: { type: "number" },
        clientId: { type: "number" },
        status: { type: "string", description: "todo | in_progress | done" },
        priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
        assigneeId: { type: "string" },
        dueDate: { type: "string", description: "ISO 8601" },
      },
      required: ["title", "projectId"],
    },
  },
  {
    name: "update_task",
    description: "Met à jour une tâche (statut, priorité, assigné, etc.)",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "number" },
        title: { type: "string" },
        description: { type: "string" },
        status: { type: "string" },
        priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
        assigneeId: { type: "string" },
        dueDate: { type: "string" },
        completed: { type: "boolean" },
      },
      required: ["id"],
    },
  },
  {
    name: "list_seo_keywords",
    description: "Liste les mots-clés SEO d'un client",
    inputSchema: {
      type: "object",
      properties: { clientId: { type: "number" } },
      required: ["clientId"],
    },
  },
  {
    name: "create_seo_keyword",
    description: "Ajoute un mot-clé SEO cible pour un client",
    inputSchema: {
      type: "object",
      properties: {
        clientId: { type: "number" },
        keyword: { type: "string" },
        volume: { type: "number" },
        difficulty: { type: "number" },
      },
      required: ["clientId", "keyword"],
    },
  },
  {
    name: "list_seo_articles",
    description: "Liste les articles SEO générés (filtrable par client)",
    inputSchema: {
      type: "object",
      properties: {
        clientId: { type: "number" },
        status: { type: "string" },
        limit: { type: "number" },
      },
    },
  },
  {
    name: "get_seo_article",
    description: "Récupère le contenu complet d'un article SEO",
    inputSchema: {
      type: "object",
      properties: { id: { type: "number" } },
      required: ["id"],
    },
  },
  {
    name: "list_wp_audits",
    description: "Liste les audits qualité WordPress (filtrable par client)",
    inputSchema: {
      type: "object",
      properties: { clientId: { type: "number" } },
    },
  },
  {
    name: "create_wp_audit",
    description: "Crée un nouvel audit qualité WordPress",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        clientId: { type: "number" },
        status: { type: "string", enum: ["en_cours", "terminé", "archivé"] },
      },
      required: ["name"],
    },
  },
  {
    name: "list_backlinks",
    description: "Liste les backlinks suivis pour un client",
    inputSchema: {
      type: "object",
      properties: { clientId: { type: "number" } },
      required: ["clientId"],
    },
  },
  {
    name: "list_team",
    description: "Liste les membres de l'équipe",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "search",
    description: "Recherche globale dans les clients, projets par mot-clé",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        entities: {
          type: "array",
          items: { type: "string", enum: ["clients", "projects"] },
          description: "Entités à chercher (défaut: toutes)",
        },
      },
      required: ["query"],
    },
  },
];

// ─── Tool handlers ────────────────────────────────────────────────────────────

const MCP_USER = "admin-user";
const IS_ADMIN = true;

async function handleTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  switch (name) {

    case "list_clients": {
      const clients = await storage.getClients(MCP_USER, IS_ADMIN);
      if (args.search && typeof args.search === "string") {
        const q = args.search.toLowerCase();
        return clients.filter(c => c.name.toLowerCase().includes(q));
      }
      return clients;
    }

    case "get_client": {
      const client = await storage.getClient(args.id as number);
      if (!client) throw new Error(`Client ${args.id} introuvable`);
      return client;
    }

    case "list_spaces": {
      return await storage.getSpaces(MCP_USER, IS_ADMIN);
    }

    case "list_projects": {
      let projects = await storage.getProjects(MCP_USER, IS_ADMIN);
      if (args.clientId) projects = projects.filter(p => p.clientId === args.clientId);
      if (args.spaceId) projects = projects.filter(p => p.spaceId === args.spaceId);
      if (args.status) projects = projects.filter(p => p.status === args.status);
      return projects;
    }

    case "get_project": {
      const project = await storage.getProject(args.id as number);
      if (!project) throw new Error(`Projet ${args.id} introuvable`);
      return project;
    }

    case "create_project": {
      return await storage.createProject({
        name: args.name as string,
        description: (args.description as string) || "",
        spaceId: args.spaceId as number,
        clientId: (args.clientId as number) || null,
        status: (args.status as string) || "active",
        color: (args.color as string) || "#3B82F6",
        ownerId: MCP_USER,
      });
    }

    case "list_tasks": {
      const limit = (args.limit as number) || 50;
      let tasks = await storage.getTasks(args.projectId as number);
      if (args.status) tasks = tasks.filter(t => t.status === args.status);
      if (args.assigneeId) tasks = tasks.filter(t => t.assigneeId === args.assigneeId);
      return tasks.slice(0, limit);
    }

    case "get_task": {
      const task = await storage.getTask(args.id as number);
      if (!task) throw new Error(`Tâche ${args.id} introuvable`);
      const comments = await storage.getComments("task", args.id as number);
      return { ...task, comments };
    }

    case "create_task": {
      return await storage.createTask({
        title: args.title as string,
        description: (args.description as string) || null,
        projectId: args.projectId as number,
        clientId: (args.clientId as number) || null,
        status: (args.status as string) || "todo",
        priority: (args.priority as string) || "medium",
        assigneeId: (args.assigneeId as string) || null,
        dueDate: args.dueDate ? new Date(args.dueDate as string) : null,
        completed: false,
        position: 0,
      });
    }

    case "update_task": {
      const { id, ...updates } = args;
      const existing = await storage.getTask(id as number);
      if (!existing) throw new Error(`Tâche ${id} introuvable`);
      const updated: Record<string, unknown> = {};
      if (updates.title !== undefined) updated.title = updates.title;
      if (updates.description !== undefined) updated.description = updates.description;
      if (updates.status !== undefined) updated.status = updates.status;
      if (updates.priority !== undefined) updated.priority = updates.priority;
      if (updates.assigneeId !== undefined) updated.assigneeId = updates.assigneeId;
      if (updates.completed !== undefined) updated.completed = updates.completed;
      if (updates.dueDate !== undefined) updated.dueDate = new Date(updates.dueDate as string);
      return await storage.updateTask(id as number, updated as any);
    }

    case "list_seo_keywords": {
      return await db
        .select()
        .from(schema.seoKeywords)
        .where(eq(schema.seoKeywords.clientId, args.clientId as number))
        .orderBy(desc(schema.seoKeywords.createdAt));
    }

    case "create_seo_keyword": {
      const [row] = await db
        .insert(schema.seoKeywords)
        .values({
          clientId: args.clientId as number,
          keyword: args.keyword as string,
          volume: (args.volume as number) || null,
          difficulty: (args.difficulty as number) || null,
        })
        .returning();
      return row;
    }

    case "list_seo_articles": {
      const limit = (args.limit as number) || 20;
      let rows: schema.SeoArticle[];
      if (args.clientId) {
        rows = await db
          .select()
          .from(schema.seoArticles)
          .where(eq(schema.seoArticles.clientId, args.clientId as number))
          .orderBy(desc(schema.seoArticles.createdAt))
          .limit(limit);
      } else {
        rows = await db
          .select()
          .from(schema.seoArticles)
          .orderBy(desc(schema.seoArticles.createdAt))
          .limit(limit);
      }
      if (args.status) rows = rows.filter(a => a.status === args.status);
      // Omit full HTML content from list to save tokens
      return rows.map(({ content, ...rest }) => rest);
    }

    case "get_seo_article": {
      const [row] = await db
        .select()
        .from(schema.seoArticles)
        .where(eq(schema.seoArticles.id, args.id as number));
      if (!row) throw new Error(`Article ${args.id} introuvable`);
      return row;
    }

    case "list_wp_audits": {
      const rows = args.clientId
        ? await db.select().from(schema.wpQualityAudits)
            .where(eq(schema.wpQualityAudits.clientId, args.clientId as number))
            .orderBy(desc(schema.wpQualityAudits.createdAt))
        : await db.select().from(schema.wpQualityAudits)
            .orderBy(desc(schema.wpQualityAudits.createdAt));
      return rows.map(({ checkData, ...rest }) => rest);
    }

    case "create_wp_audit": {
      const [row] = await db
        .insert(schema.wpQualityAudits)
        .values({
          name: args.name as string,
          clientId: (args.clientId as number) || null,
          status: (args.status as string) || "en_cours",
          checkData: { header: {}, footer: {}, pages: {} },
          pages: [],
        })
        .returning();
      return row;
    }

    case "list_backlinks": {
      return await db
        .select()
        .from(schema.backlinks)
        .where(eq(schema.backlinks.clientId, args.clientId as number))
        .orderBy(desc(schema.backlinks.createdAt));
    }

    case "list_team": {
      return await db
        .select({
          id: schema.users.id,
          firstName: schema.users.firstName,
          lastName: schema.users.lastName,
          email: schema.users.email,
          role: schema.users.role,
        })
        .from(schema.users)
        .orderBy(schema.users.firstName);
    }

    case "search": {
      const q = (args.query as string).toLowerCase();
      const entities = (args.entities as string[]) || ["clients", "projects"];
      const results: Record<string, unknown[]> = {};

      if (entities.includes("clients")) {
        const all = await storage.getClients(MCP_USER, IS_ADMIN);
        results.clients = all.filter(c => c.name.toLowerCase().includes(q));
      }

      if (entities.includes("projects")) {
        const all = await storage.getProjects(MCP_USER, IS_ADMIN);
        results.projects = all.filter(p =>
          p.name.toLowerCase().includes(q) ||
          (p.description || "").toLowerCase().includes(q)
        );
      }

      return results;
    }

    default:
      throw new Error(`Outil inconnu : ${name}`);
  }
}

// ─── MCP HTTP POST handler ────────────────────────────────────────────────────

router.post("/", async (req: Request, res: Response) => {
  // Auth
  const authHeader = req.headers.authorization;
  const apiKeyHeader = req.headers["x-api-key"] as string | undefined;
  let rawKey: string | undefined;

  if (authHeader?.startsWith("Bearer ")) rawKey = authHeader.substring(7);
  else if (apiKeyHeader) rawKey = apiKeyHeader;

  if (!rawKey) {
    return res.status(401).json({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32001, message: "Clé API requise (Authorization: Bearer <key>)" },
    } satisfies McpResponse);
  }

  const authResult = await validateApiKey(rawKey);
  if (!authResult.valid) {
    return res.status(401).json({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32001, message: "Clé API invalide ou expirée" },
    } satisfies McpResponse);
  }

  const mcpReq = req.body as McpRequest;

  if (mcpReq.jsonrpc !== "2.0") {
    return res.status(400).json({
      jsonrpc: "2.0",
      id: mcpReq?.id ?? null,
      error: { code: -32600, message: "jsonrpc doit être '2.0'" },
    } satisfies McpResponse);
  }

  try {
    let result: unknown;

    switch (mcpReq.method) {
      case "initialize": {
        result = {
          protocolVersion: "2024-11-05",
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "comsee-mcp", version: "1.0.0" },
          instructions:
            "Serveur MCP de l'agence Comsee. Accès aux clients, projets, tâches, articles SEO, audits WP et backlinks. Toutes les données sont réelles.",
        };
        break;
      }

      case "tools/list": {
        result = { tools: TOOLS };
        break;
      }

      case "tools/call": {
        const params = mcpReq.params as { name: string; arguments?: Record<string, unknown> };
        if (!params?.name) {
          return res.json({
            jsonrpc: "2.0",
            id: mcpReq.id,
            error: { code: -32602, message: "tools/call requiert 'name'" },
          } satisfies McpResponse);
        }
        const toolResult = await handleTool(params.name, params.arguments || {});
        result = {
          content: [{ type: "text", text: JSON.stringify(toolResult, null, 2) }],
          isError: false,
        };
        break;
      }

      case "ping": {
        result = {};
        break;
      }

      default: {
        return res.json({
          jsonrpc: "2.0",
          id: mcpReq.id,
          error: { code: -32601, message: `Méthode inconnue : ${mcpReq.method}` },
        } satisfies McpResponse);
      }
    }

    return res.json({ jsonrpc: "2.0", id: mcpReq.id, result } satisfies McpResponse);

  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    console.error("[MCP] Error:", err);
    return res.json({
      jsonrpc: "2.0",
      id: mcpReq.id,
      error: { code: -32603, message },
    } satisfies McpResponse);
  }
});

// ─── Discovery (GET /mcp) ─────────────────────────────────────────────────────

router.get("/", (_req: Request, res: Response) => {
  res.json({
    name: "comsee-mcp",
    version: "1.0.0",
    description: "Serveur MCP de l'agence Comsee — accès complet aux données agence",
    protocol: "MCP 2024-11-05",
    transport: "HTTP POST /mcp",
    authentication: "Bearer token (clé API générée dans Configuration > Clés API)",
    tools: TOOLS.map(t => ({ name: t.name, description: t.description })),
  });
});

export default router;
