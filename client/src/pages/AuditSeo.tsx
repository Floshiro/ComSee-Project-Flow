import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Search, 
  Loader2, 
  ExternalLink,
  TrendingUp,
  BarChart3,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Trash2,
  Edit2,
  Layers,
  FileText,
  LayoutGrid,
  Tags,
  Target,
  Sparkles,
  Lightbulb,
  Wand2,
  ArrowRight,
  Combine,
  FolderOpen,
  FolderClosed,
  Building2,
  ChevronRight,
  ChevronDown,
  ListTree
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import type { SeoAudit, SerpResult } from "@shared/schema";

interface AuditWithResults extends SeoAudit {
  results: SerpResult[];
}

const contentTypeLabels: Record<string, { label: string; color: string }> = {
  blog: { label: "Article de blog", color: "bg-blue-100 text-blue-800" },
  product: { label: "Page produit", color: "bg-green-100 text-green-800" },
  service: { label: "Page service", color: "bg-purple-100 text-purple-800" },
  guide: { label: "Guide/Tutoriel", color: "bg-orange-100 text-orange-800" },
  landing: { label: "Landing page", color: "bg-pink-100 text-pink-800" },
  homepage: { label: "Page d'accueil", color: "bg-gray-100 text-gray-800" },
  category: { label: "Catégorie", color: "bg-yellow-100 text-yellow-800" },
  contact: { label: "Contact", color: "bg-cyan-100 text-cyan-800" },
  article: { label: "Article", color: "bg-indigo-100 text-indigo-800" },
  unknown: { label: "Inconnu", color: "bg-gray-100 text-gray-500" },
};

const contentTagOptions: Record<string, { label: string; color: string }> = {
  faq: { label: "FAQ", color: "bg-amber-100 text-amber-800" },
  maps: { label: "Maps", color: "bg-red-100 text-red-800" },
  gallery: { label: "Galerie", color: "bg-violet-100 text-violet-800" },
  video: { label: "Vidéo", color: "bg-rose-100 text-rose-800" },
  table: { label: "Tableau", color: "bg-emerald-100 text-emerald-800" },
  list: { label: "Listes services", color: "bg-teal-100 text-teal-800" },
  reviews: { label: "Avis", color: "bg-yellow-100 text-yellow-800" },
  prices: { label: "Tarifs", color: "bg-lime-100 text-lime-800" },
  form: { label: "Formulaire", color: "bg-sky-100 text-sky-800" },
  cta: { label: "CTA", color: "bg-fuchsia-100 text-fuchsia-800" },
  testimonials: { label: "Témoignages", color: "bg-orange-100 text-orange-800" },
  infographic: { label: "Infographie", color: "bg-indigo-100 text-indigo-800" },
  reassurance: { label: "Réassurance client", color: "bg-cyan-100 text-cyan-800" },
  articles: { label: "Articles", color: "bg-blue-100 text-blue-800" },
};

function AuditListItem({ audit, isSelected, isChecked, onSelect, onCheck, onDelete, compact, clientName }: {
  audit: SeoAudit;
  isSelected: boolean;
  isChecked: boolean;
  onSelect: () => void;
  onCheck: () => void;
  onDelete: () => void;
  compact?: boolean;
  clientName?: string;
}) {
  return (
    <div
      className={`${compact ? "p-2" : "p-3"} rounded-lg border cursor-pointer transition-colors ${
        isSelected
          ? "bg-primary/10 border-primary"
          : isChecked
          ? "bg-blue-50 dark:bg-blue-950/30 border-blue-300"
          : "hover:bg-muted"
      }`}
      onClick={onSelect}
      data-testid={`audit-item-${audit.id}`}
    >
      <div className="flex items-center gap-2">
        <Checkbox
          checked={isChecked}
          onCheckedChange={onCheck}
          onClick={(e) => e.stopPropagation()}
          disabled={audit.status !== "completed"}
          className="shrink-0"
        />
        <div className="flex-1 min-w-0">
          <p className={`font-medium truncate ${compact ? "text-sm" : ""}`}>{audit.keyword}</p>
          <div className="flex items-center gap-2 mt-0.5">
            {audit.status === "completed" ? (
              <Badge variant="outline" className="text-green-600 text-[10px] px-1.5 py-0">
                <CheckCircle className="h-3 w-3 mr-0.5" />
                Terminé
              </Badge>
            ) : audit.status === "processing" ? (
              <Badge variant="outline" className="text-blue-600 text-[10px] px-1.5 py-0">
                <Loader2 className="h-3 w-3 mr-0.5 animate-spin" />
                En cours
              </Badge>
            ) : audit.status === "failed" ? (
              <Badge variant="outline" className="text-red-600 text-[10px] px-1.5 py-0">
                <AlertCircle className="h-3 w-3 mr-0.5" />
                Échec
              </Badge>
            ) : null}
            {!compact && clientName && (
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                {clientName}
              </Badge>
            )}
            {audit.durationMs && (
              <span className="text-xs text-muted-foreground">
                {(audit.durationMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
        >
          <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
        </Button>
      </div>
    </div>
  );
}

export default function AuditSeo() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [keyword, setKeyword] = useState("");
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [selectedAuditId, setSelectedAuditId] = useState<number | null>(null);
  const [pollingAuditId, setPollingAuditId] = useState<number | null>(null);
  const [filterClientId, setFilterClientId] = useState<number | null>(null);
  const [filterProjectId, setFilterProjectId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<"folders" | "list">("folders");
  const [openFolders, setOpenFolders] = useState<Set<string>>(new Set());
  const [selectedAuditIds, setSelectedAuditIds] = useState<Set<number>>(new Set());
  const [isConsolidating, setIsConsolidating] = useState(false);
  const [consolidatedSummary, setConsolidatedSummary] = useState<any>(null);
  const [showAddResult, setShowAddResult] = useState(false);
  const [newResultTitle, setNewResultTitle] = useState("");
  const [newResultUrl, setNewResultUrl] = useState("");
  const [newResultSnippet, setNewResultSnippet] = useState("");

  const toggleAuditSelection = (auditId: number) => {
    setSelectedAuditIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(auditId)) {
        newSet.delete(auditId);
      } else {
        newSet.add(auditId);
      }
      return newSet;
    });
  };

  const clearSelection = () => {
    setSelectedAuditIds(new Set());
    setConsolidatedSummary(null);
  };

  const { data: clients } = useQuery<{ id: number; name: string }[]>({
    queryKey: ["/api/clients"],
  });

  const { data: projects } = useQuery<{ id: number; name: string; clientId?: number }[]>({
    queryKey: ["/api/projects"],
  });

  const filteredProjects = selectedClientId 
    ? projects?.filter(p => p.clientId === selectedClientId)
    : projects;

  const { data: audits, isLoading: auditsLoading } = useQuery<SeoAudit[]>({
    queryKey: ["/api/audit/list"],
  });

  const filteredAudits = useMemo(() => {
    let result = audits || [];
    if (filterClientId) result = result.filter(a => a.clientId === filterClientId);
    if (filterProjectId) result = result.filter(a => a.projectId === filterProjectId);
    return result;
  }, [audits, filterClientId, filterProjectId]);

  const toggleFolder = (folderId: string) => {
    setOpenFolders(prev => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  };

  const groupedAudits = useMemo(() => {
    if (!filteredAudits?.length) return { clients: [], unassigned: [] };
    const clientMap = new Map<number, { client: { id: number; name: string }; projects: Map<number, { project: { id: number; name: string }; audits: SeoAudit[] }>; noProject: SeoAudit[] }>();
    const unassigned: SeoAudit[] = [];

    for (const audit of filteredAudits) {
      if (!audit.clientId) {
        unassigned.push(audit);
        continue;
      }
      if (!clientMap.has(audit.clientId)) {
        const client = clients?.find(c => c.id === audit.clientId);
        clientMap.set(audit.clientId, {
          client: client || { id: audit.clientId, name: `Client #${audit.clientId}` },
          projects: new Map(),
          noProject: [],
        });
      }
      const clientGroup = clientMap.get(audit.clientId)!;
      if (audit.projectId) {
        if (!clientGroup.projects.has(audit.projectId)) {
          const project = projects?.find(p => p.id === audit.projectId);
          clientGroup.projects.set(audit.projectId, {
            project: project || { id: audit.projectId, name: `Projet #${audit.projectId}` },
            audits: [],
          });
        }
        clientGroup.projects.get(audit.projectId)!.audits.push(audit);
      } else {
        clientGroup.noProject.push(audit);
      }
    }

    return {
      clients: Array.from(clientMap.values()),
      unassigned,
    };
  }, [filteredAudits, clients, projects]);

  const { data: selectedAudit, isLoading: auditLoading } = useQuery<AuditWithResults>({
    queryKey: ["/api/audit", selectedAuditId],
    queryFn: async () => {
      const response = await fetch(`/api/audit/${selectedAuditId}`, {
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Failed to fetch audit");
      }
      return response.json();
    },
    enabled: !!selectedAuditId,
    refetchInterval: pollingAuditId === selectedAuditId ? 2000 : false,
  });

  const runAuditMutation = useMutation({
    mutationFn: async ({ keyword, clientId, projectId }: { keyword: string; clientId?: number | null; projectId?: number | null }) => {
      const response = await apiRequest("POST", "/api/audit/run", { keyword, clientId, projectId });
      return await response.json();
    },
    onSuccess: (data) => {
      toast({ title: "Audit démarré", description: "L'analyse est en cours..." });
      setSelectedAuditId(data.auditId);
      setPollingAuditId(data.auditId);
      queryClient.invalidateQueries({ queryKey: ["/api/audit/list"] });
    },
    onError: (error: Error) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const deleteAuditMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/audit/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Audit supprimé" });
      if (selectedAuditId) setSelectedAuditId(null);
      queryClient.invalidateQueries({ queryKey: ["/api/audit/list"] });
    },
  });

  const updateResultMutation = useMutation({
    mutationFn: async ({ resultId, contentType, contentTags }: { resultId: number; contentType?: string; contentTags?: string[] }) => {
      await apiRequest("PATCH", `/api/audit/result/${resultId}`, { contentType, contentTags });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/audit", selectedAuditId] });
    },
    onError: (error: Error) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const toggleContentTag = (resultId: number, currentTags: string[] | null, tag: string) => {
    const tags = currentTags || [];
    const newTags = tags.includes(tag) 
      ? tags.filter(t => t !== tag)
      : [...tags, tag];
    updateResultMutation.mutate({ resultId, contentTags: newTags });
  };

  const deleteResultMutation = useMutation({
    mutationFn: async (resultId: number) => {
      await apiRequest("DELETE", `/api/audit/result/${resultId}`);
    },
    onSuccess: () => {
      toast({ title: "Résultat supprimé" });
      queryClient.invalidateQueries({ queryKey: ["/api/audit", selectedAuditId] });
    },
    onError: (error: Error) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const addResultMutation = useMutation({
    mutationFn: async (data: { auditId: number; title: string; url: string; snippet?: string }) => {
      const res = await apiRequest("POST", "/api/audit/result", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Résultat ajouté" });
      queryClient.invalidateQueries({ queryKey: ["/api/audit", selectedAuditId] });
      setShowAddResult(false);
      setNewResultTitle("");
      setNewResultUrl("");
      setNewResultSnippet("");
    },
    onError: (error: Error) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const updateAuditMutation = useMutation({
    mutationFn: async ({ auditId, clientId, projectId, comments }: { auditId: number; clientId?: number | null; projectId?: number | null; comments?: string }) => {
      await apiRequest("PATCH", `/api/audit/${auditId}`, { clientId, projectId, comments });
    },
    onSuccess: () => {
      toast({ title: "Audit mis à jour" });
      queryClient.invalidateQueries({ queryKey: ["/api/audit", selectedAuditId] });
      queryClient.invalidateQueries({ queryKey: ["/api/audit/list"] });
    },
    onError: (error: Error) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const generateWireframeMutation = useMutation({
    mutationFn: async (auditId: number) => {
      const response = await apiRequest("POST", "/api/wireframes/generate-from-audit", { auditId });
      return response.json();
    },
    onSuccess: (data) => {
      toast({ title: "Wireframe généré", description: "Ouverture de l'éditeur..." });
      navigate(`/wireframe/${data.id}`);
    },
    onError: (error: Error) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  useEffect(() => {
    if ((selectedAudit?.status === "completed" || selectedAudit?.status === "failed") && pollingAuditId === selectedAuditId) {
      setPollingAuditId(null);
    }
  }, [selectedAudit?.status, pollingAuditId, selectedAuditId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyword.trim()) {
      toast({ title: "Erreur", description: "Entrez un mot-clé", variant: "destructive" });
      return;
    }
    runAuditMutation.mutate({ 
      keyword: keyword.trim(), 
      clientId: selectedClientId, 
      projectId: selectedProjectId 
    });
  };

  const insights = selectedAudit?.summaryInsights as {
    dominantContentTypes?: { type: string; count: number }[];
    averageWordCount?: number;
    averageH2Count?: number;
    commonStructures?: string[];
    recommendations?: string[];
    pageConstructionRecommendations?: {
      suggestedStructure?: string[];
      suggestedSections?: string[];
      suggestedContentTypes?: string[];
      keyDifferentiators?: string[];
      seoTips?: string[];
    };
  } | null;

  const recurringTags = useMemo(() => {
    if (!selectedAudit?.results) return [];
    const tagCounts: Record<string, number> = {};
    selectedAudit.results.forEach((result) => {
      (result.contentTags || []).forEach((tag) => {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      });
    });
    return Object.entries(tagCounts)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);
  }, [selectedAudit?.results]);

  const [localComments, setLocalComments] = useState("");
  const [commentsTimeout, setCommentsTimeout] = useState<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (selectedAudit?.comments !== undefined) {
      setLocalComments(selectedAudit.comments || "");
    }
  }, [selectedAudit?.id, selectedAudit?.comments]);

  const handleCommentsChange = (value: string) => {
    setLocalComments(value);
    if (commentsTimeout) clearTimeout(commentsTimeout);
    const timeout = setTimeout(() => {
      if (selectedAudit) {
        updateAuditMutation.mutate({ auditId: selectedAudit.id, comments: value });
      }
    }, 1000);
    setCommentsTimeout(timeout);
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Audit de Contenu SEO</h1>
          <p className="text-muted-foreground mt-1">
            Analysez les 5 premiers résultats Google pour identifier les récurrences de contenu
          </p>
        </div>
        <Button
          onClick={() => navigate(selectedAudit ? `/content-workflow/${selectedAudit.id}` : "/content-workflow")}
          data-testid="button-start-workflow"
        >
          <ArrowRight className="h-4 w-4 mr-2" />
          Démarrer le Workflow
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Nouveau audit</CardTitle>
              <CardDescription>Entrez un mot-clé pour analyser la SERP</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label>Client (optionnel)</Label>
                  <Select
                    value={selectedClientId?.toString() || "none"}
                    onValueChange={(value) => {
                      setSelectedClientId(value === "none" ? null : parseInt(value));
                      setSelectedProjectId(null);
                    }}
                  >
                    <SelectTrigger data-testid="select-audit-client">
                      <SelectValue placeholder="Sélectionner un client" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Aucun client</SelectItem>
                      {clients?.map((client) => (
                        <SelectItem key={client.id} value={client.id.toString()}>
                          {client.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Projet (optionnel)</Label>
                  <Select
                    value={selectedProjectId?.toString() || "none"}
                    onValueChange={(value) => setSelectedProjectId(value === "none" ? null : parseInt(value))}
                  >
                    <SelectTrigger data-testid="select-audit-project">
                      <SelectValue placeholder="Sélectionner un projet" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Aucun projet</SelectItem>
                      {filteredProjects?.map((project) => (
                        <SelectItem key={project.id} value={project.id.toString()}>
                          {project.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="keyword">Mot-clé</Label>
                  <Input
                    id="keyword"
                    placeholder="ex: agence seo paris"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    disabled={runAuditMutation.isPending}
                    data-testid="input-audit-keyword"
                  />
                </div>
                <Button 
                  type="submit" 
                  className="w-full" 
                  disabled={runAuditMutation.isPending}
                  data-testid="button-run-audit"
                >
                  {runAuditMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Analyse en cours...
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4 mr-2" />
                      Lancer l'audit
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Historique</CardTitle>
                <div className="flex items-center gap-1">
                  <Button
                    variant={viewMode === "folders" ? "default" : "ghost"}
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setViewMode("folders")}
                    title="Vue dossiers"
                  >
                    <ListTree className="h-4 w-4" />
                  </Button>
                  <Button
                    variant={viewMode === "list" ? "default" : "ghost"}
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setViewMode("list")}
                    title="Vue liste"
                  >
                    <FileText className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="flex gap-2 mt-2">
                <Select
                  value={filterClientId?.toString() || "all"}
                  onValueChange={(value) => {
                    setFilterClientId(value === "all" ? null : parseInt(value));
                    setFilterProjectId(null);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Client" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les clients</SelectItem>
                    {clients?.map((client) => (
                      <SelectItem key={client.id} value={client.id.toString()}>
                        {client.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {filterClientId && (
                  <Select
                    value={filterProjectId?.toString() || "all"}
                    onValueChange={(value) => setFilterProjectId(value === "all" ? null : parseInt(value))}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Projet" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tous les projets</SelectItem>
                      {projects?.filter(p => (p as any).clientId === filterClientId)?.map((project) => (
                        <SelectItem key={project.id} value={project.id.toString()}>
                          {project.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-1 max-h-[500px] overflow-y-auto">
              {auditsLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : filteredAudits?.length === 0 ? (
                <p className="text-muted-foreground text-sm">Aucun audit réalisé</p>
              ) : viewMode === "list" ? (
                filteredAudits?.map((audit) => (
                  <AuditListItem
                    key={audit.id}
                    audit={audit}
                    isSelected={selectedAuditId === audit.id}
                    isChecked={selectedAuditIds.has(audit.id)}
                    onSelect={() => setSelectedAuditId(audit.id)}
                    onCheck={() => toggleAuditSelection(audit.id)}
                    onDelete={() => deleteAuditMutation.mutate(audit.id)}
                    clientName={clients?.find(c => c.id === audit.clientId)?.name}
                  />
                ))
              ) : (
                <>
                  {groupedAudits.clients.map((clientGroup) => {
                    const clientFolderId = `client-${clientGroup.client.id}`;
                    const isClientOpen = openFolders.has(clientFolderId);
                    const totalAudits = clientGroup.noProject.length + Array.from(clientGroup.projects.values()).reduce((sum, p) => sum + p.audits.length, 0);
                    return (
                      <div key={clientFolderId} className="mb-1">
                        <button
                          className="flex items-center gap-2 w-full p-2 rounded-md hover:bg-muted transition-colors text-left"
                          onClick={() => toggleFolder(clientFolderId)}
                        >
                          {isClientOpen ? <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" /> : <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />}
                          <Building2 className="h-4 w-4 text-blue-500 shrink-0" />
                          <span className="font-medium text-sm truncate flex-1">{clientGroup.client.name}</span>
                          <Badge variant="secondary" className="text-xs shrink-0">{totalAudits}</Badge>
                        </button>
                        {isClientOpen && (
                          <div className="ml-4 pl-2 border-l border-muted space-y-1 mt-1">
                            {Array.from(clientGroup.projects.values()).map((projectGroup) => {
                              const projFolderId = `project-${projectGroup.project.id}`;
                              const isProjOpen = openFolders.has(projFolderId);
                              return (
                                <div key={projFolderId}>
                                  <button
                                    className="flex items-center gap-2 w-full p-1.5 rounded-md hover:bg-muted transition-colors text-left"
                                    onClick={() => toggleFolder(projFolderId)}
                                  >
                                    {isProjOpen ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
                                    {isProjOpen ? <FolderOpen className="h-4 w-4 text-amber-500 shrink-0" /> : <FolderClosed className="h-4 w-4 text-amber-500 shrink-0" />}
                                    <span className="text-sm truncate flex-1">{projectGroup.project.name}</span>
                                    <Badge variant="outline" className="text-xs shrink-0">{projectGroup.audits.length}</Badge>
                                  </button>
                                  {isProjOpen && (
                                    <div className="ml-5 space-y-1 mt-1">
                                      {projectGroup.audits.map((audit) => (
                                        <AuditListItem
                                          key={audit.id}
                                          audit={audit}
                                          isSelected={selectedAuditId === audit.id}
                                          isChecked={selectedAuditIds.has(audit.id)}
                                          onSelect={() => setSelectedAuditId(audit.id)}
                                          onCheck={() => toggleAuditSelection(audit.id)}
                                          onDelete={() => deleteAuditMutation.mutate(audit.id)}
                                          compact
                                        />
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                            {clientGroup.noProject.length > 0 && (
                              <div>
                                <div className="flex items-center gap-2 p-1.5 text-muted-foreground">
                                  <FileText className="h-3.5 w-3.5 shrink-0" />
                                  <span className="text-xs italic">Sans projet</span>
                                </div>
                                <div className="ml-5 space-y-1">
                                  {clientGroup.noProject.map((audit) => (
                                    <AuditListItem
                                      key={audit.id}
                                      audit={audit}
                                      isSelected={selectedAuditId === audit.id}
                                      isChecked={selectedAuditIds.has(audit.id)}
                                      onSelect={() => setSelectedAuditId(audit.id)}
                                      onCheck={() => toggleAuditSelection(audit.id)}
                                      onDelete={() => deleteAuditMutation.mutate(audit.id)}
                                      compact
                                    />
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {groupedAudits.unassigned.length > 0 && (
                    <div className="mb-1">
                      <button
                        className="flex items-center gap-2 w-full p-2 rounded-md hover:bg-muted transition-colors text-left"
                        onClick={() => toggleFolder("unassigned")}
                      >
                        {openFolders.has("unassigned") ? <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" /> : <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />}
                        <FolderClosed className="h-4 w-4 text-gray-400 shrink-0" />
                        <span className="font-medium text-sm text-muted-foreground flex-1">Non classés</span>
                        <Badge variant="secondary" className="text-xs shrink-0">{groupedAudits.unassigned.length}</Badge>
                      </button>
                      {openFolders.has("unassigned") && (
                        <div className="ml-4 pl-2 border-l border-muted space-y-1 mt-1">
                          {groupedAudits.unassigned.map((audit) => (
                            <AuditListItem
                              key={audit.id}
                              audit={audit}
                              isSelected={selectedAuditId === audit.id}
                              isChecked={selectedAuditIds.has(audit.id)}
                              onSelect={() => setSelectedAuditId(audit.id)}
                              onCheck={() => toggleAuditSelection(audit.id)}
                              onDelete={() => deleteAuditMutation.mutate(audit.id)}
                              compact
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </CardContent>
            
            {/* Bouton pour résumer plusieurs audits */}
            {selectedAuditIds.size >= 2 && (
              <div className="p-4 border-t bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/30 dark:to-purple-950/30">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm">
                    <span className="font-medium text-blue-700 dark:text-blue-300">
                      {selectedAuditIds.size} audits sélectionnés
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={clearSelection}
                    >
                      Annuler
                    </Button>
                    <Button
                      size="sm"
                      className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white"
                      onClick={async () => {
                        setIsConsolidating(true);
                        try {
                          const response = await apiRequest("POST", "/api/audit/consolidate", {
                            auditIds: Array.from(selectedAuditIds)
                          });
                          const data = await response.json();
                          setConsolidatedSummary(data);
                          toast({
                            title: "Résumé généré",
                            description: "Le modèle de page consolidé a été créé avec succès",
                          });
                        } catch (error) {
                          toast({
                            title: "Erreur",
                            description: "Impossible de générer le résumé consolidé",
                            variant: "destructive",
                          });
                        } finally {
                          setIsConsolidating(false);
                        }
                      }}
                      disabled={isConsolidating}
                    >
                      {isConsolidating ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Combine className="h-4 w-4 mr-2" />
                      )}
                      Résumer avec IA
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>

        <div className="lg:col-span-2 space-y-4">
          {/* Consolidated Summary Display */}
          {consolidatedSummary && (
            <Card className="border-2 border-purple-300 dark:border-purple-700 bg-gradient-to-br from-purple-50 to-blue-50 dark:from-purple-950/30 dark:to-blue-950/30">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Combine className="h-5 w-5 text-purple-600" />
                    <CardTitle className="text-purple-800 dark:text-purple-300">
                      Modèle de Page Consolidé
                    </CardTitle>
                  </div>
                  <Button variant="ghost" size="sm" onClick={clearSelection}>
                    ✕
                  </Button>
                </div>
                <CardDescription>
                  Synthèse de {consolidatedSummary.auditsCount} audits • {consolidatedSummary.totalPagesAnalyzed} pages analysées
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Keywords analyzed */}
                <div>
                  <Label className="text-sm font-semibold text-purple-700 dark:text-purple-400">Mots-clés analysés</Label>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {consolidatedSummary.keywords?.map((kw: string, i: number) => (
                      <Badge key={i} variant="secondary" className="bg-purple-100 dark:bg-purple-900/50">
                        {kw}
                      </Badge>
                    ))}
                  </div>
                </div>

                {/* Recurring Tags */}
                <div>
                  <Label className="text-sm font-semibold text-blue-700 dark:text-blue-400">Éléments récurrents</Label>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {consolidatedSummary.recurringTags?.map((tag: any, i: number) => (
                      <Badge 
                        key={i} 
                        variant="outline"
                        className={`${
                          tag.percentage >= 60 
                            ? "bg-green-100 border-green-300 text-green-800" 
                            : tag.percentage >= 40 
                            ? "bg-yellow-100 border-yellow-300 text-yellow-800"
                            : "bg-gray-100 border-gray-300 text-gray-800"
                        }`}
                      >
                        {tag.tag} ({tag.count} - {tag.percentage}%)
                      </Badge>
                    ))}
                  </div>
                </div>

                {/* AI Summary */}
                {consolidatedSummary.aiSummary && (
                  <>
                    {/* Ideal Page Model */}
                    <div className="p-4 bg-white dark:bg-gray-900 rounded-lg border">
                      <Label className="text-sm font-semibold flex items-center gap-2 text-amber-700 dark:text-amber-400">
                        <Sparkles className="h-4 w-4" />
                        Modèle de page idéal
                      </Label>
                      <p className="mt-2 text-sm text-muted-foreground whitespace-pre-wrap">
                        {consolidatedSummary.aiSummary.idealPageModel}
                      </p>
                    </div>

                    {/* Structure Summary */}
                    <div className="p-4 bg-white dark:bg-gray-900 rounded-lg border">
                      <Label className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                        Structure recommandée
                      </Label>
                      <p className="mt-2 text-sm text-muted-foreground">
                        {consolidatedSummary.aiSummary.structureSummary}
                      </p>
                    </div>

                    {/* Prioritized Elements */}
                    <div>
                      <Label className="text-sm font-semibold text-green-700 dark:text-green-400">
                        Éléments prioritaires
                      </Label>
                      <div className="space-y-2 mt-2">
                        {consolidatedSummary.aiSummary.prioritizedElements?.map((el: any, i: number) => (
                          <div key={i} className="flex items-start gap-2 p-2 bg-white dark:bg-gray-900 rounded border">
                            <Badge 
                              variant={el.priority === "haute" ? "default" : el.priority === "moyenne" ? "secondary" : "outline"}
                              className={el.priority === "haute" ? "bg-red-500" : ""}
                            >
                              {el.priority}
                            </Badge>
                            <div className="flex-1">
                              <p className="font-medium text-sm">{el.element}</p>
                              <p className="text-xs text-muted-foreground">{el.reason}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Key Recommendations */}
                    <div>
                      <Label className="text-sm font-semibold text-purple-700 dark:text-purple-400">
                        Recommandations clés
                      </Label>
                      <ul className="mt-2 space-y-1">
                        {consolidatedSummary.aiSummary.keyRecommendations?.map((rec: string, i: number) => (
                          <li key={i} className="flex items-start gap-2 text-sm">
                            <ArrowRight className="h-4 w-4 text-purple-500 mt-0.5 shrink-0" />
                            <span>{rec}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Button to create wireframe from consolidated summary */}
                    <div className="pt-4 border-t">
                      <Button 
                        className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                        onClick={() => {
                          localStorage.setItem('consolidatedWireframeData', JSON.stringify({
                            keywords: consolidatedSummary.keywords,
                            recurringTags: consolidatedSummary.recurringTags,
                            structureRecommendations: consolidatedSummary.structureRecommendations,
                            contentTypes: consolidatedSummary.contentTypes,
                            aiSummary: consolidatedSummary.aiSummary,
                            auditsCount: consolidatedSummary.auditsCount,
                            totalPagesAnalyzed: consolidatedSummary.totalPagesAnalyzed
                          }));
                          navigate('/wireframe?from=consolidated');
                        }}
                      >
                        <LayoutGrid className="h-4 w-4 mr-2" />
                        Construire un Wireframe depuis ce modèle
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {!selectedAuditId && !consolidatedSummary ? (
            <Card className="h-[400px] flex items-center justify-center">
              <div className="text-center text-muted-foreground">
                <Search className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Sélectionnez un audit ou lancez-en un nouveau</p>
              </div>
            </Card>
          ) : auditLoading ? (
            <Card className="p-6">
              <div className="space-y-4">
                <Skeleton className="h-8 w-1/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            </Card>
          ) : selectedAudit?.status === "processing" ? (
            <Card className="p-6">
              <div className="text-center space-y-4">
                <Loader2 className="h-12 w-12 mx-auto animate-spin text-primary" />
                <div>
                  <h3 className="text-lg font-semibold">Analyse en cours...</h3>
                  <p className="text-muted-foreground">
                    Récupération des 5 premiers résultats Google pour "{selectedAudit.keyword}"
                  </p>
                </div>
                <Progress value={33} className="w-full max-w-xs mx-auto" />
              </div>
            </Card>
          ) : selectedAudit?.status === "failed" ? (
            <Card className="p-6">
              <div className="text-center space-y-4">
                <AlertCircle className="h-12 w-12 mx-auto text-red-500" />
                <div>
                  <h3 className="text-lg font-semibold">Échec de l'audit</h3>
                  <p className="text-muted-foreground">
                    Une erreur s'est produite lors de l'analyse. Vérifiez que la clé API Serper est configurée.
                  </p>
                </div>
                <Button onClick={() => runAuditMutation.mutate({ 
                  keyword: selectedAudit.keyword, 
                  clientId: selectedAudit.clientId, 
                  projectId: selectedAudit.projectId 
                })}>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Réessayer
                </Button>
              </div>
            </Card>
          ) : selectedAudit?.status === "completed" ? (
            <>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">Attribution</CardTitle>
                  <CardDescription>Attribuer cet audit à un client et/ou projet</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Client</Label>
                      <Select
                        value={selectedAudit.clientId?.toString() || "none"}
                        onValueChange={(value) => {
                          const newClientId = value === "none" ? null : parseInt(value);
                          updateAuditMutation.mutate({ 
                            auditId: selectedAudit.id, 
                            clientId: newClientId,
                            projectId: newClientId !== selectedAudit.clientId ? null : selectedAudit.projectId
                          });
                        }}
                      >
                        <SelectTrigger data-testid="select-edit-audit-client">
                          <SelectValue placeholder="Sélectionner un client" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Aucun client</SelectItem>
                          {clients?.map((client) => (
                            <SelectItem key={client.id} value={client.id.toString()}>
                              {client.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Projet</Label>
                      <Select
                        value={selectedAudit.projectId?.toString() || "none"}
                        onValueChange={(value) => {
                          updateAuditMutation.mutate({ 
                            auditId: selectedAudit.id, 
                            projectId: value === "none" ? null : parseInt(value)
                          });
                        }}
                      >
                        <SelectTrigger data-testid="select-edit-audit-project">
                          <SelectValue placeholder="Sélectionner un projet" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Aucun projet</SelectItem>
                          {(selectedAudit.clientId 
                            ? projects?.filter(p => p.clientId === selectedAudit.clientId)
                            : projects
                          )?.map((project) => (
                            <SelectItem key={project.id} value={project.id.toString()}>
                              {project.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    Éléments récurrents
                  </CardTitle>
                  <CardDescription>
                    Basé sur les tags attribués aux résultats SERP
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {recurringTags.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {recurringTags.map(({ tag, count }) => {
                        const tagInfo = contentTagOptions[tag];
                        const totalResults = selectedAudit.results?.length || 1;
                        const percentage = Math.round((count / totalResults) * 100);
                        return (
                          <Badge 
                            key={tag} 
                            className={`${tagInfo?.color || "bg-gray-100 text-gray-800"}`}
                          >
                            {tagInfo?.label || tag} ({count}/{totalResults} - {percentage}%)
                          </Badge>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Aucun tag attribué. Cliquez sur les tags dans les résultats SERP pour les marquer.
                    </p>
                  )}

                  <div className="space-y-2 pt-4 border-t">
                    <Label htmlFor="audit-comments">Commentaires</Label>
                    <Textarea
                      id="audit-comments"
                      placeholder="Ajoutez vos notes et observations sur cet audit..."
                      value={localComments}
                      onChange={(e) => setLocalComments(e.target.value)}
                      rows={4}
                      data-testid="textarea-audit-comments"
                    />
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted-foreground">
                        N'oubliez pas de sauvegarder vos commentaires
                      </p>
                      <Button
                        size="sm"
                        className="bg-green-600 hover:bg-green-700 text-white"
                        onClick={() => {
                          if (selectedAudit) {
                            updateAuditMutation.mutate({ auditId: selectedAudit.id, comments: localComments });
                          }
                        }}
                        disabled={updateAuditMutation.isPending}
                        data-testid="button-save-comments"
                      >
                        {updateAuditMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : null}
                        Sauvegarder
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {insights?.pageConstructionRecommendations && (
                <Accordion type="multiple" className="space-y-2">
                  <AccordionItem value="page-construction" className="border border-blue-200 dark:border-blue-800 rounded-lg px-4">
                      <AccordionTrigger className="hover:no-underline">
                        <div className="flex flex-col items-start gap-1">
                          <div className="flex items-center gap-2 text-base font-semibold">
                            <Layers className="h-5 w-5 text-blue-600" />
                            Construction de Page Recommandée
                          </div>
                          <span className="text-xs text-muted-foreground font-normal">
                            Analyse IA des 5 premiers résultats pour "{selectedAudit?.keyword}"
                          </span>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="space-y-6 pt-2">
                        {insights.pageConstructionRecommendations.suggestedStructure && 
                         insights.pageConstructionRecommendations.suggestedStructure.length > 0 && (
                          <div>
                            <p className="text-sm font-semibold mb-2 flex items-center gap-2">
                              <FileText className="h-4 w-4" />
                              Structure H1/H2/H3 suggérée:
                            </p>
                            <ul className="space-y-1 ml-4">
                              {insights.pageConstructionRecommendations.suggestedStructure.map((item, i) => (
                                <li key={i} className="text-sm text-muted-foreground list-disc">
                                  {item}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {insights.pageConstructionRecommendations.suggestedSections && 
                         insights.pageConstructionRecommendations.suggestedSections.length > 0 && (
                          <div>
                            <p className="text-sm font-semibold mb-2 flex items-center gap-2">
                              <LayoutGrid className="h-4 w-4" />
                              Sections à inclure:
                            </p>
                            <ul className="space-y-1 ml-4">
                              {insights.pageConstructionRecommendations.suggestedSections.map((item, i) => (
                                <li key={i} className="text-sm text-muted-foreground list-disc">
                                  {item}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {insights.pageConstructionRecommendations.suggestedContentTypes && 
                         insights.pageConstructionRecommendations.suggestedContentTypes.length > 0 && (
                          <div>
                            <p className="text-sm font-semibold mb-2 flex items-center gap-2">
                              <Tags className="h-4 w-4" />
                              Types de contenu à mixer:
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {insights.pageConstructionRecommendations.suggestedContentTypes.map((type, i) => (
                                <Badge key={i} variant="secondary" className="text-xs">
                                  {type}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}

                        {insights.pageConstructionRecommendations.keyDifferentiators && 
                         insights.pageConstructionRecommendations.keyDifferentiators.length > 0 && (
                          <div>
                            <p className="text-sm font-semibold mb-2 flex items-center gap-2">
                              <Target className="h-4 w-4" />
                              Comment se différencier:
                            </p>
                            <ul className="space-y-1">
                              {insights.pageConstructionRecommendations.keyDifferentiators.map((item, i) => (
                                <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                                  <Sparkles className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
                                  {item}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {insights.pageConstructionRecommendations.seoTips && 
                         insights.pageConstructionRecommendations.seoTips.length > 0 && (
                          <div>
                            <p className="text-sm font-semibold mb-2 flex items-center gap-2">
                              <Lightbulb className="h-4 w-4" />
                              Conseils SEO techniques:
                            </p>
                            <ul className="space-y-1">
                              {insights.pageConstructionRecommendations.seoTips.map((tip, i) => (
                                <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                                  <CheckCircle className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                                  {tip}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="pt-4 border-t mt-4">
                          <Button
                            onClick={() => selectedAudit && generateWireframeMutation.mutate(selectedAudit.id)}
                            disabled={generateWireframeMutation.isPending}
                            className="w-full"
                            data-testid="button-generate-wireframe"
                          >
                            {generateWireframeMutation.isPending ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Génération en cours...
                              </>
                            ) : (
                              <>
                                <Wand2 className="h-4 w-4 mr-2" />
                                Générer un Wireframe avec l'IA
                              </>
                            )}
                          </Button>
                          <p className="text-xs text-muted-foreground mt-2 text-center">
                            L'IA va créer un wireframe modifiable basé sur ces recommandations
                          </p>
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                </Accordion>
              )}

              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <BarChart3 className="h-5 w-5" />
                        Résultats SERP
                      </CardTitle>
                      <CardDescription>
                        Les résultats pour "{selectedAudit.keyword}"
                      </CardDescription>
                    </div>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => setShowAddResult(!showAddResult)}
                    >
                      {showAddResult ? "Annuler" : "+ Ajouter"}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {showAddResult && (
                    <div className="mb-4 p-4 border rounded-lg bg-muted/30 space-y-3">
                      <h4 className="font-medium">Ajouter un résultat manuellement</h4>
                      <div className="space-y-2">
                        <div>
                          <Label>Titre *</Label>
                          <Input 
                            value={newResultTitle}
                            onChange={(e) => setNewResultTitle(e.target.value)}
                            placeholder="Titre de la page"
                          />
                        </div>
                        <div>
                          <Label>URL *</Label>
                          <Input 
                            value={newResultUrl}
                            onChange={(e) => setNewResultUrl(e.target.value)}
                            placeholder="https://..."
                          />
                        </div>
                        <div>
                          <Label>Description (optionnel)</Label>
                          <Textarea 
                            value={newResultSnippet}
                            onChange={(e) => setNewResultSnippet(e.target.value)}
                            placeholder="Description ou extrait..."
                            rows={2}
                          />
                        </div>
                        <Button 
                          onClick={() => addResultMutation.mutate({
                            auditId: selectedAudit.id,
                            title: newResultTitle,
                            url: newResultUrl,
                            snippet: newResultSnippet
                          })}
                          disabled={!newResultTitle || !newResultUrl || addResultMutation.isPending}
                        >
                          {addResultMutation.isPending ? "Ajout..." : "Ajouter le résultat"}
                        </Button>
                      </div>
                    </div>
                  )}
                  <div className="space-y-4">
                    {selectedAudit.results?.map((result) => (
                      <div 
                        key={result.id} 
                        className="p-4 border rounded-lg space-y-3"
                        data-testid={`serp-result-${result.rank}`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-2">
                              <Badge variant="outline" className="text-xs">
                                #{result.rank}
                              </Badge>
                              <Select
                                value={result.contentType || "unknown"}
                                onValueChange={(value) => 
                                  updateResultMutation.mutate({ resultId: result.id, contentType: value })
                                }
                              >
                                <SelectTrigger className="h-7 w-[160px] text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {Object.entries(contentTypeLabels).map(([key, { label }]) => (
                                    <SelectItem key={key} value={key} className="text-xs">
                                      {label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <h4 className="font-medium text-sm line-clamp-2">{result.title}</h4>
                            <a 
                              href={result.url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="text-xs text-blue-600 hover:underline flex items-center gap-1 mt-1"
                            >
                              {result.domain}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => deleteResultMutation.mutate(result.id)}
                            disabled={deleteResultMutation.isPending}
                            data-testid={`delete-result-${result.rank}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>

                        {result.snippet && (
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {result.snippet}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-1 pt-2 border-t">
                          {Object.entries(contentTagOptions).map(([key, { label, color }]) => {
                            const isSelected = (result.contentTags || []).includes(key);
                            return (
                              <Badge
                                key={key}
                                variant={isSelected ? "default" : "outline"}
                                className={`text-xs cursor-pointer transition-all ${isSelected ? color : "hover:bg-muted"}`}
                                onClick={() => toggleContentTag(result.id, result.contentTags, key)}
                              >
                                {label}
                              </Badge>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
