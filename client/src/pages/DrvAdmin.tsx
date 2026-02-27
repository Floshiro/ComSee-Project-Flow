import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Calendar, Save, Settings, Users, Bell, CheckCircle2, XCircle,
  RefreshCw, Play, Mail, MessageSquare, Clock, Star, Zap
} from "lucide-react";
import type { DrvSchedule as DrvScheduleType } from "@shared/schema";

interface RdvConfig {
  id: number;
  subscriptionLevel: string;
  label: string;
  isEnabled: boolean;
  frequencyMonths: number;
  defaultDayOfMonth: number;
  assigneeEmail: string;
  reminderDaysBefore: number;
  secondReminderDaysBefore: number;
  taskTitleTemplate: string;
  taskDescriptionTemplate: string;
  googleChatWebhookUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

interface DrvScheduleWithClient extends DrvScheduleType {
  clientName: string | null;
  subscriptionLevel?: string;
}

interface ClientInfo {
  id: number;
  name: string;
  email: string | null;
  status: string;
}

const MONTHS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
];

const LEVEL_COLORS: Record<string, string> = {
  platinum: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  gold: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  silver: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200",
  bronze: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
};

const LEVEL_ICONS: Record<string, string> = {
  platinum: "💎",
  gold: "🥇",
  silver: "🥈",
  bronze: "🥉",
};

const FREQUENCY_LABELS: Record<number, string> = {
  1: "Mensuel",
  3: "Trimestriel",
  6: "Semestriel",
  12: "Annuel",
};

function ConfigEditor({ config, onSave }: { config: RdvConfig; onSave: (id: number, data: Partial<RdvConfig>) => void }) {
  const [form, setForm] = useState({ ...config });

  const handleSave = () => {
    onSave(config.id, {
      isEnabled: form.isEnabled,
      defaultDayOfMonth: form.defaultDayOfMonth,
      assigneeEmail: form.assigneeEmail,
      reminderDaysBefore: form.reminderDaysBefore,
      secondReminderDaysBefore: form.secondReminderDaysBefore,
      taskTitleTemplate: form.taskTitleTemplate,
      taskDescriptionTemplate: form.taskDescriptionTemplate,
      googleChatWebhookUrl: form.googleChatWebhookUrl,
    });
  };

  const icon = LEVEL_ICONS[config.subscriptionLevel] || "📅";
  const colorClass = LEVEL_COLORS[config.subscriptionLevel] || "bg-blue-100 text-blue-800";

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{icon}</span>
            <div>
              <CardTitle className="text-lg">{config.label}</CardTitle>
              <CardDescription>
                <Badge className={colorClass + " mr-2"}>
                  {FREQUENCY_LABELS[config.frequencyMonths] || `Tous les ${config.frequencyMonths} mois`}
                </Badge>
                Fréquence : toutes les {config.frequencyMonths} période(s)
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor={`enabled-${config.id}`} className="text-sm">Activé</Label>
            <Switch
              id={`enabled-${config.id}`}
              checked={form.isEnabled ?? true}
              onCheckedChange={(v) => setForm({ ...form, isEnabled: v })}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label className="flex items-center gap-1"><Clock className="h-3 w-3" /> Jour du mois (1-28)</Label>
            <Input
              type="number"
              min={1}
              max={28}
              value={form.defaultDayOfMonth}
              onChange={(e) => setForm({ ...form, defaultDayOfMonth: parseInt(e.target.value) || 15 })}
            />
          </div>
          <div className="space-y-2">
            <Label className="flex items-center gap-1"><Bell className="h-3 w-3" /> 1er rappel (jours avant)</Label>
            <Input
              type="number"
              min={1}
              value={form.reminderDaysBefore}
              onChange={(e) => setForm({ ...form, reminderDaysBefore: parseInt(e.target.value) || 7 })}
            />
          </div>
          <div className="space-y-2">
            <Label className="flex items-center gap-1"><Bell className="h-3 w-3" /> 2ème rappel (jours avant)</Label>
            <Input
              type="number"
              min={1}
              value={form.secondReminderDaysBefore}
              onChange={(e) => setForm({ ...form, secondReminderDaysBefore: parseInt(e.target.value) || 1 })}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label className="flex items-center gap-1"><Mail className="h-3 w-3" /> Email assigné (responsable RDV)</Label>
          <Input
            type="email"
            value={form.assigneeEmail}
            onChange={(e) => setForm({ ...form, assigneeEmail: e.target.value })}
            placeholder="johana@com-see.com"
          />
        </div>

        <div className="space-y-2">
          <Label className="flex items-center gap-1"><MessageSquare className="h-3 w-3" /> Webhook Google Chat (optionnel)</Label>
          <Input
            value={form.googleChatWebhookUrl || ""}
            onChange={(e) => setForm({ ...form, googleChatWebhookUrl: e.target.value || null })}
            placeholder="https://chat.googleapis.com/v1/spaces/.../messages?key=..."
          />
          <p className="text-xs text-muted-foreground">Les rappels seront envoyés sur ce canal Google Chat en plus des emails.</p>
        </div>

        <div className="space-y-2">
          <Label>Titre de la tâche créée</Label>
          <Input
            value={form.taskTitleTemplate}
            onChange={(e) => setForm({ ...form, taskTitleTemplate: e.target.value })}
            placeholder="RDV {{level}} - {{clientName}}"
          />
          <p className="text-xs text-muted-foreground">Variables disponibles : {"{{clientName}}"}, {"{{level}}"}</p>
        </div>

        <div className="space-y-2">
          <Label>Description de la tâche</Label>
          <Textarea
            value={form.taskDescriptionTemplate}
            onChange={(e) => setForm({ ...form, taskDescriptionTemplate: e.target.value })}
            rows={4}
            placeholder="Rendez-vous avec {{clientName}}..."
          />
        </div>

        <Button onClick={handleSave} className="w-full">
          <Save className="h-4 w-4 mr-2" /> Enregistrer la configuration
        </Button>
      </CardContent>
    </Card>
  );
}

function ClientsForLevel({ level }: { level: string }) {
  const { data: clients = [], isLoading } = useQuery<ClientInfo[]>({
    queryKey: ["/api/drv/clients", level],
    queryFn: () => fetch(`/api/drv/clients/${level}`).then(r => r.json()),
  });

  if (isLoading) return <p className="text-muted-foreground text-sm">Chargement...</p>;
  if (clients.length === 0) return (
    <p className="text-muted-foreground text-sm">
      Aucun client actif avec un abonnement contenant "{level}".
    </p>
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-3">
      {clients.map(client => (
        <div key={client.id} className="flex items-center gap-2 p-3 rounded-lg border bg-card">
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm">
            {client.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="font-medium text-sm">{client.name}</p>
            {client.email && <p className="text-xs text-muted-foreground">{client.email}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function DrvAdmin() {
  const { toast } = useToast();
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const { data: configs = [], isLoading: loadingConfigs } = useQuery<RdvConfig[]>({
    queryKey: ["/api/drv/configs"],
  });

  const { data: schedules = [], isLoading: loadingSchedules } = useQuery<DrvScheduleWithClient[]>({
    queryKey: ["/api/drv/schedules", selectedYear],
    queryFn: () => fetch(`/api/drv/schedules/${selectedYear}`).then(r => r.json()),
  });

  const updateConfigMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<RdvConfig> }) =>
      apiRequest("PUT", `/api/drv/configs/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/drv/configs"] });
      toast({ title: "Configuration sauvegardée ✓" });
    },
    onError: () => toast({ title: "Erreur lors de la sauvegarde", variant: "destructive" }),
  });

  const runNowMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/drv/run-now"),
    onSuccess: async (res) => {
      const data = await res.json();
      queryClient.invalidateQueries({ queryKey: ["/api/drv/schedules"] });
      toast({ title: `Génération terminée : ${data.created} tâche(s) créée(s), ${data.skipped} ignorée(s)` });
    },
    onError: () => toast({ title: "Erreur lors de la génération", variant: "destructive" }),
  });

  const checkRemindersMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/drv/check-reminders"),
    onSuccess: async (res) => {
      const data = await res.json();
      toast({ title: `${data.sent} rappel(s) envoyé(s)` });
    },
    onError: () => toast({ title: "Erreur lors de l'envoi des rappels", variant: "destructive" }),
  });

  const completeMutation = useMutation({
    mutationFn: (id: number) => apiRequest("POST", `/api/drv/schedules/${id}/complete`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/drv/schedules"] });
      toast({ title: "RDV marqué comme terminé ✓" });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: number) => apiRequest("POST", `/api/drv/schedules/${id}/cancel`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/drv/schedules"] });
      toast({ title: "RDV annulé" });
    },
  });

  const handleSaveConfig = (id: number, data: Partial<RdvConfig>) => {
    updateConfigMutation.mutate({ id, data });
  };

  const statusBadge = (status: string) => {
    const map: Record<string, { label: string; className: string }> = {
      scheduled: { label: "Planifié", className: "bg-blue-100 text-blue-800" },
      completed: { label: "Terminé", className: "bg-green-100 text-green-800" },
      cancelled: { label: "Annulé", className: "bg-red-100 text-red-800" },
      pending: { label: "En attente", className: "bg-gray-100 text-gray-800" },
    };
    const s = map[status] || { label: status, className: "bg-gray-100 text-gray-800" };
    return <Badge className={s.className}>{s.label}</Badge>;
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Calendar className="h-6 w-6" />
            Gestion des Rendez-vous Récurrents
          </h1>
          <p className="text-muted-foreground mt-1">
            Planification automatique des RDV selon le niveau d'abonnement client
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => checkRemindersMutation.mutate()}
            disabled={checkRemindersMutation.isPending}
          >
            <Bell className="h-4 w-4 mr-2" />
            {checkRemindersMutation.isPending ? "Envoi..." : "Envoyer rappels"}
          </Button>
          <Button
            onClick={() => runNowMutation.mutate()}
            disabled={runNowMutation.isPending}
          >
            <Play className="h-4 w-4 mr-2" />
            {runNowMutation.isPending ? "Génération..." : "Générer les tâches maintenant"}
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {configs.map(config => {
          const icon = LEVEL_ICONS[config.subscriptionLevel] || "📅";
          const freq = FREQUENCY_LABELS[config.frequencyMonths] || `${config.frequencyMonths}m`;
          return (
            <Card key={config.id} className={config.isEnabled ? "" : "opacity-50"}>
              <CardContent className="p-4 flex items-center gap-3">
                <span className="text-3xl">{icon}</span>
                <div>
                  <p className="font-semibold capitalize">{config.subscriptionLevel}</p>
                  <p className="text-xs text-muted-foreground">{freq}</p>
                  <Badge variant={config.isEnabled ? "default" : "secondary"} className="mt-1 text-xs">
                    {config.isEnabled ? "Actif" : "Désactivé"}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Tabs defaultValue="configs">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="configs">
            <Settings className="h-4 w-4 mr-2" /> Configuration
          </TabsTrigger>
          <TabsTrigger value="clients">
            <Users className="h-4 w-4 mr-2" /> Clients par niveau
          </TabsTrigger>
          <TabsTrigger value="schedules">
            <Calendar className="h-4 w-4 mr-2" /> Planning RDV
          </TabsTrigger>
        </TabsList>

        {/* TAB: Configuration par niveau */}
        <TabsContent value="configs" className="space-y-4 mt-4">
          <div className="flex items-start gap-3 p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
            <Zap className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
            <div className="text-sm text-blue-800 dark:text-blue-200">
              <p className="font-medium">Comment ça fonctionne</p>
              <p className="mt-1">
                Chaque niveau d'abonnement génère automatiquement des tâches de RDV selon sa fréquence.
                Les rappels sont envoyés par <strong>email</strong> et <strong>Google Chat</strong> avant chaque RDV.
                Les produits clients sont filtrés par mot-clé correspondant au niveau.
              </p>
            </div>
          </div>

          {loadingConfigs ? (
            <p className="text-muted-foreground">Chargement...</p>
          ) : (
            configs.map(config => (
              <ConfigEditor key={config.id} config={config} onSave={handleSaveConfig} />
            ))
          )}
        </TabsContent>

        {/* TAB: Clients par niveau */}
        <TabsContent value="clients" className="mt-4 space-y-6">
          {configs.map(config => (
            <div key={config.id}>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xl">{LEVEL_ICONS[config.subscriptionLevel] || "📅"}</span>
                <h3 className="font-semibold">{config.label}</h3>
                <Badge className={LEVEL_COLORS[config.subscriptionLevel] || ""}>
                  {FREQUENCY_LABELS[config.frequencyMonths]}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mb-2">
                Clients dont un produit contient le mot-clé "<strong>{config.subscriptionLevel}</strong>"
              </p>
              <ClientsForLevel level={config.subscriptionLevel} />
            </div>
          ))}
        </TabsContent>

        {/* TAB: Planning RDV */}
        <TabsContent value="schedules" className="mt-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" onClick={() => setSelectedYear(y => y - 1)}>‹</Button>
              <span className="font-semibold text-lg w-16 text-center">{selectedYear}</span>
              <Button variant="outline" size="icon" onClick={() => setSelectedYear(y => y + 1)}>›</Button>
            </div>
            <Button variant="outline" size="sm" onClick={() => queryClient.invalidateQueries({ queryKey: ["/api/drv/schedules"] })}>
              <RefreshCw className="h-4 w-4 mr-1" /> Actualiser
            </Button>
          </div>

          {loadingSchedules ? (
            <p className="text-muted-foreground">Chargement...</p>
          ) : schedules.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
                <p className="text-muted-foreground">Aucun RDV planifié pour {selectedYear}</p>
                <Button className="mt-4" onClick={() => runNowMutation.mutate()} disabled={runNowMutation.isPending}>
                  <Play className="h-4 w-4 mr-2" />
                  Générer les RDV maintenant
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              {MONTHS.map((monthName, idx) => {
                const month = idx + 1;
                const monthSchedules = schedules.filter(s => s.month === month);
                if (monthSchedules.length === 0) return null;
                return (
                  <div key={month}>
                    <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-2">
                      {monthName} {selectedYear}
                    </h3>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Client</TableHead>
                          <TableHead>Niveau</TableHead>
                          <TableHead>Date prévue</TableHead>
                          <TableHead>Statut</TableHead>
                          <TableHead>Rappels</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {monthSchedules.map(schedule => {
                          const level = (schedule as any).subscriptionLevel || "platinum";
                          return (
                            <TableRow key={schedule.id}>
                              <TableCell className="font-medium">{schedule.clientName || "—"}</TableCell>
                              <TableCell>
                                <span className="flex items-center gap-1">
                                  {LEVEL_ICONS[level] || "📅"}
                                  <Badge className={LEVEL_COLORS[level] || ""} variant="secondary">
                                    {level}
                                  </Badge>
                                </span>
                              </TableCell>
                              <TableCell>
                                {new Date(schedule.scheduledDate).toLocaleDateString("fr-FR", {
                                  day: "numeric", month: "long"
                                })}
                              </TableCell>
                              <TableCell>{statusBadge(schedule.status || "pending")}</TableCell>
                              <TableCell>
                                <div className="flex gap-1">
                                  {schedule.reminderSentAt ? (
                                    <CheckCircle2 className="h-4 w-4 text-green-500" title="1er rappel envoyé" />
                                  ) : (
                                    <Clock className="h-4 w-4 text-gray-400" title="1er rappel en attente" />
                                  )}
                                  {schedule.secondReminderSentAt ? (
                                    <CheckCircle2 className="h-4 w-4 text-green-500" title="2ème rappel envoyé" />
                                  ) : (
                                    <Clock className="h-4 w-4 text-gray-400" title="2ème rappel en attente" />
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                {schedule.status === "scheduled" && (
                                  <div className="flex gap-1">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => completeMutation.mutate(schedule.id)}
                                      disabled={completeMutation.isPending}
                                    >
                                      <CheckCircle2 className="h-3 w-3 mr-1 text-green-600" />
                                      Terminé
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => cancelMutation.mutate(schedule.id)}
                                      disabled={cancelMutation.isPending}
                                    >
                                      <XCircle className="h-3 w-3 mr-1 text-red-600" />
                                      Annuler
                                    </Button>
                                  </div>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
