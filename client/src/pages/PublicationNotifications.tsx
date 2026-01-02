import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
  Bell, 
  Plus, 
  Edit, 
  Trash2, 
  Mail, 
  MessageSquare, 
  Settings,
  Check,
  X,
  Info,
  History,
  TestTube
} from "lucide-react";
import { PUBLICATION_NOTIFICATION_VARIABLES } from "@shared/schema";

type NotificationConfig = {
  id: number;
  name: string;
  triggerStatus: string;
  emailEnabled: boolean;
  emailRecipients: string | null;
  emailSubject: string | null;
  emailBody: string | null;
  googleChatEnabled: boolean;
  googleChatWebhookUrl: string | null;
  googleChatMessage: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type NotificationLog = {
  id: number;
  configId: number;
  publicationId: number;
  channel: string;
  recipient: string | null;
  status: string;
  errorMessage: string | null;
  sentAt: string;
};

type StatusOption = {
  value: string;
  label: string;
};

const defaultFormData = {
  name: "",
  triggerStatus: "",
  emailEnabled: false,
  emailRecipients: "",
  emailSubject: "",
  emailBody: "",
  googleChatEnabled: false,
  googleChatWebhookUrl: "",
  googleChatMessage: "",
  isActive: true,
};

export default function PublicationNotifications() {
  const { toast } = useToast();
  const [showDialog, setShowDialog] = useState(false);
  const [editingConfig, setEditingConfig] = useState<NotificationConfig | null>(null);
  const [formData, setFormData] = useState(defaultFormData);

  const { data: configs = [], isLoading } = useQuery<NotificationConfig[]>({
    queryKey: ["/api/publications/notification-configs"],
  });

  const { data: statuses = [] } = useQuery<StatusOption[]>({
    queryKey: ["/api/publications/available-statuses"],
  });

  const { data: logs = [] } = useQuery<NotificationLog[]>({
    queryKey: ["/api/publications/notification-logs"],
  });

  const createMutation = useMutation({
    mutationFn: (data: typeof defaultFormData) =>
      apiRequest("POST", "/api/publications/notification-configs", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/publications/notification-configs"] });
      setShowDialog(false);
      resetForm();
      toast({ title: "Configuration créée", description: "La notification a été configurée." });
    },
    onError: (error: any) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<typeof defaultFormData> }) =>
      apiRequest("PATCH", `/api/publications/notification-configs/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/publications/notification-configs"] });
      setShowDialog(false);
      setEditingConfig(null);
      resetForm();
      toast({ title: "Configuration mise à jour" });
    },
    onError: (error: any) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiRequest("DELETE", `/api/publications/notification-configs/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/publications/notification-configs"] });
      toast({ title: "Configuration supprimée" });
    },
    onError: (error: any) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const testMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("POST", `/api/publications/notification-configs/${id}/test`);
      return response.json();
    },
    onSuccess: (data: any) => {
      const results = data?.results || {};
      toast({ 
        title: "Test exécuté", 
        description: `Email: ${results.email || "Non activé"} | Google Chat: ${results.googleChat || "Non activé"}` 
      });
    },
    onError: (error: any) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData(defaultFormData);
    setEditingConfig(null);
  };

  const handleEdit = (config: NotificationConfig) => {
    setEditingConfig(config);
    setFormData({
      name: config.name,
      triggerStatus: config.triggerStatus,
      emailEnabled: config.emailEnabled,
      emailRecipients: config.emailRecipients || "",
      emailSubject: config.emailSubject || "",
      emailBody: config.emailBody || "",
      googleChatEnabled: config.googleChatEnabled,
      googleChatWebhookUrl: config.googleChatWebhookUrl || "",
      googleChatMessage: config.googleChatMessage || "",
      isActive: config.isActive,
    });
    setShowDialog(true);
  };

  const handleSubmit = () => {
    if (editingConfig) {
      updateMutation.mutate({ id: editingConfig.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const getStatusLabel = (statusValue: string) => {
    const status = statuses.find(s => s.value === statusValue);
    return status?.label || statusValue;
  };

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Bell className="h-6 w-6" />
            Notifications Publications
          </h1>
          <p className="text-muted-foreground mt-1">
            Configurez les notifications email et Google Chat pour les changements de statut
          </p>
        </div>
        <Button onClick={() => { resetForm(); setShowDialog(true); }} data-testid="button-add-config">
          <Plus className="h-4 w-4 mr-2" />
          Nouvelle configuration
        </Button>
      </div>

      <Tabs defaultValue="configs" className="space-y-4">
        <TabsList>
          <TabsTrigger value="configs" className="flex items-center gap-2">
            <Settings className="h-4 w-4" />
            Configurations
          </TabsTrigger>
          <TabsTrigger value="logs" className="flex items-center gap-2">
            <History className="h-4 w-4" />
            Historique
          </TabsTrigger>
          <TabsTrigger value="variables" className="flex items-center gap-2">
            <Info className="h-4 w-4" />
            Variables
          </TabsTrigger>
        </TabsList>

        <TabsContent value="configs" className="space-y-4">
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Chargement...</div>
          ) : configs.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                Aucune configuration de notification. Cliquez sur "Nouvelle configuration" pour commencer.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {configs.map((config) => (
                <Card key={config.id} className={!config.isActive ? "opacity-60" : ""}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <CardTitle className="text-lg">{config.name}</CardTitle>
                        <Badge variant={config.isActive ? "default" : "secondary"}>
                          {config.isActive ? "Actif" : "Inactif"}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => testMutation.mutate(config.id)}
                          disabled={testMutation.isPending}
                          data-testid={`button-test-config-${config.id}`}
                        >
                          <TestTube className="h-4 w-4 mr-1" />
                          Tester
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEdit(config)}
                          data-testid={`button-edit-config-${config.id}`}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (confirm("Supprimer cette configuration ?")) {
                              deleteMutation.mutate(config.id);
                            }
                          }}
                          data-testid={`button-delete-config-${config.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <CardDescription>
                      Déclencheur : <strong>{getStatusLabel(config.triggerStatus)}</strong>
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-6">
                      <div className="flex items-center gap-2">
                        <Mail className={`h-4 w-4 ${config.emailEnabled ? "text-green-600" : "text-muted-foreground"}`} />
                        <span className={config.emailEnabled ? "" : "text-muted-foreground"}>
                          Email {config.emailEnabled ? <Check className="inline h-3 w-3 text-green-600" /> : <X className="inline h-3 w-3" />}
                        </span>
                        {config.emailEnabled && config.emailRecipients && (
                          <span className="text-xs text-muted-foreground">({config.emailRecipients})</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <MessageSquare className={`h-4 w-4 ${config.googleChatEnabled ? "text-green-600" : "text-muted-foreground"}`} />
                        <span className={config.googleChatEnabled ? "" : "text-muted-foreground"}>
                          Google Chat {config.googleChatEnabled ? <Check className="inline h-3 w-3 text-green-600" /> : <X className="inline h-3 w-3" />}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="logs">
          <Card>
            <CardHeader>
              <CardTitle>Historique des notifications envoyées</CardTitle>
              <CardDescription>Les 50 dernières notifications</CardDescription>
            </CardHeader>
            <CardContent>
              {logs.length === 0 ? (
                <div className="text-center py-4 text-muted-foreground">
                  Aucune notification envoyée
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Canal</TableHead>
                      <TableHead>Destinataire</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Erreur</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell>{new Date(log.sentAt).toLocaleString("fr-FR")}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {log.channel === "email" ? (
                              <><Mail className="h-3 w-3 mr-1" /> Email</>
                            ) : (
                              <><MessageSquare className="h-3 w-3 mr-1" /> Google Chat</>
                            )}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate">{log.recipient}</TableCell>
                        <TableCell>
                          <Badge variant={log.status === "sent" ? "default" : "destructive"}>
                            {log.status === "sent" ? "Envoyé" : "Échec"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                          {log.errorMessage || "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="variables">
          <Card>
            <CardHeader>
              <CardTitle>Variables disponibles</CardTitle>
              <CardDescription>
                Utilisez ces variables dans vos messages email ou Google Chat
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Variable</TableHead>
                    <TableHead>Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {PUBLICATION_NOTIFICATION_VARIABLES.map((variable) => (
                    <TableRow key={variable.key}>
                      <TableCell>
                        <code className="bg-muted px-2 py-1 rounded text-sm">{variable.key}</code>
                      </TableCell>
                      <TableCell>
                        <strong>{variable.label}</strong>
                        <span className="text-muted-foreground ml-2">{variable.description}</span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingConfig ? "Modifier la configuration" : "Nouvelle configuration"}
            </DialogTitle>
            <DialogDescription>
              Configurez les notifications pour un statut de publication
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nom de la configuration</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ex: Notification vérification idées"
                  data-testid="input-config-name"
                />
              </div>

              <div className="space-y-2">
                <Label>Statut déclencheur</Label>
                <Select
                  value={formData.triggerStatus}
                  onValueChange={(value) => setFormData({ ...formData, triggerStatus: value })}
                >
                  <SelectTrigger data-testid="select-trigger-status">
                    <SelectValue placeholder="Sélectionner un statut" />
                  </SelectTrigger>
                  <SelectContent>
                    {statuses.map((status) => (
                      <SelectItem key={status.value} value={status.value}>
                        {status.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                checked={formData.isActive}
                onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                data-testid="switch-is-active"
              />
              <Label>Configuration active</Label>
            </div>

            <div className="border rounded-lg p-4 space-y-4">
              <div className="flex items-center gap-2">
                <Mail className="h-5 w-5" />
                <h3 className="font-semibold">Configuration Email</h3>
                <Switch
                  checked={formData.emailEnabled}
                  onCheckedChange={(checked) => setFormData({ ...formData, emailEnabled: checked })}
                  data-testid="switch-email-enabled"
                />
              </div>

              {formData.emailEnabled && (
                <div className="space-y-3 pl-7">
                  <div className="space-y-2">
                    <Label>Destinataires (séparés par des virgules)</Label>
                    <Input
                      value={formData.emailRecipients}
                      onChange={(e) => setFormData({ ...formData, emailRecipients: e.target.value })}
                      placeholder="email1@example.com, email2@example.com"
                      data-testid="input-email-recipients"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Sujet de l'email</Label>
                    <Input
                      value={formData.emailSubject}
                      onChange={(e) => setFormData({ ...formData, emailSubject: e.target.value })}
                      placeholder="[Publication] {{client_name}} - {{status}}"
                      data-testid="input-email-subject"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Corps de l'email (HTML supporté)</Label>
                    <Textarea
                      value={formData.emailBody}
                      onChange={(e) => setFormData({ ...formData, emailBody: e.target.value })}
                      placeholder="<p>La publication pour <strong>{{client_name}}</strong> est passée au statut <strong>{{status}}</strong>.</p>"
                      rows={4}
                      data-testid="textarea-email-body"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="border rounded-lg p-4 space-y-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                <h3 className="font-semibold">Configuration Google Chat</h3>
                <Switch
                  checked={formData.googleChatEnabled}
                  onCheckedChange={(checked) => setFormData({ ...formData, googleChatEnabled: checked })}
                  data-testid="switch-google-chat-enabled"
                />
              </div>

              {formData.googleChatEnabled && (
                <div className="space-y-3 pl-7">
                  <div className="space-y-2">
                    <Label>URL du Webhook Google Chat</Label>
                    <Input
                      value={formData.googleChatWebhookUrl}
                      onChange={(e) => setFormData({ ...formData, googleChatWebhookUrl: e.target.value })}
                      placeholder="https://chat.googleapis.com/v1/spaces/..."
                      data-testid="input-google-chat-webhook"
                    />
                    <p className="text-xs text-muted-foreground">
                      Créez un webhook dans Google Chat : Espace → Gérer les webhooks → Ajouter un webhook
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label>Message</Label>
                    <Textarea
                      value={formData.googleChatMessage}
                      onChange={(e) => setFormData({ ...formData, googleChatMessage: e.target.value })}
                      placeholder="🔔 Publication {{client_name}} ({{canal}}) - {{period}} → {{status}}"
                      rows={3}
                      data-testid="textarea-google-chat-message"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowDialog(false); resetForm(); }}>
              Annuler
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.name || !formData.triggerStatus || createMutation.isPending || updateMutation.isPending}
              data-testid="button-submit-config"
            >
              {editingConfig ? "Mettre à jour" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
