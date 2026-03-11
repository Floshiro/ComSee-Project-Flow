import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  TrendingUp, TrendingDown, Minus, Plus, RefreshCw, Trash2,
  Search, Globe, ChevronDown, ChevronUp, AlertCircle, CheckCircle2,
  Clock, MousePointerClick, Eye, Upload, ExternalLink, Filter
} from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import type { KeywordTracker } from "@shared/schema";

interface TrackerWithClient extends KeywordTracker {
  clientName: string | null;
}

interface Client { id: number; name: string; }
interface SiteInfo { clientId: number; gscSiteUrl: string; clientName: string | null; }
interface StatusData { connected: boolean; sites: SiteInfo[]; }

function PositionBadge({ pos }: { pos: number | null | undefined }) {
  if (pos == null) return <Badge variant="secondary" className="text-xs">—</Badge>;
  if (pos <= 3) return <Badge className="bg-green-600 text-white text-xs">#{pos}</Badge>;
  if (pos <= 10) return <Badge className="bg-blue-600 text-white text-xs">#{pos}</Badge>;
  if (pos <= 20) return <Badge className="bg-yellow-600 text-white text-xs">#{pos}</Badge>;
  return <Badge variant="outline" className="text-xs text-muted-foreground">#{pos}</Badge>;
}

function PositionChange({ curr, prev }: { curr?: number | null; prev?: number | null }) {
  if (curr == null || prev == null) return null;
  const diff = prev - curr;
  if (diff === 0) return <span className="text-gray-400 text-xs flex items-center gap-0.5"><Minus className="h-3 w-3" />0</span>;
  if (diff > 0) return <span className="text-green-600 text-xs font-semibold flex items-center gap-0.5"><TrendingUp className="h-3 w-3" />+{diff}</span>;
  return <span className="text-red-500 text-xs font-semibold flex items-center gap-0.5"><TrendingDown className="h-3 w-3" />{diff}</span>;
}

function HistoryChart({ trackerId }: { trackerId: number }) {
  const { data: history = [] } = useQuery<any[]>({
    queryKey: ["/api/rank-tracker", trackerId, "history"],
    queryFn: () => fetch(`/api/rank-tracker/${trackerId}/history?limit=60`).then(r => r.json()),
  });

  if (history.length < 2) return <p className="text-xs text-muted-foreground py-3 text-center">Pas assez de données pour le graphique (min. 2 points).</p>;

  const chartData = [...history].reverse().map((h: any) => ({
    date: new Date(h.checkedAt).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }),
    position: h.position,
    clicks: h.clicks,
    impressions: h.impressions,
  }));

  const maxPos = Math.max(...chartData.filter(d => d.position != null).map(d => d.position!), 50);

  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs text-muted-foreground mb-1">Évolution de la position</p>
        <ResponsiveContainer width="100%" height={110}>
          <LineChart data={chartData} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="date" tick={{ fontSize: 9 }} />
            <YAxis reversed domain={[1, maxPos]} tick={{ fontSize: 9 }} width={22} />
            <Tooltip formatter={(v: any) => [`#${v}`, "Position"]} />
            <Line type="monotone" dataKey="position" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 2 }} connectNulls={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div>
        <p className="text-xs text-muted-foreground mb-1">Clics & Impressions</p>
        <ResponsiveContainer width="100%" height={80}>
          <LineChart data={chartData} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="date" tick={{ fontSize: 9 }} />
            <YAxis tick={{ fontSize: 9 }} width={28} />
            <Tooltip />
            <Line type="monotone" dataKey="clicks" stroke="#10b981" strokeWidth={1.5} dot={false} name="Clics" />
            <Line type="monotone" dataKey="impressions" stroke="#6366f1" strokeWidth={1.5} dot={false} name="Impressions" />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function TrackerRow({
  tracker, onCheck, onDelete, isChecking
}: {
  tracker: TrackerWithClient;
  onCheck: (id: number) => void;
  onDelete: (id: number) => void;
  isChecking: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="border rounded-lg overflow-hidden bg-card">
      <div className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/30 transition-colors">
        <div className="flex-1 min-w-0">
          <span className="font-medium text-sm truncate block">{tracker.keyword}</span>
          {tracker.clientName && (
            <span className="text-xs text-muted-foreground">{tracker.clientName}</span>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1">
            <PositionBadge pos={tracker.currentPosition} />
            <PositionChange curr={tracker.currentPosition} prev={tracker.previousPosition} />
          </div>
          <div className="text-xs text-muted-foreground hidden lg:block w-28 text-right">
            {tracker.lastCheckedAt
              ? new Date(tracker.lastCheckedAt).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
              : <span className="text-yellow-600">Non vérifié</span>}
          </div>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" onClick={() => onCheck(tracker.id)} disabled={isChecking} className="h-7 w-7 p-0">
              <RefreshCw className={`h-3 w-3 ${isChecking ? "animate-spin" : ""}`} />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setExpanded(!expanded)} className="h-7 w-7 p-0">
              {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onDelete(tracker.id)} className="h-7 w-7 p-0 text-destructive hover:text-destructive">
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>

      {expanded && (
        <div className="border-t px-3 py-3 bg-muted/10">
          <HistoryChart trackerId={tracker.id} />
          {tracker.notes && <p className="text-xs text-muted-foreground mt-2 italic">{tracker.notes}</p>}
        </div>
      )}
    </div>
  );
}

export default function RankTracker() {
  const { toast } = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [addMode, setAddMode] = useState<"single" | "bulk">("bulk");
  const [filterClient, setFilterClient] = useState("all");
  const [searchKw, setSearchKw] = useState("");
  const [checkingIds, setCheckingIds] = useState<Set<number>>(new Set());
  const [form, setForm] = useState({ keyword: "", keywords: "", clientId: "", gscSiteUrl: "", notes: "" });

  const { data: status } = useQuery<StatusData>({
    queryKey: ["/api/rank-tracker/status"],
    queryFn: () => fetch("/api/rank-tracker/status").then(r => r.json()),
  });

  const { data: trackers = [], isLoading } = useQuery<TrackerWithClient[]>({
    queryKey: ["/api/rank-tracker"],
  });

  const { data: clients = [] } = useQuery<Client[]>({ queryKey: ["/api/clients"] });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/rank-tracker", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rank-tracker"] });
      toast({ title: "Mot-clé ajouté ✓" });
      setShowAdd(false);
      setForm({ keyword: "", keywords: "", clientId: "", gscSiteUrl: "", notes: "" });
    },
    onError: (e: any) => toast({ title: "Erreur lors de l'ajout", variant: "destructive" }),
  });

  const bulkCreateMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/rank-tracker/bulk", data),
    onSuccess: async (res) => {
      const data = await res.json();
      queryClient.invalidateQueries({ queryKey: ["/api/rank-tracker"] });
      toast({ title: `${data.count} mot(s)-clé(s) importé(s) ✓` });
      setShowAdd(false);
      setForm({ keyword: "", keywords: "", clientId: "", gscSiteUrl: "", notes: "" });
    },
    onError: () => toast({ title: "Erreur lors de l'import", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/rank-tracker/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rank-tracker"] });
      toast({ title: "Supprimé" });
    },
  });

  const checkAllMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/rank-tracker/check-all"),
    onSuccess: async (res) => {
      const data = await res.json();
      queryClient.invalidateQueries({ queryKey: ["/api/rank-tracker"] });
      if (data.error) { toast({ title: data.error, variant: "destructive" }); return; }
      toast({ title: `${data.keywordsChecked} position(s) mises à jour sur ${data.sitesChecked} site(s)${data.keywordsNotFound ? ` — ${data.keywordsNotFound} non trouvés` : ""}` });
    },
    onError: () => toast({ title: "Erreur de vérification", variant: "destructive" }),
  });

  const checkOne = async (id: number) => {
    if (!status?.connected) {
      toast({ title: "Google Search Console non connecté. Connectez votre compte dans Analytics Intelligence.", variant: "destructive" });
      return;
    }
    setCheckingIds(prev => new Set(prev).add(id));
    try {
      const res = await fetch(`/api/rank-tracker/${id}/check`, { method: "POST" });
      const data = await res.json();
      if (data.error) { toast({ title: data.error, variant: "destructive" }); }
      else {
        queryClient.invalidateQueries({ queryKey: ["/api/rank-tracker"] });
        queryClient.invalidateQueries({ queryKey: ["/api/rank-tracker", id, "history"] });
        toast({ title: data.position != null ? `Position : #${data.position} ✓` : "Mot-clé non trouvé dans GSC (période récente)" });
      }
    } catch { toast({ title: "Erreur", variant: "destructive" }); }
    finally { setCheckingIds(prev => { const s = new Set(prev); s.delete(id); return s; }); }
  };

  const handleAdd = () => {
    if (addMode === "single") {
      createMutation.mutate({
        keyword: form.keyword,
        clientId: form.clientId || undefined,
        gscSiteUrl: form.gscSiteUrl || undefined,
        notes: form.notes,
      });
    } else {
      const keywords = form.keywords.split("\n").map(k => k.trim()).filter(Boolean);
      bulkCreateMutation.mutate({
        keywords,
        clientId: form.clientId || undefined,
        gscSiteUrl: form.gscSiteUrl || undefined,
        notes: form.notes,
      });
    }
  };

  // Filtrage + recherche
  const filtered = trackers
    .filter(t => filterClient === "all" ? true : filterClient === "none" ? !t.clientId : String(t.clientId) === filterClient)
    .filter(t => !searchKw || t.keyword.toLowerCase().includes(searchKw.toLowerCase()));

  // Groupement par site (gscSiteUrl ou clientName)
  const grouped = filtered.reduce((acc, t) => {
    const key = t.gscSiteUrl || t.clientName || "Sans site configuré";
    if (!acc[key]) acc[key] = [];
    acc[key].push(t);
    return acc;
  }, {} as Record<string, TrackerWithClient[]>);

  const stats = {
    total: trackers.length,
    top3: trackers.filter(t => t.currentPosition != null && t.currentPosition <= 3).length,
    top10: trackers.filter(t => t.currentPosition != null && t.currentPosition <= 10).length,
    checked: trackers.filter(t => t.lastCheckedAt != null).length,
  };

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Search className="h-6 w-6" />Suivi de Positions Google</h1>
          <p className="text-muted-foreground text-sm mt-1">Via Google Search Console — gratuit et illimité</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={() => checkAllMutation.mutate()} disabled={checkAllMutation.isPending || !status?.connected}>
            <RefreshCw className={`h-4 w-4 mr-2 ${checkAllMutation.isPending ? "animate-spin" : ""}`} />
            {checkAllMutation.isPending ? "Mise à jour..." : "Tout mettre à jour"}
          </Button>
          <Button onClick={() => setShowAdd(true)}>
            <Plus className="h-4 w-4 mr-2" />Ajouter des mots-clés
          </Button>
        </div>
      </div>

      {/* Statut GSC */}
      {status && !status.connected && (
        <div className="flex items-start gap-3 p-4 rounded-lg border bg-yellow-50 dark:bg-yellow-950 border-yellow-300 dark:border-yellow-700">
          <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5 shrink-0" />
          <div className="text-sm">
            <p className="font-semibold text-yellow-800 dark:text-yellow-200">Google Search Console non connecté</p>
            <p className="text-yellow-700 dark:text-yellow-300 mt-1">
              Connectez votre compte Google depuis la page{" "}
              <a href="/analytics-intelligence" className="underline font-medium">Analytics Intelligence <ExternalLink className="inline h-3 w-3" /></a>{" "}
              pour activer la vérification des positions.
            </p>
          </div>
        </div>
      )}

      {status?.connected && (
        <div className="flex items-center justify-between p-3 rounded-lg border bg-green-50 dark:bg-green-950 border-green-200 dark:border-green-800">
          <div className="flex items-center gap-2 text-sm text-green-700 dark:text-green-300">
            <CheckCircle2 className="h-4 w-4" />
            Google Search Console connecté — {status.sites.length} site(s) configuré(s)
          </div>
          <div className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
            <Clock className="h-3 w-3" />
            Données GSC avec ~3 jours de délai
          </div>
        </div>
      )}

      {/* Stats */}
      {trackers.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Mots-clés suivis", value: stats.total, color: "" },
            { label: "Top 3 🏆", value: stats.top3, color: "text-green-600" },
            { label: "Top 10", value: stats.top10, color: "text-blue-600" },
            { label: "Vérifiés", value: `${stats.checked}/${stats.total}`, color: "text-muted-foreground" },
          ].map(s => (
            <Card key={s.label}><CardContent className="p-3 text-center">
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </CardContent></Card>
          ))}
        </div>
      )}

      {/* Filtres */}
      {trackers.length > 0 && (
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-48 max-w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher un mot-clé..."
              value={searchKw}
              onChange={e => setSearchKw(e.target.value)}
              className="pl-8 h-9 text-sm"
            />
          </div>
          <Select value={filterClient} onValueChange={setFilterClient}>
            <SelectTrigger className="w-44 h-9 text-sm">
              <SelectValue placeholder="Tous les clients" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les clients</SelectItem>
              <SelectItem value="none">Sans client</SelectItem>
              {clients.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {(searchKw || filterClient !== "all") && (
            <span className="text-xs text-muted-foreground">{filtered.length} résultat(s)</span>
          )}
        </div>
      )}

      {/* Liste */}
      {isLoading ? (
        <p className="text-muted-foreground text-sm">Chargement...</p>
      ) : filtered.length === 0 && trackers.length > 0 ? (
        <p className="text-muted-foreground text-sm text-center py-8">Aucun résultat pour cette recherche.</p>
      ) : trackers.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Search className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="font-medium text-muted-foreground">Aucun mot-clé suivi</p>
            <p className="text-sm text-muted-foreground mt-1">Importez vos mots-clés pour commencer le suivi via Google Search Console</p>
            <Button className="mt-4" onClick={() => setShowAdd(true)}>
              <Upload className="h-4 w-4 mr-2" />Importer des mots-clés
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([siteKey, siteTrackers]) => (
            <div key={siteKey}>
              <div className="flex items-center gap-2 mb-2">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <h3 className="font-semibold text-sm">{siteKey}</h3>
                <Badge variant="secondary" className="text-xs">{siteTrackers.length} mot{siteTrackers.length > 1 ? "s" : ""}-clé{siteTrackers.length > 1 ? "s" : ""}</Badge>
                <div className="flex items-center gap-3 ml-2 text-xs text-muted-foreground">
                  <span className="text-green-600 font-medium">
                    Top3: {siteTrackers.filter(t => t.currentPosition && t.currentPosition <= 3).length}
                  </span>
                  <span className="text-blue-600 font-medium">
                    Top10: {siteTrackers.filter(t => t.currentPosition && t.currentPosition <= 10).length}
                  </span>
                </div>
              </div>
              <div className="space-y-1.5">
                {siteTrackers.map(t => (
                  <TrackerRow key={t.id} tracker={t} onCheck={checkOne} onDelete={id => deleteMutation.mutate(id)} isChecking={checkingIds.has(t.id)} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Dialog Ajout */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Ajouter des mots-clés à suivre</DialogTitle>
            <DialogDescription>Les positions seront récupérées depuis Google Search Console.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <Tabs value={addMode} onValueChange={v => setAddMode(v as "single" | "bulk")}>
              <TabsList className="grid grid-cols-2 w-full">
                <TabsTrigger value="single">Un mot-clé</TabsTrigger>
                <TabsTrigger value="bulk">Import en masse</TabsTrigger>
              </TabsList>
              <TabsContent value="single" className="mt-3 space-y-3">
                <div className="space-y-1.5">
                  <Label>Mot-clé <span className="text-destructive">*</span></Label>
                  <Input placeholder="ex: plombier paris urgence" value={form.keyword} onChange={e => setForm({ ...form, keyword: e.target.value })} />
                </div>
              </TabsContent>
              <TabsContent value="bulk" className="mt-3 space-y-3">
                <div className="space-y-1.5">
                  <Label>Mots-clés <span className="text-destructive">*</span></Label>
                  <Textarea
                    placeholder={"plombier paris\ndépannage chauffe-eau\ninstallation radiateur\n..."}
                    value={form.keywords}
                    onChange={e => setForm({ ...form, keywords: e.target.value })}
                    rows={8}
                    className="font-mono text-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                    {form.keywords.split("\n").filter(k => k.trim()).length} mot(s)-clé(s) · Un par ligne
                  </p>
                </div>
              </TabsContent>
            </Tabs>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Client</Label>
                <Select value={form.clientId} onValueChange={v => setForm({ ...form, clientId: v })}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Sélectionner..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Aucun</SelectItem>
                    {clients.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Hérite du site GSC configuré</p>
              </div>
              <div className="space-y-1.5">
                <Label>Site GSC (override)</Label>
                <Input
                  placeholder="https://monsite.fr/"
                  value={form.gscSiteUrl}
                  onChange={e => setForm({ ...form, gscSiteUrl: e.target.value })}
                  className="h-9 text-sm"
                />
                <p className="text-xs text-muted-foreground">Si différent du client</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Notes (optionnel)</Label>
              <Input placeholder="Catégorie, contexte..." value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
            </div>

            {status?.sites && status.sites.length > 0 && !form.clientId && !form.gscSiteUrl && (
              <div className="p-3 bg-blue-50 dark:bg-blue-950 rounded border border-blue-200 dark:border-blue-800 text-xs text-blue-800 dark:text-blue-200">
                <p className="font-medium mb-1">Sites GSC disponibles :</p>
                {status.sites.map(s => <p key={s.clientId}>· {s.clientName} → {s.gscSiteUrl}</p>)}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>Annuler</Button>
            <Button
              onClick={handleAdd}
              disabled={
                (addMode === "single" ? !form.keyword : form.keywords.split("\n").filter(k => k.trim()).length === 0) ||
                createMutation.isPending || bulkCreateMutation.isPending
              }
            >
              {createMutation.isPending || bulkCreateMutation.isPending ? "Import..." : (
                addMode === "bulk"
                  ? `Importer ${form.keywords.split("\n").filter(k => k.trim()).length} mot(s)-clé(s)`
                  : "Ajouter"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
