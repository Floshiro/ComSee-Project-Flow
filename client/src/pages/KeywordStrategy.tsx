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
} from "lucide-react";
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

const STEPS = [
  { id: 0, name: "Brief", icon: FileText, description: "Contexte du projet SEO" },
  { id: 1, name: "Mots-clés", icon: Search, description: "Collecte des mots-clés" },
  { id: 2, name: "Métriques", icon: BarChart3, description: "Volume et difficulté" },
  { id: 3, name: "Intentions", icon: Target, description: "Classification des intentions" },
  { id: 4, name: "Clusters", icon: Layers, description: "Regroupement thématique" },
  { id: 5, name: "Scoring", icon: Sparkles, description: "Priorisation des mots-clés" },
  { id: 6, name: "Briefs", icon: PenTool, description: "Briefs de contenu" },
  { id: 7, name: "Roadmap", icon: Map, description: "Plan d'action" },
  { id: 8, name: "Export", icon: Download, description: "Exportation des données" },
];

const INTENT_COLORS: Record<string, string> = {
  informational: "bg-blue-100 text-blue-800",
  navigational: "bg-gray-100 text-gray-800",
  commercial: "bg-yellow-100 text-yellow-800",
  transactional: "bg-green-100 text-green-800",
};

export default function KeywordStrategy() {
  const { toast } = useToast();
  const [, params] = useRoute("/keyword-strategy/:projectId");
  const projectId = params?.projectId ? parseInt(params.projectId) : null;
  
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(projectId);
  const [currentStep, setCurrentStep] = useState(0);
  const [newKeyword, setNewKeyword] = useState("");
  const [bulkKeywords, setBulkKeywords] = useState("");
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

  const { data: projects, isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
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
              Sélectionnez un projet pour démarrer votre stratégie SEO
            </CardDescription>
          </CardHeader>
          <CardContent>
            {projectsLoading ? (
              <Skeleton className="h-10 w-full" />
            ) : (
              <div className="space-y-4">
                <Label>Projet</Label>
                <Select onValueChange={(v) => setSelectedProjectId(parseInt(v))}>
                  <SelectTrigger data-testid="select-project">
                    <SelectValue placeholder="Choisir un projet..." />
                  </SelectTrigger>
                  <SelectContent>
                    {projects?.map((p) => (
                      <SelectItem key={p.id} value={p.id.toString()}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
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
            Projet: {projects?.find(p => p.id === selectedProjectId)?.name}
          </p>
        </div>
        <Button variant="outline" onClick={() => setSelectedProjectId(null)} data-testid="button-change-project">
          Changer de projet
        </Button>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {STEPS.map((step, index) => (
          <button
            key={step.id}
            onClick={() => setCurrentStep(step.id)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm whitespace-nowrap transition-colors ${
              currentStep === step.id
                ? "bg-primary text-primary-foreground"
                : "bg-muted hover:bg-muted/80"
            }`}
            data-testid={`step-${step.id}`}
          >
            <step.icon className="h-4 w-4" />
            <span className="hidden md:inline">{step.name}</span>
            {index < STEPS.length - 1 && <ChevronRight className="h-4 w-4 ml-1 opacity-50" />}
          </button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {(() => { const Icon = STEPS[currentStep].icon; return Icon ? <Icon className="h-5 w-5" /> : null; })()}
            Étape {currentStep + 1}: {STEPS[currentStep].name}
          </CardTitle>
          <CardDescription>{STEPS[currentStep].description}</CardDescription>
        </CardHeader>
        <CardContent>
          {currentStep === 0 && (
            <div className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="offer">Offre / Activité</Label>
                  <Textarea
                    id="offer"
                    value={briefData.offer}
                    onChange={(e) => setBriefData({ ...briefData, offer: e.target.value })}
                    placeholder="Décrivez votre activité..."
                    data-testid="input-offer"
                  />
                </div>
                <div>
                  <Label htmlFor="uvp">Proposition de valeur unique</Label>
                  <Textarea
                    id="uvp"
                    value={briefData.uvp}
                    onChange={(e) => setBriefData({ ...briefData, uvp: e.target.value })}
                    placeholder="Qu'est-ce qui vous différencie?"
                    data-testid="input-uvp"
                  />
                </div>
                <div>
                  <Label htmlFor="audience">Cible / Audience</Label>
                  <Textarea
                    id="audience"
                    value={briefData.audience}
                    onChange={(e) => setBriefData({ ...briefData, audience: e.target.value })}
                    placeholder="Qui sont vos clients cibles?"
                    data-testid="input-audience"
                  />
                </div>
                <div>
                  <Label htmlFor="constraints">Contraintes</Label>
                  <Textarea
                    id="constraints"
                    value={briefData.constraints}
                    onChange={(e) => setBriefData({ ...briefData, constraints: e.target.value })}
                    placeholder="Limitations ou restrictions..."
                    data-testid="input-constraints"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="notes">Notes additionnelles</Label>
                <Textarea
                  id="notes"
                  value={briefData.notes}
                  onChange={(e) => setBriefData({ ...briefData, notes: e.target.value })}
                  placeholder="Informations supplémentaires..."
                  data-testid="input-notes"
                />
              </div>
              <Button
                onClick={() => saveBriefMutation.mutate(briefData)}
                disabled={saveBriefMutation.isPending}
                data-testid="button-save-brief"
              >
                {saveBriefMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Sauvegarder le brief
              </Button>
            </div>
          )}

          {currentStep === 1 && (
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
          )}

          {currentStep === 2 && (
            <div className="space-y-4">
              <p className="text-muted-foreground">
                Les métriques (volume de recherche, difficulté) peuvent être ajoutées manuellement ou importées depuis des outils SEO externes.
              </p>
              <div className="grid md:grid-cols-3 gap-4">
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold">{keywords?.length || 0}</div>
                    <p className="text-sm text-muted-foreground">Total mots-clés</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold">
                      {keywords?.filter(k => k.metrics?.volume || k.manualVolume).length || 0}
                    </div>
                    <p className="text-sm text-muted-foreground">Avec volume</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold">
                      {keywords?.filter(k => k.metrics?.difficulty || k.manualDifficulty).length || 0}
                    </div>
                    <p className="text-sm text-muted-foreground">Avec difficulté</p>
                  </CardContent>
                </Card>
              </div>
              <p className="text-sm text-muted-foreground">
                Fonctionnalité d'import de métriques (CSV/API) à venir.
              </p>
            </div>
          )}

          {currentStep === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-muted-foreground">
                  Classification automatique des intentions de recherche.
                </p>
                <Button
                  onClick={() => classifyIntentsMutation.mutate()}
                  disabled={classifyIntentsMutation.isPending}
                  data-testid="button-classify-intents"
                >
                  {classifyIntentsMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  <Brain className="h-4 w-4 mr-1" />
                  Classifier les intentions
                </Button>
              </div>

              <div className="grid md:grid-cols-4 gap-4">
                {["informational", "navigational", "commercial", "transactional"].map((intent) => (
                  <Card key={intent}>
                    <CardContent className="pt-4">
                      <Badge className={INTENT_COLORS[intent]}>{intent}</Badge>
                      <div className="text-2xl font-bold mt-2">
                        {keywords?.filter(k => k.intent?.intent === intent).length || 0}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {currentStep === 4 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-muted-foreground">
                  Regroupement automatique des mots-clés par thématique.
                </p>
                <Button
                  onClick={() => autoClusterMutation.mutate()}
                  disabled={autoClusterMutation.isPending}
                  data-testid="button-auto-cluster"
                >
                  {autoClusterMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  <Sparkles className="h-4 w-4 mr-1" />
                  Clustering automatique
                </Button>
              </div>

              {clustersLoading ? (
                <Skeleton className="h-40 w-full" />
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {clusters?.map((cluster) => (
                    <Card key={cluster.id} data-testid={`card-cluster-${cluster.id}`}>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-lg">{cluster.name}</CardTitle>
                        <CardDescription>{cluster.description}</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="flex gap-2 mb-2">
                          {cluster.pageType && <Badge variant="outline">{cluster.pageType}</Badge>}
                          {cluster.primaryIntent && (
                            <Badge className={INTENT_COLORS[cluster.primaryIntent] || ""}>
                              {cluster.primaryIntent}
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {cluster.keywords?.length || 0} mots-clés
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {currentStep === 5 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-muted-foreground">
                  Calcul du score de priorité pour chaque mot-clé.
                </p>
                <Button
                  onClick={() => scoreKeywordsMutation.mutate()}
                  disabled={scoreKeywordsMutation.isPending}
                  data-testid="button-score-keywords"
                >
                  {scoreKeywordsMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  <BarChart3 className="h-4 w-4 mr-1" />
                  Calculer les scores
                </Button>
              </div>

              <p className="text-sm text-muted-foreground">
                Le scoring prend en compte la valeur business, l'opportunité (inverse de la difficulté),
                la demande (volume) et la pertinence.
              </p>
            </div>
          )}

          {currentStep === 6 && (
            <div className="space-y-4">
              <p className="text-muted-foreground">
                Génération de briefs de contenu pour chaque cluster.
              </p>

              {clusters?.map((cluster) => (
                <Card key={cluster.id} data-testid={`card-brief-${cluster.id}`}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg">{cluster.name}</CardTitle>
                      <Button
                        size="sm"
                        onClick={() => generateBriefMutation.mutate(cluster.id)}
                        disabled={generateBriefMutation.isPending}
                        data-testid={`button-generate-brief-${cluster.id}`}
                      >
                        {generateBriefMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                        <PenTool className="h-4 w-4 mr-1" />
                        Générer
                      </Button>
                    </div>
                  </CardHeader>
                </Card>
              ))}
            </div>
          )}

          {currentStep === 7 && (
            <div className="space-y-4">
              <p className="text-muted-foreground">
                Plan d'action priorisé pour l'exécution du contenu.
              </p>

              {roadmapLoading ? (
                <Skeleton className="h-40 w-full" />
              ) : roadmap?.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">
                  Aucun élément dans la roadmap. Les éléments seront créés automatiquement à partir des clusters.
                </p>
              ) : (
                <ScrollArea className="h-[400px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Titre</TableHead>
                        <TableHead>Cluster</TableHead>
                        <TableHead>Effort</TableHead>
                        <TableHead>Impact</TableHead>
                        <TableHead>Statut</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {roadmap?.map((item) => (
                        <TableRow key={item.id} data-testid={`row-roadmap-${item.id}`}>
                          <TableCell className="font-medium">{item.title}</TableCell>
                          <TableCell>{item.cluster?.name || "-"}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{item.effort || "medium"}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{item.impact || "medium"}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge>{item.status || "backlog"}</Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              )}
            </div>
          )}

          {currentStep === 8 && (
            <div className="space-y-6">
              <p className="text-muted-foreground">
                Exportez vos données dans différents formats.
              </p>

              <div className="grid md:grid-cols-3 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Mots-clés</CardTitle>
                  </CardHeader>
                  <CardContent className="flex gap-2">
                    <Button size="sm" onClick={() => handleExport("keywords", "csv")} data-testid="button-export-keywords-csv">
                      <Download className="h-4 w-4 mr-1" />
                      CSV
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleExport("keywords", "json")} data-testid="button-export-keywords-json">
                      JSON
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Clusters</CardTitle>
                  </CardHeader>
                  <CardContent className="flex gap-2">
                    <Button size="sm" onClick={() => handleExport("clusters", "markdown")} data-testid="button-export-clusters-md">
                      <Download className="h-4 w-4 mr-1" />
                      Markdown
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleExport("clusters", "json")} data-testid="button-export-clusters-json">
                      JSON
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Roadmap</CardTitle>
                  </CardHeader>
                  <CardContent className="flex gap-2">
                    <Button size="sm" onClick={() => handleExport("roadmap", "csv")} data-testid="button-export-roadmap-csv">
                      <Download className="h-4 w-4 mr-1" />
                      CSV
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleExport("roadmap", "markdown")} data-testid="button-export-roadmap-md">
                      Markdown
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-between">
        <Button
          variant="outline"
          onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
          disabled={currentStep === 0}
          data-testid="button-prev-step"
        >
          <ChevronLeft className="h-4 w-4 mr-1" />
          Précédent
        </Button>
        <Button
          onClick={() => setCurrentStep(Math.min(STEPS.length - 1, currentStep + 1))}
          disabled={currentStep === STEPS.length - 1}
          data-testid="button-next-step"
        >
          Suivant
          <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </div>
    </div>
  );
}
