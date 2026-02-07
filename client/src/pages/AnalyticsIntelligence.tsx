import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BarChart3, TrendingUp, TrendingDown, Users, Eye, MousePointer, Search,
  Globe, Smartphone, Monitor, Tablet, Loader2, Sparkles, RefreshCw,
  Settings, Send, ArrowUpRight, ArrowDownRight, Minus, AlertTriangle,
  CheckCircle, Info, Trash2, Calendar, MessageSquare, Brain, ExternalLink,
  Palette, Layout, Zap, MousePointerClick, Navigation, Accessibility
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell, Legend
} from "recharts";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Client, AnalyticsConfig, AnalyticsSnapshot } from "@shared/schema";

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

function MetricCard({ title, value, icon: Icon, trend, subtitle, color }: {
  title: string; value: string | number; icon: any; trend?: number; subtitle?: string; color?: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold" style={color ? { color } : {}}>{value}</p>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="flex flex-col items-end gap-1">
            <Icon className="h-5 w-5 text-muted-foreground" />
            {trend !== undefined && (
              <div className={`flex items-center text-xs font-medium ${trend > 0 ? 'text-green-600' : trend < 0 ? 'text-red-600' : 'text-muted-foreground'}`}>
                {trend > 0 ? <ArrowUpRight className="h-3 w-3" /> : trend < 0 ? <ArrowDownRight className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                {Math.abs(trend).toFixed(1)}%
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function AnalyticsIntelligence() {
  const { toast } = useToast();
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split('T')[0]);
  const [ga4PropertyId, setGa4PropertyId] = useState("");
  const [gscSiteUrl, setGscSiteUrl] = useState("");
  const [configNotes, setConfigNotes] = useState("");
  const [showConfig, setShowConfig] = useState(false);
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<number | null>(null);
  const [customQuestion, setCustomQuestion] = useState("");
  const [customAnswer, setCustomAnswer] = useState("");

  const { data: clients } = useQuery<Client[]>({ queryKey: ["/api/clients"] });

  const { data: authStatus } = useQuery<{ connected: boolean }>({
    queryKey: ["/api/analytics/auth/status"],
  });

  const { data: config, isLoading: configLoading } = useQuery<AnalyticsConfig | null>({
    queryKey: ["/api/analytics/config", selectedClientId],
    queryFn: async () => {
      if (!selectedClientId) return null;
      const res = await fetch(`/api/analytics/config/${selectedClientId}`, { credentials: "include" });
      return res.json();
    },
    enabled: !!selectedClientId,
  });

  const { data: snapshots, isLoading: snapshotsLoading } = useQuery<AnalyticsSnapshot[]>({
    queryKey: ["/api/analytics/snapshots", selectedClientId],
    queryFn: async () => {
      if (!selectedClientId) return [];
      const res = await fetch(`/api/analytics/snapshots/${selectedClientId}`, { credentials: "include" });
      return res.json();
    },
    enabled: !!selectedClientId,
  });

  const selectedSnapshot = snapshots?.find(s => s.id === selectedSnapshotId) || snapshots?.[0];

  const saveConfigMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/analytics/config", {
        clientId: selectedClientId,
        ga4PropertyId: ga4PropertyId || null,
        gscSiteUrl: gscSiteUrl || null,
        notes: configNotes || null,
      });
    },
    onSuccess: () => {
      toast({ title: "Configuration sauvegardée" });
      queryClient.invalidateQueries({ queryKey: ["/api/analytics/config", selectedClientId] });
      setShowConfig(false);
    },
    onError: (err: Error) => toast({ title: "Erreur", description: err.message, variant: "destructive" }),
  });

  const fetchDataMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/analytics/fetch-data", {
        clientId: selectedClientId,
        dateFrom,
        dateTo,
      });
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Données récupérées", description: data.errors?.length ? `Avertissements: ${data.errors.join(', ')}` : undefined });
      setSelectedSnapshotId(data.snapshot.id);
      queryClient.invalidateQueries({ queryKey: ["/api/analytics/snapshots", selectedClientId] });
    },
    onError: (err: Error) => {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    },
  });

  const analyzeMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSnapshot) throw new Error("Aucun snapshot sélectionné");
      const clientName = clients?.find(c => c.id === selectedClientId)?.name;
      const res = await apiRequest("POST", "/api/analytics/analyze", {
        snapshotId: selectedSnapshot.id,
        clientName,
      });
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Analyse IA terminée" });
      queryClient.invalidateQueries({ queryKey: ["/api/analytics/snapshots", selectedClientId] });
    },
    onError: (err: Error) => toast({ title: "Erreur", description: err.message, variant: "destructive" }),
  });

  const customQuestionMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSnapshot) throw new Error("Aucun snapshot sélectionné");
      const clientName = clients?.find(c => c.id === selectedClientId)?.name;
      const res = await apiRequest("POST", "/api/analytics/analyze-custom", {
        snapshotId: selectedSnapshot.id,
        question: customQuestion,
        clientName,
      });
      return res.json();
    },
    onSuccess: (data) => {
      setCustomAnswer(data.answer);
      setCustomQuestion("");
    },
    onError: (err: Error) => toast({ title: "Erreur", description: err.message, variant: "destructive" }),
  });

  const deleteSnapshotMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/analytics/snapshot/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Snapshot supprimé" });
      queryClient.invalidateQueries({ queryKey: ["/api/analytics/snapshots", selectedClientId] });
    },
  });

  const aiRecommendations = selectedSnapshot?.aiRecommendations as any;

  const deviceData = (selectedSnapshot?.deviceBreakdown as any[])?.map((d, i) => ({
    name: d.device === 'desktop' ? 'Desktop' : d.device === 'mobile' ? 'Mobile' : d.device === 'tablet' ? 'Tablette' : d.device,
    value: d.sessions,
    fill: COLORS[i % COLORS.length],
  })) || [];

  const topPagesData = (selectedSnapshot?.topPages as any[])?.slice(0, 10) || [];
  const topQueriesData = (selectedSnapshot?.topQueries as any[])?.slice(0, 10) || [];

  const handleClientChange = (value: string) => {
    const id = value === "none" ? null : parseInt(value);
    setSelectedClientId(id);
    setSelectedSnapshotId(null);
    setCustomAnswer("");
    if (id) {
      setShowConfig(false);
    }
  };

  const handleEditConfig = () => {
    setGa4PropertyId(config?.ga4PropertyId || "");
    setGscSiteUrl(config?.gscSiteUrl || "");
    setConfigNotes(config?.notes || "");
    setShowConfig(true);
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Brain className="h-8 w-8 text-purple-500" />
            Analytics Intelligence
          </h1>
          <p className="text-muted-foreground mt-1">
            Récupérez les données Google Analytics et Search Console, analysez-les avec l'IA
          </p>
        </div>
        <div className="flex items-center gap-3">
          {authStatus?.connected ? (
            <Badge variant="default" className="gap-1">
              <Globe className="h-3 w-3" />
              Google connecté
            </Badge>
          ) : (
            <Button
              onClick={async () => {
                try {
                  const res = await fetch("/api/analytics/auth/url", { credentials: "include" });
                  const data = await res.json();
                  if (data.url) window.location.href = data.url;
                } catch {
                  toast({ title: "Erreur", description: "Impossible de générer le lien de connexion Google", variant: "destructive" });
                }
              }}
              className="bg-gradient-to-r from-red-500 to-yellow-500 hover:from-red-600 hover:to-yellow-600 text-white gap-2"
            >
              <Globe className="h-4 w-4" />
              Se connecter à Google
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Client</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Select
                value={selectedClientId?.toString() || "none"}
                onValueChange={handleClientChange}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner un client" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Choisir un client</SelectItem>
                  {clients?.map(c => (
                    <SelectItem key={c.id} value={c.id.toString()}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {selectedClientId && (
                <>
                  {configLoading ? (
                    <Skeleton className="h-20 w-full" />
                  ) : config?.ga4PropertyId || config?.gscSiteUrl ? (
                    <div className="p-3 rounded-lg bg-muted/50 space-y-1">
                      {config.ga4PropertyId && (
                        <div className="flex items-center gap-2 text-sm">
                          <BarChart3 className="h-3.5 w-3.5 text-blue-500" />
                          <span className="text-muted-foreground">GA4:</span>
                          <span className="font-mono text-xs">{config.ga4PropertyId}</span>
                        </div>
                      )}
                      {config.gscSiteUrl && (
                        <div className="flex items-center gap-2 text-sm">
                          <Search className="h-3.5 w-3.5 text-green-500" />
                          <span className="text-muted-foreground">GSC:</span>
                          <span className="font-mono text-xs truncate">{config.gscSiteUrl}</span>
                        </div>
                      )}
                      <Button variant="ghost" size="sm" className="w-full mt-2" onClick={handleEditConfig}>
                        <Settings className="h-3.5 w-3.5 mr-1" /> Modifier
                      </Button>
                    </div>
                  ) : (
                    <Button variant="outline" className="w-full" onClick={() => setShowConfig(true)}>
                      <Settings className="h-4 w-4 mr-2" /> Configurer Analytics
                    </Button>
                  )}

                  {showConfig && (
                    <div className="space-y-3 p-3 border rounded-lg">
                      <div className="space-y-1">
                        <Label className="text-xs">GA4 Property ID</Label>
                        <Input
                          placeholder="ex: 123456789"
                          value={ga4PropertyId}
                          onChange={(e) => setGa4PropertyId(e.target.value)}
                          className="text-sm"
                        />
                        <p className="text-[10px] text-muted-foreground">Admin GA4 → Propriété → ID de la propriété</p>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Search Console URL</Label>
                        <Input
                          placeholder="ex: https://example.com"
                          value={gscSiteUrl}
                          onChange={(e) => setGscSiteUrl(e.target.value)}
                          className="text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Notes</Label>
                        <Textarea
                          placeholder="Notes..."
                          value={configNotes}
                          onChange={(e) => setConfigNotes(e.target.value)}
                          className="text-sm"
                          rows={2}
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => saveConfigMutation.mutate()} disabled={saveConfigMutation.isPending} className="flex-1">
                          {saveConfigMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Sauvegarder"}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setShowConfig(false)}>Annuler</Button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label className="text-xs">Période</Label>
                    <div className="flex gap-2">
                      <Input
                        type="date"
                        value={dateFrom}
                        onChange={(e) => setDateFrom(e.target.value)}
                        className="text-xs"
                      />
                      <Input
                        type="date"
                        value={dateTo}
                        onChange={(e) => setDateTo(e.target.value)}
                        className="text-xs"
                      />
                    </div>
                  </div>

                  <Button
                    className="w-full"
                    onClick={() => fetchDataMutation.mutate()}
                    disabled={fetchDataMutation.isPending || (!config?.ga4PropertyId && !config?.gscSiteUrl)}
                  >
                    {fetchDataMutation.isPending ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Récupération...</>
                    ) : (
                      <><RefreshCw className="h-4 w-4 mr-2" /> Récupérer les données</>
                    )}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>

          {selectedClientId && snapshots && snapshots.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Historique</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 max-h-[300px] overflow-y-auto">
                {snapshots.map(snap => (
                  <div
                    key={snap.id}
                    className={`p-2 rounded-md cursor-pointer transition-colors text-xs flex items-center justify-between group ${
                      (selectedSnapshotId || snapshots[0]?.id) === snap.id
                        ? "bg-primary/10 border border-primary"
                        : "hover:bg-muted"
                    }`}
                    onClick={() => setSelectedSnapshotId(snap.id)}
                  >
                    <div>
                      <div className="font-medium">{snap.dateFrom} → {snap.dateTo}</div>
                      <Badge variant="outline" className="text-[10px] mt-0.5">{snap.source}</Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100"
                      onClick={(e) => { e.stopPropagation(); deleteSnapshotMutation.mutate(snap.id); }}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="lg:col-span-3 space-y-4">
          {!selectedClientId ? (
            <Card className="h-[400px] flex items-center justify-center">
              <div className="text-center text-muted-foreground">
                <Brain className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Sélectionnez un client pour commencer l'analyse</p>
              </div>
            </Card>
          ) : !selectedSnapshot ? (
            <Card className="h-[400px] flex items-center justify-center">
              <div className="text-center text-muted-foreground space-y-2">
                <BarChart3 className="h-12 w-12 mx-auto opacity-50" />
                <p>Configurez les sources de données puis cliquez sur "Récupérer les données"</p>
                <p className="text-xs">Vous aurez besoin de votre GA4 Property ID et/ou URL Search Console</p>
              </div>
            </Card>
          ) : (
            <Tabs defaultValue="overview">
              <TabsList>
                <TabsTrigger value="overview">Vue d'ensemble</TabsTrigger>
                <TabsTrigger value="pages">Pages & Requêtes</TabsTrigger>
                <TabsTrigger value="audience">Audience</TabsTrigger>
                <TabsTrigger value="ai">Analyse IA</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {selectedSnapshot.sessions !== null && (
                    <MetricCard title="Sessions" value={selectedSnapshot.sessions?.toLocaleString() || '0'} icon={Eye} color="#3B82F6" />
                  )}
                  {selectedSnapshot.users !== null && (
                    <MetricCard title="Utilisateurs" value={selectedSnapshot.users?.toLocaleString() || '0'} icon={Users} color="#10B981" />
                  )}
                  {selectedSnapshot.pageviews !== null && (
                    <MetricCard title="Pages vues" value={selectedSnapshot.pageviews?.toLocaleString() || '0'} icon={BarChart3} color="#F59E0B" />
                  )}
                  {selectedSnapshot.bounceRate !== null && (
                    <MetricCard title="Taux de rebond" value={`${(Number(selectedSnapshot.bounceRate) * 100).toFixed(1)}%`} icon={TrendingDown} color="#EF4444" />
                  )}
                  {selectedSnapshot.totalClicks !== null && (
                    <MetricCard title="Clics (GSC)" value={selectedSnapshot.totalClicks?.toLocaleString() || '0'} icon={MousePointer} color="#8B5CF6" />
                  )}
                  {selectedSnapshot.totalImpressions !== null && (
                    <MetricCard title="Impressions" value={selectedSnapshot.totalImpressions?.toLocaleString() || '0'} icon={Eye} color="#EC4899" />
                  )}
                  {selectedSnapshot.avgCtr !== null && (
                    <MetricCard title="CTR moyen" value={`${(Number(selectedSnapshot.avgCtr) * 100).toFixed(2)}%`} icon={TrendingUp} color="#14B8A6" />
                  )}
                  {selectedSnapshot.avgPosition !== null && (
                    <MetricCard title="Position moyenne" value={Number(selectedSnapshot.avgPosition).toFixed(1)} icon={Search} color="#F97316" />
                  )}
                </div>

                {selectedSnapshot.avgSessionDuration !== null && selectedSnapshot.conversions !== null && (
                  <div className="grid grid-cols-2 gap-3">
                    <MetricCard
                      title="Durée moy. session"
                      value={`${Math.floor(Number(selectedSnapshot.avgSessionDuration) / 60)}m ${Math.round(Number(selectedSnapshot.avgSessionDuration) % 60)}s`}
                      icon={Calendar}
                      color="#6366F1"
                    />
                    <MetricCard title="Conversions" value={selectedSnapshot.conversions?.toLocaleString() || '0'} icon={CheckCircle} color="#22C55E" />
                  </div>
                )}

                {deviceData.length > 0 && (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Répartition par appareil</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="h-[200px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={deviceData}
                              cx="50%"
                              cy="50%"
                              innerRadius={50}
                              outerRadius={80}
                              dataKey="value"
                              label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                            >
                              {deviceData.map((entry, i) => (
                                <Cell key={i} fill={COLORS[i % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="pages" className="space-y-4">
                {topPagesData.length > 0 && (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Top Pages</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {topPagesData.map((page: any, i: number) => (
                          <div key={i} className="flex items-center justify-between p-2 rounded-md hover:bg-muted text-sm">
                            <div className="flex-1 min-w-0">
                              <p className="font-mono text-xs truncate">{page.path || page.page}</p>
                            </div>
                            <div className="flex items-center gap-4 text-xs text-muted-foreground ml-4">
                              {page.pageviews !== undefined && <span>{page.pageviews} vues</span>}
                              {page.clicks !== undefined && <span>{page.clicks} clics</span>}
                              {page.impressions !== undefined && <span>{page.impressions} imp.</span>}
                              {page.position !== undefined && <Badge variant="outline">Pos. {page.position.toFixed(1)}</Badge>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {topQueriesData.length > 0 && (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Top Requêtes Search Console</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {topQueriesData.map((query: any, i: number) => (
                          <div key={i} className="flex items-center justify-between p-2 rounded-md hover:bg-muted text-sm">
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <Badge variant="secondary" className="shrink-0 text-xs">{i + 1}</Badge>
                              <p className="truncate">{query.query}</p>
                            </div>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground ml-4">
                              <span>{query.clicks} clics</span>
                              <span>{query.impressions} imp.</span>
                              <span>CTR {(query.ctr * 100).toFixed(1)}%</span>
                              <Badge variant="outline">Pos. {query.position.toFixed(1)}</Badge>
                            </div>
                          </div>
                        ))}
                      </div>

                      {topQueriesData.length > 5 && (
                        <div className="h-[300px] mt-4">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={topQueriesData.slice(0, 10)} layout="vertical">
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis type="number" />
                              <YAxis dataKey="query" type="category" width={150} tick={{ fontSize: 11 }} />
                              <Tooltip />
                              <Bar dataKey="clicks" fill="#3B82F6" name="Clics" />
                              <Bar dataKey="impressions" fill="#10B981" name="Impressions" />
                              <Legend />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="audience" className="space-y-4">
                {(selectedSnapshot.countryBreakdown as any[])?.length > 0 && (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Top Pays</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={(selectedSnapshot.countryBreakdown as any[])?.slice(0, 10)}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="country" tick={{ fontSize: 11 }} />
                            <YAxis />
                            <Tooltip />
                            <Bar dataKey="sessions" fill="#3B82F6" name="Sessions" />
                            <Bar dataKey="users" fill="#10B981" name="Utilisateurs" />
                            <Legend />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {deviceData.length > 0 && (
                  <div className="grid grid-cols-3 gap-3">
                    {deviceData.map((d, i) => (
                      <Card key={i}>
                        <CardContent className="p-4 text-center">
                          {d.name === 'Desktop' ? <Monitor className="h-8 w-8 mx-auto mb-2 text-blue-500" /> :
                           d.name === 'Mobile' ? <Smartphone className="h-8 w-8 mx-auto mb-2 text-green-500" /> :
                           <Tablet className="h-8 w-8 mx-auto mb-2 text-amber-500" />}
                          <p className="font-bold text-lg">{d.value?.toLocaleString()}</p>
                          <p className="text-xs text-muted-foreground">{d.name}</p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}

                {selectedSnapshot.newUsers !== null && selectedSnapshot.users !== null && (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Nouveaux vs. Existants</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="h-[200px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={[
                                { name: 'Nouveaux', value: selectedSnapshot.newUsers || 0 },
                                { name: 'Existants', value: (selectedSnapshot.users || 0) - (selectedSnapshot.newUsers || 0) },
                              ]}
                              cx="50%"
                              cy="50%"
                              innerRadius={50}
                              outerRadius={80}
                              dataKey="value"
                              label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                            >
                              <Cell fill="#3B82F6" />
                              <Cell fill="#10B981" />
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="ai" className="space-y-4">
                <div className="flex gap-3">
                  <Button
                    onClick={() => analyzeMutation.mutate()}
                    disabled={analyzeMutation.isPending}
                    className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                  >
                    {analyzeMutation.isPending ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Analyse en cours...</>
                    ) : (
                      <><Sparkles className="h-4 w-4 mr-2" /> Analyser avec l'IA</>
                    )}
                  </Button>
                </div>

                {aiRecommendations ? (
                  <div className="space-y-4">
                    {aiRecommendations.summary && (
                      <Card className="border-purple-200 dark:border-purple-800 bg-purple-50/50 dark:bg-purple-950/20">
                        <CardContent className="p-4">
                          <div className="flex items-start gap-2">
                            <Brain className="h-5 w-5 text-purple-500 mt-0.5 shrink-0" />
                            <p className="text-sm">{aiRecommendations.summary}</p>
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    {aiRecommendations.kpiAnalysis?.length > 0 && (
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm flex items-center gap-2">
                            <BarChart3 className="h-4 w-4" /> Analyse des KPIs
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-2">
                            {aiRecommendations.kpiAnalysis.map((kpi: any, i: number) => (
                              <div key={i} className="flex items-start gap-3 p-2 rounded-md bg-muted/50">
                                {kpi.status === 'good' ? <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 shrink-0" /> :
                                 kpi.status === 'warning' ? <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" /> :
                                 kpi.status === 'critical' ? <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" /> :
                                 <Info className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />}
                                <div className="flex-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium text-sm">{kpi.kpi}</span>
                                    <Badge variant="outline" className="text-xs">{kpi.value}</Badge>
                                  </div>
                                  <p className="text-xs text-muted-foreground mt-0.5">{kpi.interpretation}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    {aiRecommendations.recommendations?.length > 0 && (
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm flex items-center gap-2">
                            <Sparkles className="h-4 w-4" /> Préconisations
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-3">
                            {aiRecommendations.recommendations.map((rec: any, i: number) => (
                              <div key={i} className="p-3 rounded-lg border">
                                <div className="flex items-center gap-2 mb-1">
                                  <Badge
                                    variant={rec.priority === 'haute' ? 'destructive' : rec.priority === 'moyenne' ? 'default' : 'secondary'}
                                    className="text-[10px]"
                                  >
                                    {rec.priority}
                                  </Badge>
                                  <Badge variant="outline" className="text-[10px]">{rec.category}</Badge>
                                  <span className="font-medium text-sm">{rec.title}</span>
                                </div>
                                <p className="text-xs text-muted-foreground">{rec.description}</p>
                                {rec.expectedImpact && (
                                  <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                                    <TrendingUp className="h-3 w-3" /> {rec.expectedImpact}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    {aiRecommendations.uiUxRecommendations?.length > 0 && (
                      <Card className="border-indigo-200 dark:border-indigo-800">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm flex items-center gap-2 text-indigo-700 dark:text-indigo-400">
                            <Palette className="h-4 w-4" /> Préconisations UI / UX
                          </CardTitle>
                          <CardDescription className="text-xs">Recommandations d'interface et d'expérience utilisateur basées sur les données analytics</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-3">
                            {aiRecommendations.uiUxRecommendations.map((rec: any, i: number) => {
                              const areaIcons: Record<string, any> = {
                                'Navigation': Navigation, 'Layout': Layout, 'Performance': Zap,
                                'Mobile': Smartphone, 'Accessibilité': Accessibility, 'Formulaires': MousePointerClick,
                                'CTA': MousePointerClick, 'Contenu visuel': Eye, 'Temps de chargement': Zap,
                                'Parcours utilisateur': Navigation,
                              };
                              const AreaIcon = areaIcons[rec.area] || Layout;
                              return (
                                <div key={i} className="p-3 rounded-lg border border-indigo-100 dark:border-indigo-900 bg-indigo-50/30 dark:bg-indigo-950/20">
                                  <div className="flex items-center gap-2 mb-2">
                                    <Badge
                                      variant={rec.priority === 'haute' ? 'destructive' : rec.priority === 'moyenne' ? 'default' : 'secondary'}
                                      className="text-[10px]"
                                    >
                                      {rec.priority}
                                    </Badge>
                                    <Badge variant="outline" className="text-[10px] border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-400">
                                      <AreaIcon className="h-3 w-3 mr-1" />{rec.area}
                                    </Badge>
                                    <span className="font-medium text-sm">{rec.title}</span>
                                  </div>
                                  <div className="space-y-1.5 ml-1">
                                    <div className="flex items-start gap-2">
                                      <AlertTriangle className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0" />
                                      <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Problème :</span> {rec.problem}</p>
                                    </div>
                                    <div className="flex items-start gap-2">
                                      <CheckCircle className="h-3.5 w-3.5 text-indigo-500 mt-0.5 shrink-0" />
                                      <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Solution :</span> {rec.solution}</p>
                                    </div>
                                    <div className="flex items-start gap-2">
                                      <BarChart3 className="h-3.5 w-3.5 text-blue-500 mt-0.5 shrink-0" />
                                      <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Justification :</span> {rec.justification}</p>
                                    </div>
                                    {rec.expectedImpact && (
                                      <div className="flex items-start gap-2">
                                        <TrendingUp className="h-3.5 w-3.5 text-green-500 mt-0.5 shrink-0" />
                                        <p className="text-xs text-green-600 dark:text-green-400"><span className="font-medium">Impact attendu :</span> {rec.expectedImpact}</p>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                      {aiRecommendations.opportunities?.length > 0 && (
                        <Card>
                          <CardHeader className="pb-2">
                            <CardTitle className="text-sm text-green-600 flex items-center gap-2">
                              <TrendingUp className="h-4 w-4" /> Opportunités
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <ul className="space-y-1">
                              {aiRecommendations.opportunities.map((opp: string, i: number) => (
                                <li key={i} className="text-xs flex items-start gap-1.5">
                                  <CheckCircle className="h-3 w-3 text-green-500 mt-0.5 shrink-0" />
                                  {opp}
                                </li>
                              ))}
                            </ul>
                          </CardContent>
                        </Card>
                      )}
                      {aiRecommendations.risks?.length > 0 && (
                        <Card>
                          <CardHeader className="pb-2">
                            <CardTitle className="text-sm text-red-600 flex items-center gap-2">
                              <AlertTriangle className="h-4 w-4" /> Risques
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <ul className="space-y-1">
                              {aiRecommendations.risks.map((risk: string, i: number) => (
                                <li key={i} className="text-xs flex items-start gap-1.5">
                                  <AlertTriangle className="h-3 w-3 text-red-500 mt-0.5 shrink-0" />
                                  {risk}
                                </li>
                              ))}
                            </ul>
                          </CardContent>
                        </Card>
                      )}
                    </div>
                  </div>
                ) : (
                  <Card className="border-dashed">
                    <CardContent className="p-8 text-center text-muted-foreground">
                      <Sparkles className="h-10 w-10 mx-auto mb-3 opacity-50" />
                      <p>Cliquez sur "Analyser avec l'IA" pour obtenir des préconisations</p>
                      <p className="text-xs mt-1">L'IA analysera les données de trafic, positionnement et comportement utilisateur</p>
                    </CardContent>
                  </Card>
                )}

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <MessageSquare className="h-4 w-4" /> Question personnalisée
                    </CardTitle>
                    <CardDescription className="text-xs">Posez une question sur les données analytics</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex gap-2">
                      <Input
                        placeholder="ex: Quelles pages devraient être optimisées en priorité ?"
                        value={customQuestion}
                        onChange={(e) => setCustomQuestion(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter' && customQuestion.trim()) customQuestionMutation.mutate(); }}
                        className="text-sm"
                      />
                      <Button
                        size="icon"
                        onClick={() => customQuestionMutation.mutate()}
                        disabled={customQuestionMutation.isPending || !customQuestion.trim()}
                      >
                        {customQuestionMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      </Button>
                    </div>
                    {customAnswer && (
                      <div className="p-3 rounded-lg bg-muted/50 border">
                        <div className="flex items-start gap-2">
                          <Brain className="h-4 w-4 text-purple-500 mt-0.5 shrink-0" />
                          <div className="text-sm whitespace-pre-wrap">{customAnswer}</div>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>
    </div>
  );
}
