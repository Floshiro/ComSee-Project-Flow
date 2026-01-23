import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { 
  Search, 
  Loader2, 
  FileText,
  Target,
  Sparkles,
  Layers,
  BarChart3,
  PenTool,
  Map,
  Download,
  ChevronRight,
  ChevronLeft,
  Plus,
  Trash2,
  Upload,
  Brain,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  CheckSquare,
  Square,
  Wand2,
  Network,
  Menu,
  GripVertical,
  ChevronDown,
  ChevronUp,
  FolderTree,
  ArrowLeft,
  ArrowRight,
  Edit,
  Settings,
  Home,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface Project {
  id: number;
  name: string;
  clientId?: number;
}

interface SeoKeyword {
  id: number;
  projectId: number;
  phrase: string;
  normalized?: string;
  source?: string;
  language?: string;
  geo?: string;
  manualVolume?: number;
  manualDifficulty?: number;
  selected?: boolean;
  selectedFor?: string;
  assignedPage?: string;
  pageType?: string;
  isActive: boolean;
  metrics?: {
    volume?: number;
    difficulty?: number;
    cpc?: string;
  };
  intent?: {
    intent: string;
    confidence?: string;
  };
}

interface AIKeywordSuggestion {
  selectedIds: number[];
  reasoning: string;
  suggestedStructure: Array<{ category: string; keywords: number[] }>;
}

interface AIPageAssignment {
  assignments: Array<{ keywordId: number; assignedPage: string; pageType: string }>;
  pages: Array<{ name: string; type: string; description: string }>;
  reasoning: string;
}

interface KeywordCluster {
  id: number;
  projectId: number;
  name: string;
  description?: string;
  canonicalUrl?: string;
  pageType?: string;
  primaryIntent?: string;
  keywords?: any[];
}

interface SiteMenuPage {
  id: number;
  projectId: number;
  name: string;
  slug?: string;
  pageType?: string;
  parentId?: number | null;
  sortOrder: number;
  keywords: number[];
  metaTitle?: string;
  metaDescription?: string;
  isActive: boolean;
  depth: number;
  children?: SiteMenuPage[];
}

interface RoadmapItem {
  id: number;
  projectId: number;
  clusterId?: number;
  title: string;
  description?: string;
  effort?: string;
  impact?: string;
  status?: string;
  cluster?: KeywordCluster;
}

interface SeoBrief {
  id: number;
  projectId: number;
  offer?: string;
  uvp?: string;
  audience?: string;
  constraints?: string;
  geoTargets?: string[];
  languages?: string[];
  competitors?: string[];
  notes?: string;
  status?: string;
}

// Single step - Keywords only
const STEPS = [
  { id: 0, name: "Mots-clés", icon: Search, description: "Gestion des mots-clés" },
];

const INTENT_COLORS: Record<string, string> = {
  informational: "bg-blue-100 text-blue-800",
  navigational: "bg-gray-100 text-gray-800",
  commercial: "bg-yellow-100 text-yellow-800",
  transactional: "bg-green-100 text-green-800",
};

interface StrategyProject {
  id: number;
  name: string;
  description: string | null;
  clientId: number | null;
  projectId: number | null;
  status: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

interface Project {
  id: number;
  name: string;
}

export default function KeywordStrategy() {
  const { toast } = useToast();
  const [, params] = useRoute("/keyword-strategy/:projectId");
  const projectId = params?.projectId ? parseInt(params.projectId) : null;
  
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(projectId);
  const [currentStep, setCurrentStep] = useState(0);
  const [newKeyword, setNewKeyword] = useState("");
  const [bulkKeywords, setBulkKeywords] = useState("");
  const [newProjectName, setNewProjectName] = useState("");
  const [linkedProjectId, setLinkedProjectId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState("keywords");
  const [aiContext, setAiContext] = useState("");
  const [aiSuggestions, setAiSuggestions] = useState<AIKeywordSuggestion | null>(null);
  const [pageContext, setPageContext] = useState("");
  const [pageAssignments, setPageAssignments] = useState<AIPageAssignment | null>(null);
  const [editingKeywordId, setEditingKeywordId] = useState<number | null>(null);
  const [editingPageName, setEditingPageName] = useState("");
  const [editingPageType, setEditingPageType] = useState("");
  const [briefData, setBriefData] = useState({
    offer: "",
    uvp: "",
    audience: "",
    constraints: "",
    geoTargets: [] as string[],
    languages: ["fr"] as string[],
    competitors: [] as string[],
    notes: "",
  });

  // Fetch strategy projects (dedicated to keyword strategy)
  const { data: strategyProjects, isLoading: strategyProjectsLoading, refetch: refetchProjects } = useQuery<StrategyProject[]>({
    queryKey: ["/api/keyword-strategy/projects"],
  });

  // Fetch regular projects for linking
  const { data: regularProjects } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Create new strategy project
  const createProjectMutation = useMutation({
    mutationFn: async (data: { name: string; projectId?: number | null }) => {
      const response = await apiRequest("POST", "/api/keyword-strategy/projects", data);
      return response.json();
    },
    onSuccess: (project) => {
      toast({ title: "Stratégie créée" });
      setNewProjectName("");
      setLinkedProjectId(null);
      refetchProjects();
      setSelectedProjectId(project.id);
    },
    onError: () => {
      toast({ title: "Erreur", variant: "destructive" });
    },
  });

  const { data: pipelineState } = useQuery({
    queryKey: ["/api/keyword-strategy/projects", selectedProjectId, "pipeline-state"],
    enabled: !!selectedProjectId,
  });

  const { data: brief, isLoading: briefLoading } = useQuery<SeoBrief | null>({
    queryKey: ["/api/keyword-strategy/projects", selectedProjectId, "brief"],
    enabled: !!selectedProjectId,
  });

  const { data: keywords, isLoading: keywordsLoading, refetch: refetchKeywords } = useQuery<SeoKeyword[]>({
    queryKey: ["/api/keyword-strategy/projects", selectedProjectId, "keywords"],
    queryFn: async () => {
      const res = await fetch(`/api/keyword-strategy/projects/${selectedProjectId}/keywords`);
      if (!res.ok) throw new Error("Failed to fetch keywords");
      return res.json();
    },
    enabled: !!selectedProjectId,
  });

  const { data: clusters, isLoading: clustersLoading, refetch: refetchClusters } = useQuery<KeywordCluster[]>({
    queryKey: ["/api/keyword-strategy/projects", selectedProjectId, "clusters"],
    enabled: !!selectedProjectId,
  });

  const { data: roadmap, isLoading: roadmapLoading, refetch: refetchRoadmap } = useQuery<RoadmapItem[]>({
    queryKey: ["/api/keyword-strategy/projects", selectedProjectId, "roadmap"],
    enabled: !!selectedProjectId,
  });

  useEffect(() => {
    if (brief) {
      setBriefData({
        offer: brief.offer || "",
        uvp: brief.uvp || "",
        audience: brief.audience || "",
        constraints: brief.constraints || "",
        geoTargets: brief.geoTargets || [],
        languages: brief.languages || ["fr"],
        competitors: brief.competitors || [],
        notes: brief.notes || "",
      });
    }
  }, [brief]);

  const saveBriefMutation = useMutation({
    mutationFn: async (data: typeof briefData) => {
      const endpoint = brief?.id 
        ? `/api/keyword-strategy/projects/${selectedProjectId}/brief`
        : `/api/keyword-strategy/projects/${selectedProjectId}/brief`;
      const method = brief?.id ? "PUT" : "POST";
      const response = await apiRequest(method, endpoint, data);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Brief sauvegardé" });
      queryClient.invalidateQueries({ queryKey: ["/api/keyword-strategy/projects", selectedProjectId, "brief"] });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de sauvegarder le brief", variant: "destructive" });
    },
  });

  const addKeywordMutation = useMutation({
    mutationFn: async (phrase: string) => {
      const response = await apiRequest("POST", `/api/keyword-strategy/projects/${selectedProjectId}/keywords`, {
        phrase,
        source: "manual",
      });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Mot-clé ajouté" });
      setNewKeyword("");
      refetchKeywords();
    },
    onError: () => {
      toast({ title: "Erreur", variant: "destructive" });
    },
  });

  const bulkAddKeywordsMutation = useMutation({
    mutationFn: async (keywordsText: string) => {
      const phrases = keywordsText.split("\n").map(k => k.trim()).filter(k => k);
      const response = await apiRequest("POST", `/api/keyword-strategy/projects/${selectedProjectId}/keywords/bulk`, {
        keywords: phrases.map(phrase => ({ phrase, source: "bulk-import" })),
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({ title: `${data.count} mots-clés ajoutés` });
      setBulkKeywords("");
      refetchKeywords();
    },
    onError: () => {
      toast({ title: "Erreur", variant: "destructive" });
    },
  });

  const importMangoolsMutation = useMutation({
    mutationFn: async (csvData: any[]) => {
      const response = await apiRequest("POST", `/api/keyword-strategy/projects/${selectedProjectId}/keywords/import-mangools`, {
        data: csvData,
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({ 
        title: "Import Mangools réussi", 
        description: `${data.count} mots-clés importés avec ${data.metricsCount} métriques` 
      });
      refetchKeywords();
    },
    onError: () => {
      toast({ title: "Erreur d'import", variant: "destructive" });
    },
  });

  const handleMangoolsFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const lines = text.split("\n");
      const headers = lines[0].split(/[,;\t]/).map(h => h.trim().replace(/"/g, ""));
      
      const data = lines.slice(1)
        .filter(line => line.trim())
        .map(line => {
          const values = line.split(/[,;\t]/).map(v => v.trim().replace(/"/g, ""));
          const row: Record<string, string> = {};
          headers.forEach((header, index) => {
            row[header] = values[index] || "";
          });
          return row;
        });
      
      if (data.length > 0) {
        importMangoolsMutation.mutate(data);
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  };

  const deleteKeywordMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/keyword-strategy/projects/${selectedProjectId}/keywords/${id}`);
    },
    onSuccess: () => {
      refetchKeywords();
    },
  });

  // Toggle keyword selection for architecture
  const toggleSelectionMutation = useMutation({
    mutationFn: async (keywordId: number) => {
      const response = await apiRequest("PUT", `/api/keyword-strategy/projects/${selectedProjectId}/keywords/${keywordId}/toggle-selection`, {
        selectedFor: 'architecture'
      });
      return response.json();
    },
    onSuccess: () => {
      refetchKeywords();
    },
    onError: () => {
      toast({ title: "Erreur de sélection", variant: "destructive" });
    },
  });

  // Batch select keywords
  const batchSelectMutation = useMutation({
    mutationFn: async ({ keywordIds, selected }: { keywordIds: number[]; selected: boolean }) => {
      const response = await apiRequest("PUT", `/api/keyword-strategy/projects/${selectedProjectId}/keywords/batch-selection`, {
        keywordIds,
        selected,
        selectedFor: 'architecture'
      });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Sélection mise à jour" });
      refetchKeywords();
    },
    onError: () => {
      toast({ title: "Erreur de sélection en lot", variant: "destructive" });
    },
  });

  // AI keyword suggestions
  const aiSuggestMutation = useMutation({
    mutationFn: async (context: string) => {
      const response = await apiRequest("POST", `/api/keyword-strategy/projects/${selectedProjectId}/ai-suggest-keywords`, {
        context,
        goal: 'site_architecture'
      });
      return response.json();
    },
    onSuccess: (data: AIKeywordSuggestion) => {
      setAiSuggestions(data);
      toast({ title: "Suggestions IA générées" });
    },
    onError: () => {
      toast({ title: "Erreur IA", variant: "destructive" });
    },
  });

  // Apply AI suggestions
  const applyAiSuggestionsMutation = useMutation({
    mutationFn: async (selectedIds: number[]) => {
      const response = await apiRequest("PUT", `/api/keyword-strategy/projects/${selectedProjectId}/keywords/batch-selection`, {
        keywordIds: selectedIds,
        selected: true,
        selectedFor: 'architecture'
      });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Suggestions appliquées" });
      refetchKeywords();
      setAiSuggestions(null);
    },
    onError: () => {
      toast({ title: "Erreur lors de l'application des suggestions", variant: "destructive" });
    },
  });

  // AI suggest page assignments
  const aiAssignPagesMutation = useMutation({
    mutationFn: async (context: string) => {
      const response = await apiRequest("POST", `/api/keyword-strategy/projects/${selectedProjectId}/ai-assign-pages`, { context });
      return response.json();
    },
    onSuccess: (data: AIPageAssignment) => {
      setPageAssignments(data);
      toast({ title: `${data.pages.length} pages suggérées` });
    },
    onError: () => {
      toast({ title: "Erreur IA", variant: "destructive" });
    },
  });

  // Apply AI page assignments
  const applyPageAssignmentsMutation = useMutation({
    mutationFn: async (assignments: Array<{ keywordId: number; assignedPage: string; pageType: string }>) => {
      const response = await apiRequest("PUT", `/api/keyword-strategy/projects/${selectedProjectId}/keywords/batch-assign-pages`, { 
        assignments: assignments.map(a => ({ keywordId: a.keywordId, assignedPage: a.assignedPage, pageType: a.pageType }))
      });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Pages attribuées" });
      refetchKeywords();
      setPageAssignments(null);
    },
    onError: () => {
      toast({ title: "Erreur d'attribution", variant: "destructive" });
    },
  });

  // Assign single page
  const assignPageMutation = useMutation({
    mutationFn: async ({ keywordId, assignedPage, pageType }: { keywordId: number; assignedPage: string; pageType: string }) => {
      const response = await apiRequest("PUT", `/api/keyword-strategy/projects/${selectedProjectId}/keywords/${keywordId}/assign-page`, { 
        assignedPage, pageType 
      });
      return response.json();
    },
    onSuccess: () => {
      refetchKeywords();
      setEditingKeywordId(null);
      setEditingPageName("");
      setEditingPageType("");
    },
    onError: () => {
      toast({ title: "Erreur d'attribution", variant: "destructive" });
    },
  });

  const classifyIntentsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/keyword-strategy/projects/${selectedProjectId}/classify-intents`);
      return response.json();
    },
    onSuccess: (data) => {
      toast({ title: `${data.classified} intentions classifiées` });
      refetchKeywords();
    },
    onError: () => {
      toast({ title: "Erreur", variant: "destructive" });
    },
  });

  const autoClusterMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/keyword-strategy/projects/${selectedProjectId}/auto-cluster`);
      return response.json();
    },
    onSuccess: (data) => {
      toast({ title: `${data.count} clusters créés` });
      refetchClusters();
    },
    onError: () => {
      toast({ title: "Erreur", variant: "destructive" });
    },
  });

  const scoreKeywordsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/keyword-strategy/projects/${selectedProjectId}/score-keywords`);
      return response.json();
    },
    onSuccess: (data) => {
      toast({ title: `${data.scored} mots-clés scorés` });
      refetchKeywords();
    },
    onError: () => {
      toast({ title: "Erreur", variant: "destructive" });
    },
  });

  const generateBriefMutation = useMutation({
    mutationFn: async (clusterId: number) => {
      const response = await apiRequest("POST", `/api/keyword-strategy/clusters/${clusterId}/generate-brief`);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Brief de contenu généré" });
      refetchClusters();
    },
    onError: () => {
      toast({ title: "Erreur", variant: "destructive" });
    },
  });

  const handleExport = async (type: "keywords" | "clusters" | "roadmap", format: "csv" | "markdown" | "json") => {
    try {
      const response = await fetch(
        `/api/keyword-strategy/projects/${selectedProjectId}/export/${type}?format=${format}`,
        { credentials: "include" }
      );
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${type}-${selectedProjectId}.${format === "markdown" ? "md" : format}`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast({ title: "Export réussi" });
    } catch {
      toast({ title: "Erreur d'export", variant: "destructive" });
    }
  };

  if (!selectedProjectId) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-6 w-6" />
              Stratégie Mots-clés
            </CardTitle>
            <CardDescription>
              Créez ou sélectionnez une stratégie pour gérer vos mots-clés SEO
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Create new strategy */}
            <div className="space-y-4">
              <Label>Créer une nouvelle stratégie</Label>
              <div className="space-y-3">
                <Input
                  placeholder="Nom de la stratégie..."
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  data-testid="input-new-strategy-name"
                />
                <div className="space-y-2">
                  <Label className="text-sm text-muted-foreground">Rattacher à un projet (optionnel)</Label>
                  <Select 
                    value={linkedProjectId?.toString() || "none"} 
                    onValueChange={(v) => setLinkedProjectId(v === "none" ? null : parseInt(v))}
                  >
                    <SelectTrigger data-testid="select-linked-project">
                      <SelectValue placeholder="Aucun projet lié" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Aucun projet lié</SelectItem>
                      {regularProjects?.map((p) => (
                        <SelectItem key={p.id} value={p.id.toString()}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button 
                  onClick={() => newProjectName && createProjectMutation.mutate({ name: newProjectName, projectId: linkedProjectId })}
                  disabled={!newProjectName || createProjectMutation.isPending}
                  data-testid="button-create-strategy"
                  className="w-full"
                >
                  {createProjectMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-1" />
                  ) : (
                    <Plus className="h-4 w-4 mr-1" />
                  )}
                  Créer la stratégie
                </Button>
              </div>
            </div>

            <Separator />

            {/* Select existing strategy */}
            <div className="space-y-2">
              <Label>Ou sélectionner une stratégie existante</Label>
              {strategyProjectsLoading ? (
                <Skeleton className="h-10 w-full" />
              ) : strategyProjects && strategyProjects.length > 0 ? (
                <Select onValueChange={(v) => setSelectedProjectId(parseInt(v))}>
                  <SelectTrigger data-testid="select-project">
                    <SelectValue placeholder="Choisir une stratégie..." />
                  </SelectTrigger>
                  <SelectContent>
                    {strategyProjects.map((p) => {
                      const linkedProject = p.projectId ? regularProjects?.find(rp => rp.id === p.projectId) : null;
                      return (
                        <SelectItem key={p.id} value={p.id.toString()}>
                          {p.name}
                          {linkedProject && <span className="text-muted-foreground ml-2">({linkedProject.name})</span>}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Aucune stratégie sauvegardée. Créez-en une nouvelle ci-dessus.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Target className="h-6 w-6" />
            Stratégie Mots-clés
          </h1>
          <p className="text-muted-foreground">
            Stratégie: {strategyProjects?.find((p: StrategyProject) => p.id === selectedProjectId)?.name}
            {(() => {
              const strategy = strategyProjects?.find((p: StrategyProject) => p.id === selectedProjectId);
              const linkedProject = strategy?.projectId ? regularProjects?.find(rp => rp.id === strategy.projectId) : null;
              return linkedProject ? <span className="ml-2">• Projet: {linkedProject.name}</span> : null;
            })()}
          </p>
        </div>
        <Button variant="outline" onClick={() => setSelectedProjectId(null)} data-testid="button-change-project">
          Changer de stratégie
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="keywords" className="flex items-center gap-2">
            <Search className="h-4 w-4" />
            Import
          </TabsTrigger>
          <TabsTrigger value="selection" className="flex items-center gap-2">
            <CheckSquare className="h-4 w-4" />
            Sélection ({keywords?.filter(k => k.selected).length || 0})
          </TabsTrigger>
          <TabsTrigger value="pages" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Pages ({keywords?.filter(k => k.assignedPage).length || 0})
          </TabsTrigger>
          <TabsTrigger value="menu" className="flex items-center gap-2">
            <FolderTree className="h-4 w-4" />
            Menu
          </TabsTrigger>
        </TabsList>

        <TabsContent value="keywords">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Search className="h-5 w-5" />
                Import des Mots-clés
              </CardTitle>
              <CardDescription>Collectez vos mots-clés SEO avec import Mangools</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="flex gap-2">
                  <Input
                    value={newKeyword}
                    onChange={(e) => setNewKeyword(e.target.value)}
                    placeholder="Ajouter un mot-clé..."
                    onKeyDown={(e) => e.key === "Enter" && newKeyword && addKeywordMutation.mutate(newKeyword)}
                    data-testid="input-new-keyword"
                  />
                  <Button
                    onClick={() => addKeywordMutation.mutate(newKeyword)}
                    disabled={!newKeyword || addKeywordMutation.isPending}
                    data-testid="button-add-keyword"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Ajouter
                  </Button>
                </div>

                <div>
                  <Label>Import en masse (un mot-clé par ligne)</Label>
                  <Textarea
                    value={bulkKeywords}
                    onChange={(e) => setBulkKeywords(e.target.value)}
                    placeholder="mot-clé 1&#10;mot-clé 2&#10;mot-clé 3"
                    rows={5}
                    data-testid="input-bulk-keywords"
                  />
                  <Button
                    onClick={() => bulkAddKeywordsMutation.mutate(bulkKeywords)}
                    disabled={!bulkKeywords || bulkAddKeywordsMutation.isPending}
                    className="mt-2"
                    data-testid="button-bulk-import"
                  >
                    {bulkAddKeywordsMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    <Upload className="h-4 w-4 mr-1" />
                    Importer
                  </Button>
                </div>

                <div className="p-4 bg-gradient-to-r from-orange-50 to-yellow-50 dark:from-orange-950/20 dark:to-yellow-950/20 rounded-lg border border-orange-200 dark:border-orange-800">
                  <Label className="text-orange-800 dark:text-orange-300 font-medium">Import Mangools / KWFinder</Label>
                  <p className="text-sm text-muted-foreground mb-3">
                    Importez un fichier CSV exporté depuis Mangools avec les colonnes Keyword, Search, CPC, PPC, KD
                  </p>
                  <div className="flex items-center gap-2">
                    <Input
                      type="file"
                      accept=".csv,.txt"
                      onChange={handleMangoolsFileUpload}
                      className="flex-1"
                      data-testid="input-mangools-file"
                    />
                    {importMangoolsMutation.isPending && (
                      <div className="flex items-center gap-2 text-orange-600">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span className="text-sm">Import en cours...</span>
                      </div>
                    )}
                  </div>
                </div>

                <Separator />

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-medium">Mots-clés ({keywords?.length || 0})</h3>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleExport("keywords", "csv")}
                        disabled={!keywords || keywords.length === 0}
                        data-testid="button-export-csv"
                    >
                      <Download className="h-4 w-4 mr-1" />
                      Exporter CSV
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleExport("keywords", "json")}
                      disabled={!keywords || keywords.length === 0}
                      data-testid="button-export-json"
                    >
                      <Download className="h-4 w-4 mr-1" />
                      Exporter JSON
                    </Button>
                  </div>
                </div>
                {keywordsLoading ? (
                  <Skeleton className="h-40 w-full" />
                ) : (
                  <ScrollArea className="h-[400px]">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Mot-clé</TableHead>
                          <TableHead>Source</TableHead>
                          <TableHead>Volume</TableHead>
                          <TableHead>Difficulté</TableHead>
                          <TableHead>Intent</TableHead>
                          <TableHead></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {keywords?.map((kw) => (
                          <TableRow key={kw.id} data-testid={`row-keyword-${kw.id}`}>
                            <TableCell className="font-medium">{kw.phrase}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{kw.source || "N/A"}</Badge>
                            </TableCell>
                            <TableCell>{kw.metrics?.volume || kw.manualVolume || "-"}</TableCell>
                            <TableCell>{kw.metrics?.difficulty || kw.manualDifficulty || "-"}</TableCell>
                            <TableCell>
                              {kw.intent?.intent && (
                                <Badge className={INTENT_COLORS[kw.intent.intent] || ""}>
                                  {kw.intent.intent}
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => deleteKeywordMutation.mutate(kw.id)}
                                data-testid={`button-delete-keyword-${kw.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="selection">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckSquare className="h-5 w-5" />
              Sélection des Mots-clés pour l'Arborescence
            </CardTitle>
            <CardDescription>
              Sélectionnez les mots-clés pertinents pour construire l'arborescence de votre site
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* AI Suggestion Section */}
            <div className="p-4 bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-950/20 dark:to-blue-950/20 rounded-lg border border-purple-200 dark:border-purple-800">
              <Label className="text-purple-800 dark:text-purple-300 font-medium flex items-center gap-2">
                <Wand2 className="h-4 w-4" />
                Suggestion IA
              </Label>
              <p className="text-sm text-muted-foreground mb-3">
                Décrivez le contexte de votre projet et l'IA sélectionnera les mots-clés les plus adaptés pour votre arborescence
              </p>
              <Textarea
                value={aiContext}
                onChange={(e) => setAiContext(e.target.value)}
                placeholder="Ex: Site e-commerce de vente de chaussures de sport, cible les coureurs amateurs en France..."
                rows={3}
                className="mb-3"
              />
              <Button
                onClick={() => aiContext && aiSuggestMutation.mutate(aiContext)}
                disabled={!aiContext || aiSuggestMutation.isPending}
                className="bg-purple-600 hover:bg-purple-700"
              >
                {aiSuggestMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Brain className="h-4 w-4 mr-2" />
                )}
                Générer suggestions IA
              </Button>
            </div>

            {/* AI Suggestions Results */}
            {aiSuggestions && (
              <div className="p-4 bg-green-50 dark:bg-green-950/20 rounded-lg border border-green-200 dark:border-green-800 space-y-4">
                <div className="flex items-center justify-between">
                  <Label className="text-green-800 dark:text-green-300 font-medium flex items-center gap-2">
                    <CheckCircle className="h-4 w-4" />
                    Suggestions IA ({aiSuggestions.selectedIds.length} mots-clés)
                  </Label>
                  <Button
                    size="sm"
                    onClick={() => applyAiSuggestionsMutation.mutate(aiSuggestions.selectedIds)}
                    disabled={applyAiSuggestionsMutation.isPending}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    {applyAiSuggestionsMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                    ) : (
                      <CheckSquare className="h-4 w-4 mr-1" />
                    )}
                    Appliquer la sélection
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">{aiSuggestions.reasoning}</p>
                
                {aiSuggestions.suggestedStructure && aiSuggestions.suggestedStructure.length > 0 && (
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Structure suggérée:</Label>
                    <div className="grid gap-2">
                      {aiSuggestions.suggestedStructure.map((cat, idx) => (
                        <div key={idx} className="p-2 bg-white dark:bg-gray-800 rounded border">
                          <span className="font-medium text-sm flex items-center gap-2">
                            <Network className="h-3 w-3" />
                            {cat.category}
                          </span>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {cat.keywords.map(kwId => {
                              const kw = keywords?.find(k => k.id === kwId);
                              return kw ? (
                                <Badge key={kwId} variant="secondary" className="text-xs">
                                  {kw.phrase}
                                </Badge>
                              ) : null;
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <Separator />

            {/* Selection Actions */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <span className="text-sm text-muted-foreground">
                  {keywords?.filter(k => k.selected).length || 0} / {keywords?.length || 0} sélectionnés
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const allIds = keywords?.map(k => k.id) || [];
                    batchSelectMutation.mutate({ keywordIds: allIds, selected: true });
                  }}
                  disabled={!keywords || keywords.length === 0}
                >
                  Tout sélectionner
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const allIds = keywords?.map(k => k.id) || [];
                    batchSelectMutation.mutate({ keywordIds: allIds, selected: false });
                  }}
                  disabled={!keywords || keywords.length === 0}
                >
                  Tout désélectionner
                </Button>
              </div>
            </div>

            {/* Keywords Selection Table */}
            {keywordsLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : keywords && keywords.length > 0 ? (
              <ScrollArea className="h-[500px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12"></TableHead>
                      <TableHead>Mot-clé</TableHead>
                      <TableHead>Volume</TableHead>
                      <TableHead>Difficulté</TableHead>
                      <TableHead>Intent</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {keywords.map((kw) => (
                      <TableRow 
                        key={kw.id} 
                        className={kw.selected ? "bg-green-50 dark:bg-green-950/20" : ""}
                        data-testid={`row-selection-${kw.id}`}
                      >
                        <TableCell>
                          <Checkbox
                            checked={kw.selected || false}
                            onCheckedChange={() => toggleSelectionMutation.mutate(kw.id)}
                            data-testid={`checkbox-${kw.id}`}
                          />
                        </TableCell>
                        <TableCell className="font-medium">{kw.phrase}</TableCell>
                        <TableCell>{kw.metrics?.volume || kw.manualVolume || "-"}</TableCell>
                        <TableCell>{kw.metrics?.difficulty || kw.manualDifficulty || "-"}</TableCell>
                        <TableCell>
                          {kw.intent?.intent && (
                            <Badge className={INTENT_COLORS[kw.intent.intent] || ""}>
                              {kw.intent.intent}
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Search className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Aucun mot-clé importé. Allez dans l'onglet "Import" pour ajouter des mots-clés.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Pages Tab - Page Assignment */}
      <TabsContent value="pages">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Attribution des Pages
            </CardTitle>
            <CardDescription>
              Attribuez une page à chaque mot-clé sélectionné pour construire l'arborescence du site
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* AI Page Assignment Section */}
            <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
              <Label className="text-blue-800 dark:text-blue-300 font-medium flex items-center gap-2">
                <Wand2 className="h-4 w-4" />
                Attribution IA des pages
              </Label>
              <p className="text-sm text-muted-foreground mb-3">
                L'IA va organiser vos {keywords?.filter(k => k.selected).length || 0} mots-clés sélectionnés en pages web cohérentes
              </p>
              <Textarea
                value={pageContext}
                onChange={(e) => setPageContext(e.target.value)}
                placeholder="Décrivez votre activité et le type de site (ex: entreprise de couverture proposant réparation, rénovation et installation de toitures)..."
                rows={3}
                className="mb-3"
              />
              <Button
                onClick={() => pageContext && aiAssignPagesMutation.mutate(pageContext)}
                disabled={!pageContext || aiAssignPagesMutation.isPending || !keywords?.some(k => k.selected)}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {aiAssignPagesMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Brain className="h-4 w-4 mr-2" />
                )}
                Attribuer automatiquement
              </Button>
            </div>

            {/* AI Page Assignments Results */}
            {pageAssignments && (
              <div className="p-4 bg-green-50 dark:bg-green-950/20 rounded-lg border border-green-200 dark:border-green-800 space-y-4">
                <div className="flex items-center justify-between">
                  <Label className="text-green-800 dark:text-green-300 font-medium flex items-center gap-2">
                    <CheckCircle className="h-4 w-4" />
                    {pageAssignments.pages.length} pages suggérées
                  </Label>
                  <Button
                    size="sm"
                    onClick={() => applyPageAssignmentsMutation.mutate(pageAssignments.assignments)}
                    disabled={applyPageAssignmentsMutation.isPending}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    {applyPageAssignmentsMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                    ) : (
                      <CheckSquare className="h-4 w-4 mr-1" />
                    )}
                    Appliquer les attributions
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">{pageAssignments.reasoning}</p>
                
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Pages suggérées:</Label>
                  <div className="grid gap-2">
                    {pageAssignments.pages.map((page, idx) => {
                      const pageKeywords = pageAssignments.assignments.filter(a => a.assignedPage === page.name);
                      return (
                        <div key={idx} className="p-3 bg-white dark:bg-gray-800 rounded border">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-medium text-sm flex items-center gap-2">
                              <FileText className="h-3 w-3" />
                              {page.name}
                            </span>
                            <Badge variant="outline">{page.type}</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mb-2">{page.description}</p>
                          <div className="flex flex-wrap gap-1">
                            {pageKeywords.map(pk => {
                              const kw = keywords?.find(k => k.id === pk.keywordId);
                              return kw ? (
                                <Badge key={pk.keywordId} variant="secondary" className="text-xs">
                                  {kw.phrase}
                                </Badge>
                              ) : null;
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <Separator />

            {/* Manual Page Assignment */}
            <div>
              <Label className="text-sm font-medium mb-2 block">Attribution manuelle</Label>
              <p className="text-sm text-muted-foreground mb-4">
                Cliquez sur un mot-clé pour lui attribuer une page manuellement
              </p>
            </div>

            {keywords && keywords.filter(k => k.selected).length > 0 ? (
              <ScrollArea className="h-[400px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mot-clé</TableHead>
                      <TableHead>Volume</TableHead>
                      <TableHead>Page attribuée</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="w-[100px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {keywords.filter(k => k.selected).map((kw) => (
                      <TableRow key={kw.id}>
                        <TableCell className="font-medium">{kw.phrase}</TableCell>
                        <TableCell>{kw.metrics?.volume || kw.manualVolume || '-'}</TableCell>
                        <TableCell>
                          {editingKeywordId === kw.id ? (
                            <Input
                              value={editingPageName}
                              onChange={(e) => setEditingPageName(e.target.value)}
                              placeholder="Nom de la page..."
                              className="h-8"
                            />
                          ) : (
                            <span className={kw.assignedPage ? "" : "text-muted-foreground italic"}>
                              {kw.assignedPage || "Non attribué"}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {editingKeywordId === kw.id ? (
                            <Select value={editingPageType} onValueChange={setEditingPageType}>
                              <SelectTrigger className="h-8 w-[120px]">
                                <SelectValue placeholder="Type..." />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="home">Accueil</SelectItem>
                                <SelectItem value="service">Service</SelectItem>
                                <SelectItem value="product">Produit</SelectItem>
                                <SelectItem value="local">Local</SelectItem>
                                <SelectItem value="blog">Blog</SelectItem>
                                <SelectItem value="landing">Landing</SelectItem>
                                <SelectItem value="category">Catégorie</SelectItem>
                              </SelectContent>
                            </Select>
                          ) : (
                            <Badge variant="outline" className="text-xs">
                              {kw.pageType || "-"}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {editingKeywordId === kw.id ? (
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  assignPageMutation.mutate({
                                    keywordId: kw.id,
                                    assignedPage: editingPageName,
                                    pageType: editingPageType
                                  });
                                }}
                                disabled={assignPageMutation.isPending}
                              >
                                <CheckCircle className="h-4 w-4 text-green-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setEditingKeywordId(null);
                                  setEditingPageName("");
                                  setEditingPageType("");
                                }}
                              >
                                <AlertCircle className="h-4 w-4 text-red-600" />
                              </Button>
                            </div>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setEditingKeywordId(kw.id);
                                setEditingPageName(kw.assignedPage || "");
                                setEditingPageType(kw.pageType || "service");
                              }}
                            >
                              <PenTool className="h-4 w-4" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <CheckSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Aucun mot-clé sélectionné. Allez dans l'onglet "Sélection" pour choisir des mots-clés.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="menu">
        <MenuBuilder projectId={selectedProjectId} keywords={keywords || []} />
      </TabsContent>
    </Tabs>
    </div>
  );
}

function MenuBuilder({ projectId, keywords }: { projectId: number | null; keywords: SeoKeyword[] }) {
  const { toast } = useToast();
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set());
  const [draggedItem, setDraggedItem] = useState<SiteMenuPage | null>(null);
  const [dragOverItem, setDragOverItem] = useState<number | null>(null);
  const [dragOverPosition, setDragOverPosition] = useState<'before' | 'after' | 'inside' | null>(null);
  const [editingPage, setEditingPage] = useState<SiteMenuPage | null>(null);
  const [selectedParentId, setSelectedParentId] = useState<string>("root");
  const [viewMode, setViewMode] = useState<'edit' | 'tree'>('tree');
  const [showHomeDialog, setShowHomeDialog] = useState(false);

  const { data: menuPages, isLoading } = useQuery<SiteMenuPage[]>({
    queryKey: [`/api/keyword-strategy/projects/${projectId}/menu-pages`],
    enabled: !!projectId,
  });

  const { data: menuTree } = useQuery<SiteMenuPage[]>({
    queryKey: [`/api/keyword-strategy/projects/${projectId}/menu-tree`],
    enabled: !!projectId,
  });

  const importMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", `/api/keyword-strategy/projects/${projectId}/menu-pages/import-from-assignments`);
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: [`/api/keyword-strategy/projects/${projectId}/menu-pages`] });
      queryClient.invalidateQueries({ queryKey: [`/api/keyword-strategy/projects/${projectId}/menu-tree`] });
      toast({
        title: "Import réussi",
        description: `${data.imported} page(s) importée(s) depuis les attributions.`
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible d'importer les pages.",
        variant: "destructive"
      });
    }
  });

  const reorderMutation = useMutation({
    mutationFn: async (updates: Array<{ id: number; parentId: number | null; sortOrder: number; depth: number }>) => {
      return await apiRequest("PUT", `/api/keyword-strategy/projects/${projectId}/menu-pages/reorder`, { updates });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/keyword-strategy/projects/${projectId}/menu-pages`] });
      queryClient.invalidateQueries({ queryKey: [`/api/keyword-strategy/projects/${projectId}/menu-tree`] });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest("DELETE", `/api/keyword-strategy/projects/${projectId}/menu-pages/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/keyword-strategy/projects/${projectId}/menu-pages`] });
      queryClient.invalidateQueries({ queryKey: [`/api/keyword-strategy/projects/${projectId}/menu-tree`] });
      toast({ title: "Page supprimée" });
    }
  });

  const updateParentMutation = useMutation({
    mutationFn: async ({ pageId, parentId }: { pageId: number; parentId: number | null }) => {
      const newDepth = parentId ? (menuPages?.find(p => p.id === parentId)?.depth || 0) + 1 : 0;
      const siblings = menuPages?.filter(p => p.parentId === parentId) || [];
      return await apiRequest("PUT", `/api/keyword-strategy/projects/${projectId}/menu-pages/reorder`, {
        updates: [{ id: pageId, parentId, sortOrder: siblings.length, depth: newDepth }]
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/keyword-strategy/projects/${projectId}/menu-pages`] });
      queryClient.invalidateQueries({ queryKey: [`/api/keyword-strategy/projects/${projectId}/menu-tree`] });
      setEditingPage(null);
      toast({ title: "Hiérarchie mise à jour" });
    }
  });

  const setHomePageMutation = useMutation({
    mutationFn: async (pageId: number) => {
      return await apiRequest("PUT", `/api/keyword-strategy/projects/${projectId}/menu-pages/${pageId}`, {
        pageType: 'home',
        parentId: null,
        depth: 0,
        sortOrder: -1
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/keyword-strategy/projects/${projectId}/menu-pages`] });
      queryClient.invalidateQueries({ queryKey: [`/api/keyword-strategy/projects/${projectId}/menu-tree`] });
      setShowHomeDialog(false);
      toast({ title: "Page d'accueil définie" });
    }
  });

  const homePage = menuPages?.find(p => p.pageType === 'home');

  const getAvailableParents = (currentPage: SiteMenuPage | null): Array<{ id: number; name: string; depth: number }> => {
    if (!menuPages || !currentPage) return [];
    
    const isDescendant = (pageId: number, potentialAncestorId: number): boolean => {
      const page = menuPages.find(p => p.id === pageId);
      if (!page || !page.parentId) return false;
      if (page.parentId === potentialAncestorId) return true;
      return isDescendant(page.parentId, potentialAncestorId);
    };

    return menuPages
      .filter(p => {
        if (p.id === currentPage.id) return false;
        if (isDescendant(p.id, currentPage.id)) return false;
        if ((p.depth || 0) >= 3) return false;
        return true;
      })
      .map(p => ({ id: p.id, name: p.name, depth: p.depth || 0 }))
      .sort((a, b) => a.depth - b.depth || a.name.localeCompare(b.name));
  };

  const openEditDialog = (page: SiteMenuPage) => {
    setEditingPage(page);
    setSelectedParentId(page.parentId ? String(page.parentId) : "root");
  };

  const handleSaveParent = () => {
    if (!editingPage) return;
    const newParentId = selectedParentId === "root" ? null : parseInt(selectedParentId);
    if (newParentId === editingPage.parentId) {
      setEditingPage(null);
      return;
    }
    updateParentMutation.mutate({ pageId: editingPage.id, parentId: newParentId });
  };

  const toggleExpand = (id: number) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedItems(newExpanded);
  };

  const handleDragStart = (e: React.DragEvent, page: SiteMenuPage) => {
    setDraggedItem(page);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, page: SiteMenuPage) => {
    e.preventDefault();
    if (!draggedItem || draggedItem.id === page.id) return;

    const rect = (e.target as HTMLElement).getBoundingClientRect();
    const y = e.clientY - rect.top;
    const height = rect.height;

    if (y < height * 0.25) {
      setDragOverPosition('before');
    } else if (y > height * 0.75) {
      setDragOverPosition('after');
    } else {
      setDragOverPosition('inside');
    }
    setDragOverItem(page.id);
  };

  const handleDragEnd = async () => {
    if (!draggedItem || !dragOverItem || !dragOverPosition || !menuPages) {
      setDraggedItem(null);
      setDragOverItem(null);
      setDragOverPosition(null);
      return;
    }

    const targetPage = menuPages.find(p => p.id === dragOverItem);
    if (!targetPage) return;

    let newParentId: number | null = null;
    let newSortOrder = 0;
    let newDepth = 0;

    if (dragOverPosition === 'inside') {
      newParentId = targetPage.id;
      newDepth = (targetPage.depth || 0) + 1;
      const children = menuPages.filter(p => p.parentId === targetPage.id);
      newSortOrder = children.length;
    } else {
      newParentId = targetPage.parentId || null;
      newDepth = targetPage.depth || 0;
      const siblings = menuPages.filter(p => p.parentId === targetPage.parentId);
      const targetIndex = siblings.findIndex(p => p.id === targetPage.id);
      newSortOrder = dragOverPosition === 'before' ? targetIndex : targetIndex + 1;
    }

    const updates: Array<{ id: number; parentId: number | null; sortOrder: number; depth: number }> = [
      { id: draggedItem.id, parentId: newParentId, sortOrder: newSortOrder, depth: newDepth }
    ];

    const siblings = menuPages.filter(p => p.parentId === newParentId && p.id !== draggedItem.id);
    siblings.forEach((sibling, index) => {
      const adjustedOrder = index >= newSortOrder ? index + 1 : index;
      if (sibling.sortOrder !== adjustedOrder) {
        updates.push({ id: sibling.id, parentId: sibling.parentId || null, sortOrder: adjustedOrder, depth: sibling.depth || 0 });
      }
    });

    await reorderMutation.mutateAsync(updates);

    setDraggedItem(null);
    setDragOverItem(null);
    setDragOverPosition(null);
  };

  const promoteToParent = async (page: SiteMenuPage) => {
    if (!page.parentId || !menuPages) return;
    
    const parent = menuPages.find(p => p.id === page.parentId);
    if (!parent) return;
    
    const newDepth = Math.max(0, (page.depth || 0) - 1);
    const siblings = menuPages.filter(p => p.parentId === parent.parentId);
    const newSortOrder = siblings.length;
    
    await reorderMutation.mutateAsync([
      { id: page.id, parentId: parent.parentId || null, sortOrder: newSortOrder, depth: newDepth }
    ]);
  };

  const demoteToChild = async (page: SiteMenuPage) => {
    if (!menuPages) return;
    
    const siblings = menuPages.filter(p => p.parentId === page.parentId);
    const currentIndex = siblings.findIndex(p => p.id === page.id);
    
    if (currentIndex <= 0) return;
    
    const newParent = siblings[currentIndex - 1];
    const newDepth = (page.depth || 0) + 1;
    const newChildren = menuPages.filter(p => p.parentId === newParent.id);
    
    await reorderMutation.mutateAsync([
      { id: page.id, parentId: newParent.id, sortOrder: newChildren.length, depth: newDepth }
    ]);
  };

  const renderMenuItem = (page: SiteMenuPage, level: number = 0): React.ReactNode => {
    const hasChildren = page.children && page.children.length > 0;
    const isExpanded = expandedItems.has(page.id);
    const isDragOver = dragOverItem === page.id;
    const keywordCount = Array.isArray(page.keywords) ? page.keywords.length : 0;
    const canPromote = page.parentId !== null;
    const canDemote = menuPages && menuPages.filter(p => p.parentId === page.parentId).findIndex(p => p.id === page.id) > 0;

    return (
      <div key={page.id}>
        <div
          draggable
          onDragStart={(e) => handleDragStart(e, page)}
          onDragOver={(e) => handleDragOver(e, page)}
          onDragEnd={handleDragEnd}
          className={`
            flex items-center gap-2 p-3 rounded-lg border cursor-move transition-all
            ${isDragOver && dragOverPosition === 'before' ? 'border-t-4 border-t-primary' : ''}
            ${isDragOver && dragOverPosition === 'after' ? 'border-b-4 border-b-primary' : ''}
            ${isDragOver && dragOverPosition === 'inside' ? 'bg-primary/20 border-primary border-2 ring-2 ring-primary/30' : 'bg-card hover:bg-muted/50'}
          `}
          style={{ marginLeft: `${level * 24}px` }}
        >
          <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab" />
          
          {hasChildren ? (
            <Button variant="ghost" size="sm" className="p-0 h-6 w-6" onClick={() => toggleExpand(page.id)}>
              {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </Button>
          ) : (
            <div className="w-6" />
          )}

          <div className="flex-1">
            <div className="font-medium flex items-center gap-2">
              {page.name}
              {level > 0 && (
                <span className="text-xs text-muted-foreground">(Niveau {level})</span>
              )}
            </div>
            {page.slug && <div className="text-xs text-muted-foreground">/{page.slug}</div>}
          </div>

          {page.pageType && (
            <Badge variant="outline" className="text-xs">
              {page.pageType}
            </Badge>
          )}

          {keywordCount > 0 && (
            <Badge variant="secondary" className="text-xs">
              {keywordCount} mots-clés
            </Badge>
          )}

          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0"
              onClick={() => openEditDialog(page)}
              title="Configurer la hiérarchie"
            >
              <Settings className="h-3 w-3" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0"
              onClick={() => promoteToParent(page)}
              disabled={!canPromote || reorderMutation.isPending}
              title="Promouvoir (remonter d'un niveau)"
            >
              <ArrowLeft className="h-3 w-3" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0"
              onClick={() => demoteToChild(page)}
              disabled={!canDemote || reorderMutation.isPending}
              title="Rétrograder (devenir enfant de la page précédente)"
            >
              <ArrowRight className="h-3 w-3" />
            </Button>
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 text-destructive hover:text-destructive"
            onClick={() => deleteMutation.mutate(page.id)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>

        {hasChildren && isExpanded && (
          <div className="mt-1 space-y-1">
            {page.children!.map((child) => renderMenuItem(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  const renderTreeNode = (page: SiteMenuPage, isLast: boolean = false, prefix: string = ''): React.ReactNode => {
    const hasChildren = page.children && page.children.length > 0;
    const isExpanded = expandedItems.has(page.id);
    const connector = isLast ? '└── ' : '├── ';
    const childPrefix = prefix + (isLast ? '    ' : '│   ');
    
    const pageTypeColors: Record<string, string> = {
      home: 'bg-blue-600',
      category: 'bg-blue-500',
      service: 'bg-green-500',
      product: 'bg-purple-500',
      local: 'bg-orange-500',
      blog: 'bg-pink-500',
    };
    
    const isHomePage = page.pageType === 'home';

    return (
      <div key={page.id} className="font-mono text-sm">
        <div className="flex items-center gap-2 py-1 hover:bg-muted/50 rounded px-2 group">
          <span className="text-muted-foreground whitespace-pre">{prefix}{connector}</span>
          
          {hasChildren ? (
            <Button 
              variant="ghost" 
              size="sm" 
              className="p-0 h-5 w-5" 
              onClick={() => toggleExpand(page.id)}
            >
              {isExpanded ? (
                <ChevronDown className="h-3 w-3" />
              ) : (
                <ChevronRight className="h-3 w-3" />
              )}
            </Button>
          ) : (
            <div className="w-5 h-5 flex items-center justify-center">
              <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50" />
            </div>
          )}

          {isHomePage && <Home className="h-4 w-4 text-blue-500" />}
          <span className={`font-medium ${isHomePage ? 'text-blue-600 dark:text-blue-400' : ''}`}>{page.name}</span>
          
          {page.pageType && (
            <span className={`px-1.5 py-0.5 text-[10px] rounded text-white ${pageTypeColors[page.pageType] || 'bg-gray-500'}`}>
              {page.pageType}
            </span>
          )}

          <span className="text-muted-foreground text-xs">/{page.slug}</span>

          <div className="ml-auto opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0"
              onClick={() => openEditDialog(page)}
              title="Configurer"
            >
              <Settings className="h-3 w-3" />
            </Button>
          </div>
        </div>
        
        {hasChildren && isExpanded && (
          <div>
            {page.children!.map((child, index) => 
              renderTreeNode(child, index === page.children!.length - 1, childPrefix)
            )}
          </div>
        )}
      </div>
    );
  };

  const countPages = (pages: SiteMenuPage[]): { total: number; byLevel: number[] } => {
    let total = 0;
    const byLevel = [0, 0, 0, 0];
    
    const count = (items: SiteMenuPage[], level: number) => {
      items.forEach(item => {
        total++;
        if (level < 4) byLevel[level]++;
        if (item.children) count(item.children, level + 1);
      });
    };
    
    count(pages, 0);
    return { total, byLevel };
  };

  if (!projectId) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="text-center text-muted-foreground">
            <FolderTree className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Sélectionnez un projet pour construire le menu.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const stats = menuTree ? countPages(menuTree) : { total: 0, byLevel: [0, 0, 0, 0] };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FolderTree className="h-5 w-5" />
              Constructeur de Menu
            </CardTitle>
            <CardDescription>
              Organisez vos pages en structure hiérarchique
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={viewMode === 'tree' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode('tree')}
            >
              <Network className="h-4 w-4 mr-1" />
              Arborescence
            </Button>
            <Button
              variant={viewMode === 'edit' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode('edit')}
            >
              <GripVertical className="h-4 w-4 mr-1" />
              Édition
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {menuTree && menuTree.length > 0 && (
          <div className="flex flex-wrap gap-4 p-3 bg-muted/50 rounded-lg text-sm">
            <div className="flex items-center gap-2">
              <span className="font-medium">Total:</span>
              <Badge variant="secondary">{stats.total} pages</Badge>
            </div>
            <Separator orientation="vertical" className="h-5" />
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Niveau 0:</span>
              <Badge variant="outline">{stats.byLevel[0]}</Badge>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Niveau 1:</span>
              <Badge variant="outline">{stats.byLevel[1]}</Badge>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Niveau 2:</span>
              <Badge variant="outline">{stats.byLevel[2]}</Badge>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Niveau 3:</span>
              <Badge variant="outline">{stats.byLevel[3]}</Badge>
            </div>
          </div>
        )}

        {/* Page d'accueil */}
        <div className="p-4 border rounded-lg bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-500 rounded-lg">
                <Home className="h-5 w-5 text-white" />
              </div>
              <div>
                <div className="font-medium">Page d'accueil</div>
                {homePage ? (
                  <div className="text-sm text-muted-foreground">
                    {homePage.name} <span className="text-xs">/{homePage.slug}</span>
                  </div>
                ) : (
                  <div className="text-sm text-muted-foreground">Non définie</div>
                )}
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowHomeDialog(true)}
            >
              {homePage ? 'Modifier' : 'Définir'}
            </Button>
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            onClick={() => importMutation.mutate()}
            disabled={importMutation.isPending}
            variant="outline"
          >
            {importMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Upload className="h-4 w-4 mr-2" />
            )}
            Importer depuis les attributions
          </Button>
          {menuTree && menuTree.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExpandedItems(new Set(menuPages?.map(p => p.id) || []))}
            >
              Tout déplier
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map(i => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : menuTree && menuTree.length > 0 ? (
          viewMode === 'tree' ? (
            <div className="border rounded-lg p-4 bg-card">
              <div className="font-mono text-sm mb-2 text-muted-foreground">
                📁 Structure du site
              </div>
              {menuTree.map((page, index) => renderTreeNode(page, index === menuTree.length - 1))}
            </div>
          ) : (
            <div className="space-y-1">
              {menuTree.map(page => renderMenuItem(page))}
            </div>
          )
        ) : (
          <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg">
            <FolderTree className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="mb-2">Aucune page dans le menu.</p>
            <p className="text-sm">Cliquez sur "Importer depuis les attributions" pour commencer.</p>
          </div>
        )}
      </CardContent>

      <Dialog open={!!editingPage} onOpenChange={(open) => !open && setEditingPage(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Configurer la hiérarchie</DialogTitle>
            <DialogDescription>
              Définissez si cette page est une page mère (racine) ou une page fille d'une autre page.
            </DialogDescription>
          </DialogHeader>
          
          {editingPage && (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label className="font-medium">Page sélectionnée</Label>
                <div className="p-3 bg-muted rounded-lg">
                  <div className="font-medium">{editingPage.name}</div>
                  <div className="text-sm text-muted-foreground">/{editingPage.slug}</div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Niveau actuel: {editingPage.depth || 0}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Type de page</Label>
                <Select value={selectedParentId} onValueChange={setSelectedParentId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choisir..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="root">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Page mère (racine)</span>
                        <span className="text-xs text-muted-foreground">Niveau 0</span>
                      </div>
                    </SelectItem>
                    {getAvailableParents(editingPage).map(parent => (
                      <SelectItem key={parent.id} value={String(parent.id)}>
                        <div className="flex items-center gap-2">
                          <span style={{ paddingLeft: `${parent.depth * 12}px` }}>
                            {"└─ ".repeat(parent.depth > 0 ? 1 : 0)}{parent.name}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            → Niveau {parent.depth + 1}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Choisissez "Page mère" pour une page racine, ou sélectionnez une page parente.
                  Maximum 4 niveaux de profondeur (0-3).
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingPage(null)}>
              Annuler
            </Button>
            <Button 
              onClick={handleSaveParent}
              disabled={updateParentMutation.isPending}
            >
              {updateParentMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : null}
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog pour sélectionner la page d'accueil */}
      <Dialog open={showHomeDialog} onOpenChange={setShowHomeDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Home className="h-5 w-5" />
              Définir la page d'accueil
            </DialogTitle>
            <DialogDescription>
              La page d'accueil sera placée au niveau 0 et apparaîtra en premier dans l'arborescence.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Sélectionner une page</Label>
              <Select 
                value={homePage ? String(homePage.id) : undefined}
                onValueChange={(value) => setHomePageMutation.mutate(parseInt(value))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choisir la page d'accueil..." />
                </SelectTrigger>
                <SelectContent>
                  {menuPages?.filter(p => p.pageType !== 'home').map(page => (
                    <SelectItem key={page.id} value={String(page.id)}>
                      <div className="flex items-center gap-2">
                        <span>{page.name}</span>
                        <span className="text-xs text-muted-foreground">/{page.slug}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Cette page deviendra la racine de votre site (niveau 0).
              </p>
            </div>

            {homePage && (
              <div className="p-3 bg-muted rounded-lg">
                <div className="text-sm font-medium mb-1">Page d'accueil actuelle:</div>
                <div className="flex items-center gap-2">
                  <Home className="h-4 w-4 text-blue-500" />
                  <span>{homePage.name}</span>
                  <span className="text-xs text-muted-foreground">/{homePage.slug}</span>
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowHomeDialog(false)}>
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
