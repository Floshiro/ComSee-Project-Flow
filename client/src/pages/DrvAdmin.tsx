import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Calendar, Save, Settings, Users, Clock, Bell, CheckCircle2, AlertCircle, RefreshCw, Play } from "lucide-react";
import type { User, DrvSettings as DrvSettingsType, DrvSchedule as DrvScheduleType } from "@shared/schema";

interface DrvScheduleWithClient extends DrvScheduleType {
  clientName: string | null;
}

interface PlatinumClient {
  id: number;
  name: string;
  email: string | null;
  status: string;
}

const MONTHS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
];

export default function DrvAdmin() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<Partial<DrvSettingsType>>({
    isEnabled: true,
    assigneeEmail: "",
    defaultDayOfMonth: 15,
    reminderDaysBefore: 7,
    secondReminderDaysBefore: 1,
    taskTitleTemplate: "DRV Mensuel - {{clientName}}",
    taskDescriptionTemplate: "Rendez-vous mensuel avec le client {{clientName}} (abonnement Platinum).\n\nObjectifs:\n- Point sur les performances\n- Suivi des projets en cours\n- Nouvelles opportunités",
    subscriptionType: "platinum"
  });
  const [confirmRun, setConfirmRun] = useState(false);

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const { data: platinumClients = [], isLoading: loadingClients } = useQuery<PlatinumClient[]>({
    queryKey: ["/api/drv/platinum-clients"],
  });

  const { data: schedules = [], isLoading: loadingSchedules } = useQuery<DrvScheduleWithClient[]>({
    queryKey: ["/api/drv/schedules"],
  });

  const { data: savedSettings } = useQuery<DrvSettingsType>({
    queryKey: ["/api/drv/settings"],
  });

  useEffect(() => {
    if (savedSettings) {
      setSettings(savedSettings);
    }
  }, [savedSettings]);

  const saveSettingsMutation = useMutation({
    mutationFn: async (data: Partial<DrvSettingsType>) => {
      return apiRequest("PUT", "/api/drv/settings", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/drv/settings"] });
      toast({ title: "Paramètres enregistrés", description: "Les paramètres DRV ont été mis à jour" });
    },
    onError: (error: any) => {
      toast({ title: "Erreur", description: error.message || "Impossible d'enregistrer les paramètres", variant: "destructive" });
    },
  });

  const runNowMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/drv/run-now", {});
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/drv/schedules"] });
      toast({ 
        title: "Génération terminée", 
        description: `${data.created} tâches créées, ${data.skipped} ignorées` 
      });
      setConfirmRun(false);
    },
    onError: (error: any) => {
      toast({ title: "Erreur", description: error.message || "Erreur lors de la génération", variant: "destructive" });
    },
  });

  const handleSaveSettings = () => {
    saveSettingsMutation.mutate(settings);
  };

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Calendar className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Gestion DRV</h1>
            <p className="text-muted-foreground">
              Demandes de Renouvellement de Vente - Clients Platinum
            </p>
          </div>
        </div>
        <Button onClick={() => setConfirmRun(true)}>
          <Play className="h-4 w-4 mr-2" />
          Générer maintenant
        </Button>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">
            <Users className="h-4 w-4 mr-2" />
            Clients Platinum
          </TabsTrigger>
          <TabsTrigger value="schedule">
            <Clock className="h-4 w-4 mr-2" />
            Planification
          </TabsTrigger>
          <TabsTrigger value="settings">
            <Settings className="h-4 w-4 mr-2" />
            Paramètres
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Clients Platinum ({platinumClients.length})</CardTitle>
              <CardDescription>
                Ces clients recevront automatiquement des tâches DRV mensuelles
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingClients ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : platinumClients.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <AlertCircle className="h-12 w-12 mx-auto mb-4" />
                  <p>Aucun client Platinum trouvé</p>
                  <p className="text-sm">Les clients avec un produit "Platinum" seront listés ici</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Entreprise</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Statut DRV ce mois</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {platinumClients.map((client) => {
                      const clientSchedule = schedules.find(
                        s => s.clientId === client.id && 
                             s.year === currentYear && 
                             s.month === currentMonth
                      );
                      return (
                        <TableRow key={client.id}>
                          <TableCell className="font-medium">{client.name}</TableCell>
                          <TableCell className="text-muted-foreground">{client.email || "-"}</TableCell>
                          <TableCell>
                            {clientSchedule?.status === 'completed' ? (
                              <Badge className="bg-green-500 text-white">
                                <CheckCircle2 className="h-3 w-3 mr-1" />
                                Complété
                              </Badge>
                            ) : clientSchedule?.taskId ? (
                              <Badge variant="outline">
                                <Clock className="h-3 w-3 mr-1" />
                                {clientSchedule.status || 'Planifié'}
                              </Badge>
                            ) : (
                              <Badge variant="secondary">
                                En attente
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schedule" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Historique des DRV</CardTitle>
              <CardDescription>
                Tâches DRV générées et leur statut
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingSchedules ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : schedules.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Calendar className="h-12 w-12 mx-auto mb-4" />
                  <p>Aucune tâche DRV planifiée</p>
                  <p className="text-sm">Cliquez sur "Générer maintenant" pour créer les tâches</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Client</TableHead>
                      <TableHead>Période</TableHead>
                      <TableHead>Date prévue</TableHead>
                      <TableHead>Rappels</TableHead>
                      <TableHead>Statut</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {schedules.map((schedule) => (
                      <TableRow key={schedule.id}>
                        <TableCell className="font-medium">{schedule.clientName || `Client #${schedule.clientId}`}</TableCell>
                        <TableCell>{MONTHS[schedule.month - 1]} {schedule.year}</TableCell>
                        <TableCell>
                          {schedule.scheduledDate 
                            ? new Date(schedule.scheduledDate).toLocaleDateString("fr-FR")
                            : "-"
                          }
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            {schedule.reminderSentAt && (
                              <Badge variant="outline" className="text-xs">
                                <Bell className="h-3 w-3 mr-1" />
                                1er
                              </Badge>
                            )}
                            {schedule.secondReminderSentAt && (
                              <Badge variant="outline" className="text-xs">
                                <Bell className="h-3 w-3 mr-1" />
                                2ème
                              </Badge>
                            )}
                            {!schedule.reminderSentAt && !schedule.secondReminderSentAt && (
                              <span className="text-muted-foreground text-sm">-</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {schedule.status === 'completed' ? (
                            <Badge className="bg-green-500 text-white">
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              Complété
                            </Badge>
                          ) : schedule.status === 'cancelled' ? (
                            <Badge variant="destructive">Annulé</Badge>
                          ) : (
                            <Badge variant="outline">{schedule.status || 'Planifié'}</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Paramètres de génération</CardTitle>
              <CardDescription>
                Configurez comment les tâches DRV sont créées automatiquement
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Génération automatique</Label>
                  <p className="text-sm text-muted-foreground">
                    Créer les tâches DRV automatiquement chaque mois
                  </p>
                </div>
                <Switch
                  checked={settings.isEnabled ?? true}
                  onCheckedChange={(checked) => setSettings({ ...settings, isEnabled: checked })}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="assignee">Commercial assigné</Label>
                  <Select
                    value={settings.assigneeEmail || ""}
                    onValueChange={(value) => setSettings({ ...settings, assigneeEmail: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner un membre de l'équipe" />
                    </SelectTrigger>
                    <SelectContent>
                      {users.map((user) => (
                        <SelectItem key={user.id} value={user.email || user.id}>
                          {user.firstName || user.username} {user.lastName || ""} 
                          {user.email ? ` (${user.email})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Toutes les tâches DRV seront assignées à cette personne
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dueDay">Jour d'échéance par défaut</Label>
                  <Select
                    value={(settings.defaultDayOfMonth || 15).toString()}
                    onValueChange={(value) => setSettings({ ...settings, defaultDayOfMonth: parseInt(value) })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                        <SelectItem key={day} value={day.toString()}>
                          {day}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="reminder1">Premier rappel (jours avant)</Label>
                  <Select
                    value={(settings.reminderDaysBefore || 7).toString()}
                    onValueChange={(value) => setSettings({ ...settings, reminderDaysBefore: parseInt(value) })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[14, 10, 7, 5, 3, 2, 1].map((day) => (
                        <SelectItem key={day} value={day.toString()}>
                          {day} jour{day > 1 ? 's' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reminder2">Deuxième rappel (jours avant)</Label>
                  <Select
                    value={(settings.secondReminderDaysBefore || 1).toString()}
                    onValueChange={(value) => setSettings({ ...settings, secondReminderDaysBefore: parseInt(value) })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[7, 5, 3, 2, 1].map((day) => (
                        <SelectItem key={day} value={day.toString()}>
                          {day} jour{day > 1 ? 's' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="title">Titre de la tâche</Label>
                <Input
                  id="title"
                  value={settings.taskTitleTemplate || ""}
                  onChange={(e) => setSettings({ ...settings, taskTitleTemplate: e.target.value })}
                  placeholder="DRV Mensuel - {{clientName}}"
                />
                <p className="text-xs text-muted-foreground">
                  Variables disponibles: {"{{clientName}}"}
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description de la tâche</Label>
                <Textarea
                  id="description"
                  value={settings.taskDescriptionTemplate || ""}
                  onChange={(e) => setSettings({ ...settings, taskDescriptionTemplate: e.target.value })}
                  rows={4}
                />
              </div>

              <Button onClick={handleSaveSettings} disabled={saveSettingsMutation.isPending}>
                <Save className="h-4 w-4 mr-2" />
                {saveSettingsMutation.isPending ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={confirmRun} onOpenChange={setConfirmRun}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Générer les tâches DRV</DialogTitle>
            <DialogDescription>
              Cette action va créer des tâches DRV pour tous les clients Platinum 
              pour le mois prochain. Les tâches existantes seront ignorées.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmRun(false)}>
              Annuler
            </Button>
            <Button onClick={() => runNowMutation.mutate()} disabled={runNowMutation.isPending}>
              {runNowMutation.isPending ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Génération...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  Générer
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
