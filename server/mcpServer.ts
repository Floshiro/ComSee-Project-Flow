/**
 * MCP Server (Model Context Protocol) — Streamable HTTP Transport
 * Compatible avec : Claude Desktop, OpenClaw, n8n, LangChain, toute librairie MCP
 *
 * Authentification : Clé API via header Authorization: Bearer <key>
 * Endpoint : POST /mcp  (initialisation + appels d'outils)
 *
 * Outils disponibles :
 *  - list_clients, get_client
 *  - list_tasks, get_task, create_task, update_task
 *  - list_projects, get_project, create_project
 *  - list_seo_articles, get_seo_article, create_seo_article
 *  - list_seo_keywords, create_seo_keyword, generate_article_ideas, approve_article_idea
 *  - list_wp_audits, create_wp_audit
 *  - list_spaces
 *  - search (cross-entity search)
 */

import { Router, type Request, type Response } from "express";
import { db } from "./db";
import { validateApiKey } from "./apiKeysRoutes";
import * as schema from "@shared/schema";
import { eq, desc, ilike, or, and } from "drizzle-orm";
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
  id: string | number;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

// ─── Tool definitions ─────────────────────────────────────────────────────────

const TOOLS: McpTool[] = [
  {
    name: "list_clients",
    description: "Liste tous les clients de l'agence",
    inputSchema: {
      type: "object",
      properties: {
        search: { type: "string", description: "Filtre par nom de client (optionnel)" },
      },
    },
  },
  {
    name: "get_client",
    description: "Récupère les détails d'un client par son ID",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "number", description: "ID du client" },
      },
      required: ["id"],
    },
  },
  {
    name: "list_projects",
    description: "Liste les projets, optionnellement filtrés par client ou espace",
    inputSchema: {
      type: "object",
      properties: {
        clientId: { type: "number", description: "Filtrer par client ID" },
        spaceId: { type: "number", description: "Filtrer par espace ID" },
        status: { type: "string", description: "Filtrer par statut (active, completed, archived)" },
      },
    },
  },
  {
    name: "get_project",
    description: "Récupère les détails d'un projet",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "number", description: "ID du projet" },
      },
      required: ["id"],
    },
  },
  {
    name: "create_project",
    description: "Crée un nouveau projet",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Nom du projet" },
        description: { type: "string", description: "Description" },
        spaceId: { type: "number", description: "ID de l'espace parent" },
        clientId: { type: "number", description: "ID du client associé" },
        status: { type: "string", enum: ["active", "completed", "archived"], description: "Statut" },
        color: { type: "string", description: "Couleur hex (#FF0000)" },
      },
      required: ["name", "spaceId"],
    },
  },
  {
    name: "list_tasks",
    description: "Liste les tâches, filtrable par projet ou client",
    inputSchema: {
      type: "object",
      properties: {
        projectId: { type: "number", description: "Filtrer par projet" },
        clientId: { type: "number", description: "Filtrer par client" },
        status: { type: "string", description: "Filtrer par statut (todo, in_progress, done, etc.)" },
        assigneeId: { type: "string", description: "Filtrer par assigné (user ID)" },
        limit: { type: "number", description: "Nombre max de résultats (défaut 50)" },
      },
    },
  },
  {
    name: "get_task",
    description: "Récupère les détails d'une tâche avec ses commentaires",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "number", description: "ID de la tâche" },
      },
      required: ["id"],
    },
  },
  {
    name: "create_task",
    description: "Crée une nouvelle tâche dans un projet",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Titre de la tâche" },
        description: { type: "string", description: "Description" },
        projectId: { type: "number", description: "ID du projet" },
        clientId: { type: "number", description: "ID du client" },
        status: { type: "string", description: "Statut (todo, in_progress, done)" },
        priority: { type: "string", enum: ["low", "medium", "high", "urgent"], description: "Priorité" },
        assigneeId: { type: "string", description: "ID de l'utilisateur assigné" },
        dueDate: { type: "string", description: "Date d'échéance ISO 8601" },
      },
      required: ["title", "projectId"],
    },
  },
  {
    name: "update_task",
    description: "Met à jour une tâche existante (statut, priorité, assigné, etc.)",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "number", description: "ID de la tâche" },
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
    name: "list_spaces",
    description: "Liste tous les espaces de travail",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "list_seo_keywords",
    description: "Liste les mots-clés SEO d'un client",
    inputSchema: {
      type: "object",
      properties: {
        clientId: { type: "number", description: "ID du client (requis)" },
      },
      required: ["clientId"],
    },
  },
  {
    name: "create_seo_keyword",
    description: "Ajoute un mot-clé SEO cible pour un client",
    inputSchema: {
      type: "object",
      properties: {
        clientId: { type: "number", description: "ID du client" },
        keyword: { type: "string", description: "Mot-clé cible" },
        volume: { type: "number", description: "Volume de recherche mensuel estimé" },
        difficulty: { type: "number", description: "Difficulté 0-100" },
      },
      required: ["clientId", "keyword"],
    },
  },
  {
    name: "generate_article_ideas",
    description: "Génère des idées d'articles via IA à partir d'un mot-clé SEO",
    inputSchema: {
      type: "object",
      properties: {
        keywordId: { type: "number", description: "ID du mot-clé (obtenu via list_seo_keywords)" },
      },
      required: ["keywordId"],
    },
  },
  {
    name: "list_seo_articles",
    description: "Liste les articles SEO générés, filtrables par client",
    inputSchema: {
      type: "object",
      properties: {
        clientId: { type: "number", description: "Filtrer par client (optionnel)" },
        status: { type: "string", description: "Filtrer par statut (draft, published, etc.)" },
        limit: { type: "number", description: "Nombre max de résultats (défaut 20)" },
      },
    },
  },
  {
    name: "get_seo_article",
    description: "Récupère le contenu complet d'un article SEO",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "number", description: "ID de l'article" },
      },
      required: ["id"],
    },
  },
  {
    name: "list_wp_audits",
    description: "Liste les audits qualité WordPress, filtrables par client",
    inputSchema: {
      type: "object",
      properties: {
        clientId: { type: "number", description: "Filtrer par client" },
      },
    },
  },
  {
    name: "create_wp_audit",
    description: "Crée un nouvel audit qualité WordPress pour un client",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Nom de l'audit" },
        clientId: { type: "number", description: "ID du client" },
        status: { type: "string", enum: ["en_cours", "terminé", "archivé"], description: "Statut initial" },
      },
      required: ["name"],
    },
  },
  {
    name: "list_backlinks",
    description: "Liste les backlinks suivis pour un client",
    inputSchema: {
      type: "object",
      properties: {
        clientId: { type: "number", description: "ID du client (requis)" },
      },
      required: ["clientId"],
    },
  },
  {
    name: "search",
    description: "Recherche globale cross-entités (clients, projets, tâches) par mot-clé",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Terme de recherche" },
        entities: {
          type: "array",
          items: { type: "string", enum: ["clients", "projects", "tasks"] },
          description: "Entités à chercher (défaut: toutes)",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "list_team",
    description: "Liste les membres de l'équipe",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
];

// ─── Tool handlers ────────────────────────────────────────────────────────────

async function handleTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  switch (name) {

    // ── Clients ──
    case "list_clients": {
      const clients = await storage.getClients();
      if (args.search && typeof args.search === "string") {
        const q = args.search.toLowerCase();
        return clients.filter(c => c.name.toLowerCase().includes(q));
      }
      return clients;
    }

    case "get_client": {
      const clients = await storage.getClients();
      const client = clients.find(c => c.id === args.id);
      if (!client) throw new Error(`Client ${args.id} introuvable`);
      return client;
    }

    // ── Spaces ──
    case "list_spaces": {
      return await storage.getSpaces();
    }

    // ── Projects ──
    case "list_projects": {
      let projects = await storage.getProjects();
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
      const project = await storage.createProject({
        name: args.name as string,
        description: (args.description as string) || "",
        spaceId: args.spaceId as number,
        clientId: (args.clientId as number) || null,
        status: (args.status as string) || "active",
        color: (args.color as string) || "#3B82F6",
        ownerId: "mcp-agent",
      });
      return project;
    }

    // ── Tasks ──
    case "list_tasks": {
      const limit = (args.limit as number) || 50;
      let tasks: schema.Task[];
      if (args.projectId) {
        tasks = await storage.getTasksByProject(args.projectId as number);
      } else {
        tasks = (await storage.getTasks()) as schema.Task[];
      }
      if (args.clientId) tasks = tasks.filter(t => t.clientId === args.clientId);
      if (args.status) tasks = tasks.filter(t => t.status === args.status);
      if (args.assigneeId) tasks = tasks.filter(t => t.assigneeId === args.assigneeId);
      return tasks.slice(0, limit);
    }

    case "get_task": {
      const task = await storage.getTask(args.id as number);
      if (!task) throw new Error(`Tâche ${args.id} introuvable`);
      const comments = await storage.getCommentsByTask(args.id as number);
      return { ...task, comments };
    }

    case "create_task": {
      const task = await storage.createTask({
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
      return task;
    }

    case "update_task": {
      const { id, ...updates } = args;
      const existing = await storage.getTask(id as number);
      if (!existing) throw new Error(`Tâche ${id} introuvable`);
      const updated: Partial<schema.Task> = {};
      if (updates.title !== undefined) updated.title = updates.title as string;
      if (updates.description !== undefined) updated.description = updates.description as string;
      if (updates.status !== undefined) updated.status = updates.status as string;
      if (updates.priority !== undefined) updated.priority = updates.priority as string;
      if (updates.assigneeId !== undefined) updated.assigneeId = updates.assigneeId as string;
      if (updates.completed !== undefined) updated.completed = updates.completed as boolean;
      if (updates.dueDate !== undefined) updated.dueDate = new Date(updates.dueDate as string);
      const task = await storage.updateTask(id as number, updated);
      return task;
    }

    // ── SEO Keywords ──
    case "list_seo_keywords": {
      const rows = await db
        .select()
        .from(schema.seoKeywords)
        .where(eq(schema.seoKeywords.clientId, args.clientId as number))
        .orderBy(desc(schema.seoKeywords.createdAt));
      return rows;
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

    case "generate_article_ideas": {
      const response = await fetch(
        `http://localhost:5000/api/seo/ideas/generate/${args.keywordId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-mcp-internal": "1" },
        }
      );
      if (!response.ok) {
        const err = await response.text();
        throw new Error(`Erreur génération idées: ${err}`);
      }
      return await response.json();
    }

    // ── SEO Articles ──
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

    // ── WP Audits ──
    case "list_wp_audits": {
      const rows = args.clientId
        ? await db
            .select()
            .from(schema.wpQualityAudits)
            .where(eq(schema.wpQualityAudits.clientId, args.clientId as number))
            .orderBy(desc(schema.wpQualityAudits.createdAt))
        : await db
            .select()
            .from(schema.wpQualityAudits)
            .orderBy(desc(schema.wpQualityAudits.createdAt));
      // Omit heavy checkData JSON from list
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

    // ── Backlinks ──
    case "list_backlinks": {
      const rows = await db
        .select()
        .from(schema.backlinks)
        .where(eq(schema.backlinks.clientId, args.clientId as number))
        .orderBy(desc(schema.backlinks.createdAt));
      return rows;
    }

    // ── Team ──
    case "list_team": {
      return await storage.getUsers();
    }

    // ── Search ──
    case "search": {
      const q = args.query as string;
      const entities = (args.entities as string[]) || ["clients", "projects", "tasks"];
      const results: Record<string, unknown[]> = {};

      if (entities.includes("clients")) {
        const all = await storage.getClients();
        results.clients = all.filter(c =>
          c.name.toLowerCase().includes(q.toLowerCase())
        );
      }

      if (entities.includes("projects")) {
        const all = await storage.getProjects();
        results.projects = all.filter(p =>
          p.name.toLowerCase().includes(q.toLowerCase()) ||
          (p.description || "").toLowerCase().includes(q.toLowerCase())
        );
      }

      if (entities.includes("tasks")) {
        const all = (await storage.getTasks()) as schema.Task[];
        results.tasks = all
          .filter(t =>
            t.title.toLowerCase().includes(q.toLowerCase()) ||
            (t.description || "").toLowerCase().includes(q.toLowerCase())
          )
          .slice(0, 30);
      }

      return results;
    }

    default:
      throw new Error(`Outil inconnu : ${name}`);
  }
}

// ─── MCP HTTP handler ─────────────────────────────────────────────────────────

router.post("/", async (req: Request, res: Response) => {
  // ── Auth via API key ──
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
    });
  }

  const authResult = await validateApiKey(rawKey);
  if (!authResult.valid) {
    return res.status(401).json({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32001, message: "Clé API invalide ou expirée" },
    });
  }

  const mcpReq = req.body as McpRequest;

  if (mcpReq.jsonrpc !== "2.0") {
    return res.status(400).json({
      jsonrpc: "2.0",
      id: mcpReq.id ?? null,
      error: { code: -32600, message: "jsonrpc doit être '2.0'" },
    });
  }

  // ── Route methods ──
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

    const response: McpResponse = { jsonrpc: "2.0", id: mcpReq.id, result };
    return res.json(response);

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

// ── Discovery endpoint (GET /mcp) — returns server info ──
router.get("/", async (req: Request, res: Response) => {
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
