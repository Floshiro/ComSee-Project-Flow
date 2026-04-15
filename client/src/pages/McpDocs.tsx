import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Copy, Check, Zap, Key, Terminal, Bot, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface McpServerInfo {
  name: string;
  version: string;
  description: string;
  protocol: string;
  transport: string;
  authentication: string;
  tools: { name: string; description: string }[];
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button onClick={copy} className="ml-2 text-gray-400 hover:text-gray-600 flex-shrink-0">
      {copied ? <Check size={13} className="text-green-500" /> : <Copy size={13} />}
    </button>
  );
}

function Code({ children, oneLiner = false }: { children: string; oneLiner?: boolean }) {
  return (
    <div className={`relative bg-gray-950 rounded-lg ${oneLiner ? "px-3 py-2" : "p-4"} text-xs font-mono text-green-400 flex items-start gap-2`}>
      <pre className="flex-1 whitespace-pre-wrap break-all">{children}</pre>
      <CopyButton text={children} />
    </div>
  );
}

const host = window.location.origin;

const TOOLS_DETAILS = [
  { name: "list_clients", category: "Clients", perms: "read", desc: "Liste tous les clients de l'agence" },
  { name: "get_client", category: "Clients", perms: "read", desc: "Détails d'un client par ID" },
  { name: "list_spaces", category: "Organisation", perms: "read", desc: "Liste les espaces de travail" },
  { name: "list_projects", category: "Projets", perms: "read", desc: "Liste les projets (filtrable par client, espace, statut)" },
  { name: "get_project", category: "Projets", perms: "read", desc: "Détails d'un projet" },
  { name: "create_project", category: "Projets", perms: "write", desc: "Crée un nouveau projet" },
  { name: "list_tasks", category: "Tâches", perms: "read", desc: "Liste les tâches (filtrable par projet, client, statut, assigné)" },
  { name: "get_task", category: "Tâches", perms: "read", desc: "Détails d'une tâche avec ses commentaires" },
  { name: "create_task", category: "Tâches", perms: "write", desc: "Crée une nouvelle tâche" },
  { name: "update_task", category: "Tâches", perms: "write", desc: "Met à jour une tâche (statut, assigné, priorité…)" },
  { name: "list_seo_keywords", category: "SEO", perms: "read", desc: "Mots-clés SEO d'un client" },
  { name: "create_seo_keyword", category: "SEO", perms: "write", desc: "Ajoute un mot-clé SEO cible" },
  { name: "generate_article_ideas", category: "SEO", perms: "write", desc: "Génère des idées d'articles via IA" },
  { name: "list_seo_articles", category: "SEO", perms: "read", desc: "Liste les articles SEO générés" },
  { name: "get_seo_article", category: "SEO", perms: "read", desc: "Contenu complet d'un article" },
  { name: "list_wp_audits", category: "WP Qualité", perms: "read", desc: "Liste les audits qualité WordPress" },
  { name: "create_wp_audit", category: "WP Qualité", perms: "write", desc: "Crée un nouvel audit WP" },
  { name: "list_backlinks", category: "SEO", perms: "read", desc: "Backlinks suivis pour un client" },
  { name: "list_team", category: "Équipe", perms: "read", desc: "Membres de l'équipe" },
  { name: "search", category: "Global", perms: "read", desc: "Recherche cross-entités (clients, projets, tâches)" },
];

const categories = [...new Set(TOOLS_DETAILS.map(t => t.category))];

const initPayload = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "my-agent", version: "1.0" } } }, null, 2);
const listToolsPayload = JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }, null, 2);
const callToolPayload = JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "list_clients", arguments: {} } }, null, 2);

const curlExample = `curl -X POST ${host}/mcp \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`;

const claudeConfig = JSON.stringify({
  mcpServers: {
    comsee: {
      command: "npx",
      args: ["-y", "@modelcontextprotocol/server-fetch", `${host}/mcp`],
      env: { API_KEY: "YOUR_API_KEY" }
    }
  }
}, null, 2);

const pythonExample = `import requests

MCP_URL = "${host}/mcp"
API_KEY = "YOUR_API_KEY"
headers = {
    "Content-Type": "application/json",
    "Authorization": f"Bearer {API_KEY}"
}

# 1. Initialiser
requests.post(MCP_URL, json={
    "jsonrpc": "2.0", "id": 1, "method": "initialize",
    "params": {"protocolVersion": "2024-11-05", "capabilities": {}, "clientInfo": {"name": "bot", "version": "1"}}
}, headers=headers)

# 2. Lister les tâches d'un projet
r = requests.post(MCP_URL, json={
    "jsonrpc": "2.0", "id": 2, "method": "tools/call",
    "params": {"name": "list_tasks", "arguments": {"projectId": 6, "status": "todo"}}
}, headers=headers)
tasks = r.json()["result"]["content"][0]["text"]
print(tasks)`;

export default function McpDocs() {
  const [activeTab, setActiveTab] = useState<"overview" | "tools" | "examples">("overview");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const { data: serverInfo } = useQuery<McpServerInfo>({
    queryKey: ["/mcp-info"],
    queryFn: async () => {
      const r = await fetch("/mcp");
      return r.json();
    },
    staleTime: 60000,
  });

  const filtered = selectedCategory === "all"
    ? TOOLS_DETAILS
    : TOOLS_DETAILS.filter(t => t.category === selectedCategory);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 bg-violet-100 rounded-xl">
          <Bot className="w-6 h-6 text-violet-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">Agent IA — Serveur MCP</h1>
          <p className="text-sm text-gray-500">Model Context Protocol · Compatible Claude, GPT, n8n, LangChain</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">
            ● Actif
          </Badge>
        </div>
      </div>

      {/* Endpoint banner */}
      <div className="bg-gray-950 rounded-xl p-4 mb-6 flex items-center gap-3">
        <Zap className="text-yellow-400 w-4 h-4 flex-shrink-0" />
        <div className="flex-1">
          <div className="text-xs text-gray-500 mb-1">Endpoint MCP</div>
          <div className="text-sm font-mono text-white">{host}/mcp</div>
        </div>
        <CopyButton text={`${host}/mcp`} />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200 mb-6">
        {(["overview", "tools", "examples"] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px ${
              activeTab === tab
                ? "border-violet-600 text-violet-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            {tab === "overview" ? "Vue d'ensemble" : tab === "tools" ? "Outils" : "Exemples de code"}
          </button>
        ))}
      </div>

      {/* Tab: Overview */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-gray-400 uppercase mb-1">Protocole</div>
              <div className="font-semibold text-gray-800">MCP 2024-11-05</div>
              <div className="text-xs text-gray-500">Streamable HTTP</div>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-gray-400 uppercase mb-1">Outils</div>
              <div className="font-semibold text-gray-800">{TOOLS_DETAILS.length} outils</div>
              <div className="text-xs text-gray-500">Lecture + Écriture</div>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-gray-400 uppercase mb-1">Auth</div>
              <div className="font-semibold text-gray-800">API Key</div>
              <div className="text-xs text-gray-500">Bearer token</div>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h2 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <Key className="w-4 h-4 text-violet-500" /> Étape 1 — Obtenir une clé API
            </h2>
            <p className="text-sm text-gray-600 mb-3">
              Rendez-vous dans <strong>Configuration &gt; Clés API</strong> pour générer une clé avec les permissions <code className="bg-gray-100 px-1 rounded text-xs">read</code> et <code className="bg-gray-100 px-1 rounded text-xs">write</code>.
            </p>
            <a href="/configuration" className="inline-flex items-center gap-1 text-sm text-violet-600 hover:text-violet-800 font-medium">
              Aller dans Configuration <ExternalLink size={12} />
            </a>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h2 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <Terminal className="w-4 h-4 text-violet-500" /> Étape 2 — Appel minimal
            </h2>
            <Code>{curlExample}</Code>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h2 className="font-semibold text-gray-800 mb-4">Flux d'initialisation MCP</h2>
            <div className="space-y-3">
              {[
                { step: "1", label: "initialize", color: "bg-blue-100 text-blue-700", payload: initPayload },
                { step: "2", label: "tools/list", color: "bg-purple-100 text-purple-700", payload: listToolsPayload },
                { step: "3", label: "tools/call", color: "bg-green-100 text-green-700", payload: callToolPayload },
              ].map(s => (
                <div key={s.step} className="flex gap-3">
                  <div className={`w-6 h-6 rounded-full ${s.color} flex items-center justify-center text-xs font-bold flex-shrink-0 mt-2`}>{s.step}</div>
                  <div className="flex-1">
                    <div className="text-xs font-semibold text-gray-600 mb-1">{s.label}</div>
                    <Code>{s.payload}</Code>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Tools */}
      {activeTab === "tools" && (
        <div>
          <div className="flex gap-2 flex-wrap mb-4">
            <button
              onClick={() => setSelectedCategory("all")}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                selectedCategory === "all" ? "bg-violet-600 text-white border-violet-600" : "border-gray-300 text-gray-600 hover:bg-gray-50"
              }`}
            >
              Tous ({TOOLS_DETAILS.length})
            </button>
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                  selectedCategory === cat ? "bg-violet-600 text-white border-violet-600" : "border-gray-300 text-gray-600 hover:bg-gray-50"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {filtered.map(tool => (
              <div key={tool.name} className="bg-white border border-gray-200 rounded-xl px-4 py-3 flex items-center gap-4">
                <code className="text-xs font-mono text-violet-700 bg-violet-50 px-2 py-1 rounded font-semibold min-w-[200px]">
                  {tool.name}
                </code>
                <Badge
                  variant="outline"
                  className={`text-[10px] flex-shrink-0 ${
                    tool.perms === "read"
                      ? "text-blue-600 border-blue-200 bg-blue-50"
                      : "text-orange-600 border-orange-200 bg-orange-50"
                  }`}
                >
                  {tool.perms}
                </Badge>
                <Badge variant="outline" className="text-[10px] text-gray-500 border-gray-200 flex-shrink-0">
                  {tool.category}
                </Badge>
                <span className="text-sm text-gray-600 flex-1">{tool.desc}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Examples */}
      {activeTab === "examples" && (
        <div className="space-y-6">
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h2 className="font-semibold text-gray-800 mb-3">Python (requests)</h2>
            <Code>{pythonExample}</Code>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h2 className="font-semibold text-gray-800 mb-3">Claude Desktop — claude_desktop_config.json</h2>
            <p className="text-sm text-gray-500 mb-3">
              Pour connecter Claude Desktop à ce serveur via le client MCP HTTP officiel :
            </p>
            <Code>{claudeConfig}</Code>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h2 className="font-semibold text-gray-800 mb-3">n8n — HTTP Request node</h2>
            <div className="space-y-2 text-sm text-gray-600">
              <div><strong>URL :</strong> <code className="bg-gray-100 px-1 rounded">{host}/mcp</code></div>
              <div><strong>Méthode :</strong> POST</div>
              <div><strong>Headers :</strong> <code className="bg-gray-100 px-1 rounded">Authorization: Bearer YOUR_API_KEY</code></div>
              <div><strong>Body (JSON) :</strong></div>
              <Code>{callToolPayload}</Code>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h2 className="font-semibold text-gray-800 mb-3">Cas d'usage — Créer une tâche</h2>
            <Code>{JSON.stringify({
              jsonrpc: "2.0", id: 1, method: "tools/call",
              params: {
                name: "create_task",
                arguments: {
                  title: "Optimiser les balises meta — Page Accueil",
                  projectId: 6,
                  priority: "high",
                  status: "todo",
                  assigneeId: "admin-user"
                }
              }
            }, null, 2)}</Code>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h2 className="font-semibold text-gray-800 mb-3">Cas d'usage — Recherche globale</h2>
            <Code>{JSON.stringify({
              jsonrpc: "2.0", id: 1, method: "tools/call",
              params: {
                name: "search",
                arguments: { query: "Casa Nonna", entities: ["clients", "projects", "tasks"] }
              }
            }, null, 2)}</Code>
          </div>
        </div>
      )}
    </div>
  );
}
