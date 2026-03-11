import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  TrendingUp, TrendingDown, Minus, Plus, RefreshCw, Trash2,
  Search, Globe, ChevronDown, ChevronUp, AlertCircle, CheckCircle2,
  BarChart2, ExternalLink
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from "recharts";
import type { KeywordTracker } from "@shared/schema";

interface TrackerWithClient extends KeywordTracker {
  clientName: string | null;
}

interface Client { id: number; name: string; }

const COUNTRIES = [
  { value: "fr", label: "🇫🇷 France" },
  { value: "be", label: "🇧🇪 Belgique" },
  { value: "ch", label: "🇨🇭 Suisse" },
  { value: "us", label: "🇺🇸 États-Unis" },
  { value: "gb", label: "🇬🇧 Royaume-Uni" },
  { value: "de", label: "🇩🇪 Allemagne" },
  { value: "es", label: "🇪🇸 Espagne" },
  { value: "it", label: "🇮🇹 Italie" },
];

function PositionBadge({ position }: { position: number | null | undefined }) {
  if (position == null) return <Badge variant="secondary">Non trouvé</Badge>;
  if (position <= 3) return <Badge className="bg-green-500 text-white">#{position} 🏆</Badge>;
  if (position <= 10) return <Badge className="bg-blue-500 text-white">#{position}</Badge>;
  if (position <= 20) return <Badge className="bg-yellow-500 text-white">#{position}</Badge>;
  return <Badge variant="outline" className="text-muted-foreground">#{position}</Badge>;
}

function PositionChange({ current, previous }: { current: number | null | undefined; previous: number | null | undefined }) {
  if (current == null || previous == null) return null;
  const diff = previous - current; // positif = amélioration
  if (diff === 0) return <span className="text-gray-500 flex items-center gap-1 text-sm"><Minus className="h-3 w-3" />0</span>;
  if (diff > 0) return <span className="text-green-600 flex items-center gap-1 text-sm font-semibold"><TrendingUp className="h-3 w-3" />+{diff}</span>;
  return <span className="text-red-500 flex items-center gap-1 text-sm font-semibold"><TrendingDown className="h-3 w-3" />{diff}</span>;
}

function HistoryChart({ trackerId }: { trackerId: number }) {
  const { data: history = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/rank-tracker", trackerId, "history"],
    queryFn: () => fetch(`/api/rank-tracker/${trackerId}/history?limit=30`).then(r => r.json()),
  });

  if (isLoading) return <p className="text-xs text-muted-foreground py-2">Chargement...</p>;
  if (history.length < 2) return <p className="text-xs text-muted-foreground py-2">Pas encore assez de données pour afficher l'évolution.</p>;

  const chartData = [...history].reverse().map((h: any) => ({
    date: new Date(h.checkedAt).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }),
    position: h.position,
  }));

  const maxPos = Math.max(...chartData.filter(d => d.position != null).map(d => d.position!), 100);

  return (
    <ResponsiveContainer width="100%" height={120}>
      <LineChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="date" tick={{ fontSize: 10 }} />
        <YAxis reversed domain={[1, maxPos]} tick={{ fontSize: 10 }} width={25} />
        <Tooltip
          formatter={(value: any) => [`Position #${value}`, "Position"]}
          labelFormatter={(label) => `Date: ${label}`}
        />
        <Line
          type="monotone"
          dataKey="position"
          stroke="hsl(var(--primary))"
          strokeWidth={2}
          dot={{ r: 3 }}
          connectNulls={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function TrackerRow({ tracker, onCheck, onDelete, isChecking }: {
  tracker: TrackerWithClient;
  onCheck: (id: number) => void;
  onDelete: (id: number) => void;
  isChecking: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [checkResult, setCheckResult] = useState<any>(null);

  const handleCheck = async () => {
    onCheck(tracker.id);
  };

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="flex items-center gap-3 p-3 bg-card hover:bg-muted/30 transition-colors">
        {/* Keyword + domain */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-sm">{tracker.keyword}</span>
            {tracker.clientName && (
              <Badge variant="outline" className="text-xs">{tracker.clientName}</Badge>
            )}
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
            <Globe className="h-3 w-3" />
            <span className="truncate">{tracker.targetDomain}</span>
            <span className="text-muted-foreground/50">·</span>
            <span>{COUNTRIES.find(c => c.value === tracker.country)?.label?.split(" ")[1] || tracker.country?.toUpperCase()}</span>
          </div>
        </div>

        {/* Position actuelle */}
        <div className="flex items-center gap-2 shrink-0">
          <PositionBadge position={tracker.currentPosition} />
          <PositionChange current={tracker.currentPosition} previous={tracker.previousPosition} />
        </div>

        {/* Dernière vérif */}
        <div className="text-xs text-muted-foreground hidden md:block shrink-0 w-24 text-right">
          {tracker.lastCheckedAt
            ? new Date(tracker.lastCheckedAt).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
            : "Jamais vérifié"}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 shrink-0">
          <Button
            size="sm"
            variant="outline"
            onClick={handleCheck}
            disabled={isChecking}
            className="h-7 px-2"
          >
            {isChecking ? (
              <RefreshCw className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setExpanded(!expanded)}
            className="h-7 px-2"
          >
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onDelete(tracker.id)}
            className="h-7 px-2 text-destructive hover:text-destructive"
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {expanded && (
        <div className="border-t p-3 bg-muted/20">
          <p className="text-xs font-medium text-muted-foreground mb-2">Évolution des positions</p>
          <HistoryChart trackerId={tracker.id} />
          {tracker.notes && (
            <p className="text-xs text-muted-foreground mt-2 italic">{tracker.notes}</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function RankTracker() {
  const { toast } = useToast();
  const [showAddForm, setShowAddForm] = useState(false);
  const [filterClient, setFilterClient] = useState<string>("all");
  const [checkingIds, setCheckingIds] = useState<Set<number>>(new Set());
  const [newKeyword, setNewKeyword] = useState({
    keyword: "",
    targetDomain: "",
    clientId: "",
    country: "fr",
    notes: "",
  });

  const { data: statusData } = useQuery<{ configured: boolean }>({
    queryKey: ["/api/rank-tracker/status"],
    queryFn: () => fetch("/api/rank-tracker/status").then(r => r.json()),
  });

  const { data: trackers = [], isLoading } = useQuery<TrackerWithClient[]>({
    queryKey: ["/api/rank-tracker"],
  });

  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const createMutation = useMutation({
    mutationFn: (data: typeof newKeyword) => apiRequest("POST", "/api/rank-tracker", {
      ...data,
      clientId: data.clientId ? parseInt(data.clientId) : undefined,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rank-tracker"] });
      toast({ title: "Mot-clé ajouté ✓" });
      setShowAddForm(false);
      setNewKeyword({ keyword: "", targetDomain: "", clientId: "", country: "fr", notes: "" });
    },
    onError: () => toast({ title: "Erreur lors de l'ajout", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/rank-tracker/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rank-tracker"] });
      toast({ title: "Mot-clé supprimé" });
    },
  });

  const checkAllMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/rank-tracker/check-all"),
    onSuccess: async (res) => {
      const data = await res.json();
      if (data.error) {
        toast({ title: data.error, variant: "destructive" });
        return;
      }
      queryClient.invalidateQueries({ queryKey: ["/api/rank-tracker"] });
      toast({ title: `${data.checked} position(s) vérifiée(s)${data.errors ? `, ${data.errors} erreur(s)` : ""}` });
    },
    onError: () => toast({ title: "Erreur lors de la vérification", variant: "destructive" }),
  });

  const checkOne = async (id: number) => {
    if (!statusData?.configured) {
      toast({ title: "Clé API Serper manquante. Ajoutez SERPER_API_KEY dans les secrets.", variant: "destructive" });
      return;
    }
    setCheckingIds(prev => new Set(prev).add(id));
    try {
      const res = await fetch(`/api/rank-tracker/${id}/check`, { method: "POST" });
      const data = await res.json();
      if (data.error) {
        toast({ title: data.error, variant: "destructive" });
      } else {
        queryClient.invalidateQueries({ queryKey: ["/api/rank-tracker"] });
        queryClient.invalidateQueries({ queryKey: ["/api/rank-tracker", id, "history"] });
        if (data.position != null) {
          toast({ title: `Position trouvée : #${data.position} ✓` });
        } else {
          toast({ title: "Domaine non trouvé dans les 100 premiers résultats" });
        }
      }
    } catch {
      toast({ title: "Erreur de vérification", variant: "destructive" });
    } finally {
      setCheckingIds(prev => { const s = new Set(prev); s.delete(id); return s; });
    }
  };

  const filteredTrackers = filterClient === "all"
    ? trackers
    : trackers.filter(t => filterClient === "none" ? !t.clientId : String(t.clientId) === filterClient);

  // Groupement par domaine
  const groupedByDomain = filteredTrackers.reduce((acc, tracker) => {
    const key = tracker.targetDomain;
    if (!acc[key]) acc[key] = [];
    acc[key].push(tracker);
    return acc;
  }, {} as Record<string, TrackerWithClient[]>);

  const stats = {
    total: trackers.length,
    top3: trackers.filter(t => t.currentPosition != null && t.currentPosition <= 3).length,
    top10: trackers.filter(t => t.currentPosition != null && t.currentPosition <= 10).length,
    notFound: trackers.filter(t => t.currentPosition == null && t.lastCheckedAt != null).length,
  };

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Search className="h-6 w-6" />
            Suivi de Positions Google
          </h1>
          <p className="text-muted-foreground mt-1">
            Trackez les positions de vos mots-clés sur Google en temps réel
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => checkAllMutation.mutate()}
            disabled={checkAllMutation.isPending || !statusData?.configured}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${checkAllMutation.isPending ? "animate-spin" : ""}`} />
            {checkAllMutation.isPending ? "Vérification..." : "Tout vérifier"}
          </Button>
          <Button onClick={() => setShowAddForm(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Ajouter un mot-clé
          </Button>
        </div>
      </div>

      {/* Alerte si clé API manquante */}
      {statusData && !statusData.configured && (
        <div className="flex items-start gap-3 p-4 bg-yellow-50 dark:bg-yellow-950 rounded-lg border border-yellow-300 dark:border-yellow-700">
          <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5 shrink-0" />
          <div className="text-sm">
            <p className="font-semibold text-yellow-800 dark:text-yellow-200">Clé API Serper manquante</p>
            <p className="text-yellow-700 dark:text-yellow-300 mt-1">
              Pour vérifier les positions Google, ajoutez votre clé API dans les secrets du projet avec le nom{" "}
              <code className="bg-yellow-200 dark:bg-yellow-800 px-1 rounded font-mono text-xs">SERPER_API_KEY</code>.
              Créez un compte gratuit sur{" "}
              <a href="https://serper.dev" target="_blank" rel="noopener noreferrer" className="underline font-medium">
                serper.dev <ExternalLink className="inline h-3 w-3" />
              </a>{" "}
              (2 500 recherches gratuites par mois).
            </p>
          </div>
        </div>
      )}

      {statusData?.configured && (
        <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
          <CheckCircle2 className="h-4 w-4" />
          API Serper configurée — vérification en temps réel disponible
        </div>
      )}

      {/* Stats */}
      {trackers.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold">{stats.total}</p><p className="text-xs text-muted-foreground">Mots-clés suivis</p></CardContent></Card>
          <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-green-600">{stats.top3}</p><p className="text-xs text-muted-foreground">Top 3</p></CardContent></Card>
          <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-blue-600">{stats.top10}</p><p className="text-xs text-muted-foreground">Top 10</p></CardContent></Card>
          <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-gray-500">{stats.notFound}</p><p className="text-xs text-muted-foreground">Non trouvés</p></CardContent></Card>
        </div>
      )}

      {/* Filtres */}
      {trackers.length > 0 && (
        <div className="flex items-center gap-2">
          <Label className="text-sm shrink-0">Filtrer par client :</Label>
          <Select value={filterClient} onValueChange={setFilterClient}>
            <SelectTrigger className="w-48 h-8 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les clients</SelectItem>
              <SelectItem value="none">Sans client</SelectItem>
              {clients.map(c => (
                <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Liste des trackers groupés par domaine */}
      {isLoading ? (
        <p className="text-muted-foreground">Chargement...</p>
      ) : filteredTrackers.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Search className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground font-medium">Aucun mot-clé suivi</p>
            <p className="text-sm text-muted-foreground mt-1">Ajoutez des mots-clés à suivre pour surveiller vos positions Google</p>
            <Button className="mt-4" onClick={() => setShowAddForm(true)}>
              <Plus className="h-4 w-4 mr-2" /> Ajouter un mot-clé
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedByDomain).map(([domain, domainTrackers]) => (
            <div key={domain}>
              <div className="flex items-center gap-2 mb-2">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <h3 className="font-semibold text-sm">{domain}</h3>
                <Badge variant="secondary" className="text-xs">{domainTrackers.length} mot{domainTrackers.length > 1 ? "s" : ""}-clé{domainTrackers.length > 1 ? "s" : ""}</Badge>
              </div>
              <div className="space-y-2">
                {domainTrackers.map(tracker => (
                  <TrackerRow
                    key={tracker.id}
                    tracker={tracker}
                    onCheck={checkOne}
                    onDelete={(id) => deleteMutation.mutate(id)}
                    isChecking={checkingIds.has(tracker.id)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Dialog Ajout */}
      <Dialog open={showAddForm} onOpenChange={setShowAddForm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajouter un mot-clé à suivre</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Mot-clé <span className="text-destructive">*</span></Label>
              <Input
                placeholder="ex: plombier paris"
                value={newKeyword.keyword}
                onChange={e => setNewKeyword({ ...newKeyword, keyword: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Domaine cible <span className="text-destructive">*</span></Label>
              <Input
                placeholder="ex: monsite.fr (sans https://)"
                value={newKeyword.targetDomain}
                onChange={e => setNewKeyword({ ...newKeyword, targetDomain: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">Entrez le domaine sans http:// ni www.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Pays</Label>
                <Select value={newKeyword.country} onValueChange={v => setNewKeyword({ ...newKeyword, country: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {COUNTRIES.map(c => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Client (optionnel)</Label>
                <Select value={newKeyword.clientId} onValueChange={v => setNewKeyword({ ...newKeyword, clientId: v })}>
                  <SelectTrigger><SelectValue placeholder="Aucun" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Aucun</SelectItem>
                    {clients.map(c => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Notes (optionnel)</Label>
              <Textarea
                placeholder="Informations complémentaires..."
                value={newKeyword.notes}
                onChange={e => setNewKeyword({ ...newKeyword, notes: e.target.value })}
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddForm(false)}>Annuler</Button>
            <Button
              onClick={() => createMutation.mutate(newKeyword)}
              disabled={!newKeyword.keyword || !newKeyword.targetDomain || createMutation.isPending}
            >
              {createMutation.isPending ? "Ajout..." : "Ajouter"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
