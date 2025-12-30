import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Edit2, Copy, CheckCircle, XCircle, Mail, Server, RefreshCw, Play, Loader2, Bell } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { EmailIntegrationConfig, Project } from "@shared/schema";
import { EmailNotificationTemplates } from "@/components/EmailNotificationTemplates";

interface EmailIntegrationFormData {
  name: string;
  targetEmail: string;
  projectId: number;
  isActive: boolean;
  webhookSecret?: string;
  defaultPriority: string;
  defaultStatus: string;
  assigneeId?: string;
  // IMAP fields
  imapEnabled?: boolean;
  imapHost?: string;
  imapPort?: number;
  imapUser?: string;
  imapPassword?: string;
  imapUseTls?: boolean;
  imapFolder?: string;
  imapFilterFrom?: string;
  imapFilterTo?: string;
}

export default function EmailIntegrations() {
  const { toast } = useToast();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState<EmailIntegrationConfig | null>(null);
  const [formData, setFormData] = useState<EmailIntegrationFormData>({
    name: "",
    targetEmail: "",
    projectId: 0,
    isActive: true,
    webhookSecret: crypto.randomUUID(),
    defaultPriority: "medium",
    defaultStatus: "todo",
  });

  const { data: configs = [], isLoading } = useQuery<EmailIntegrationConfig[]>({
    queryKey: ["/api/email-integrations/configs"],
  });

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const createMutation = useMutation({
    mutationFn: (data: EmailIntegrationFormData) =>
      apiRequest("POST", "/api/email-integrations/configs", { ...data, createdBy: "admin-user" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-integrations/configs"] });
      toast({ title: "Intégration créée avec succès" });
      setIsCreateDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({ title: "Erreur lors de la création", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<EmailIntegrationFormData> }) =>
      apiRequest("PUT", `/api/email-integrations/configs/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-integrations/configs"] });
      toast({ title: "Intégration mise à jour" });
      setEditingConfig(null);
      resetForm();
    },
    onError: () => {
      toast({ title: "Erreur lors de la mise à jour", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiRequest("DELETE", `/api/email-integrations/configs/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-integrations/configs"] });
      toast({ title: "Intégration supprimée" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la suppression", variant: "destructive" });
    },
  });

  const [testingConnection, setTestingConnection] = useState<number | null>(null);
  const [checkingEmails, setCheckingEmails] = useState<number | null>(null);
  const [showNotificationsFor, setShowNotificationsFor] = useState<number | null>(null);

  const resetForm = () => {
    setFormData({
      name: "",
      targetEmail: "",
      projectId: 0,
      isActive: true,
      webhookSecret: crypto.randomUUID(),
      defaultPriority: "medium",
      defaultStatus: "todo",
      imapEnabled: false,
      imapHost: "",
      imapPort: 993,
      imapUser: "",
      imapPassword: "",
      imapUseTls: true,
      imapFolder: "INBOX",
      imapFilterFrom: "",
      imapFilterTo: "",
    });
  };

  const testImapConnection = async (configId: number) => {
    setTestingConnection(configId);
    try {
      const response = await apiRequest("POST", `/api/email-integrations/imap/test/${configId}`);
      const result = await response.json();
      toast({
        title: result.success ? "Connexion reussie" : "Echec de connexion",
        description: result.message,
        variant: result.success ? "default" : "destructive",
      });
    } catch (error: any) {
      toast({ title: "Erreur de test", description: error.message, variant: "destructive" });
    } finally {
      setTestingConnection(null);
    }
  };

  const checkEmailsNow = async (configId: number) => {
    setCheckingEmails(configId);
    try {
      const response = await apiRequest("POST", `/api/email-integrations/imap/check/${configId}`);
      const result = await response.json();
      if (result.success) {
        const tasksCreated = result.results?.filter((r: any) => r.success).length || 0;
        toast({
          title: "Verification terminee",
          description: tasksCreated > 0 ? `${tasksCreated} tache(s) creee(s)` : "Aucun nouvel email",
        });
      } else {
        toast({ title: "Erreur", description: result.message, variant: "destructive" });
      }
    } catch (error: any) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } finally {
      setCheckingEmails(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingConfig) {
      updateMutation.mutate({ id: editingConfig.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleEdit = (config: EmailIntegrationConfig) => {
    setEditingConfig(config);
    setFormData({
      name: config.name,
      targetEmail: config.targetEmail,
      projectId: config.projectId,
      isActive: config.isActive,
      webhookSecret: config.webhookSecret || "",
      defaultPriority: config.defaultPriority || "medium",
      defaultStatus: config.defaultStatus || "todo",
      assigneeId: config.assigneeId || undefined,
      imapEnabled: config.imapEnabled || false,
      imapHost: config.imapHost || "",
      imapPort: config.imapPort || 993,
      imapUser: config.imapUser || "",
      imapPassword: config.imapPassword || "",
      imapUseTls: config.imapUseTls ?? true,
      imapFolder: config.imapFolder || "INBOX",
      imapFilterFrom: config.imapFilterFrom || "",
    });
    setIsCreateDialogOpen(true);
  };

  const copyWebhookUrl = (config: EmailIntegrationConfig) => {
    const webhookUrl = `${window.location.origin}/api/email-integrations/webhook`;
    navigator.clipboard.writeText(webhookUrl);
    toast({ title: "URL webhook copiée" });
  };

  const copyWebhookSecret = (config: EmailIntegrationConfig) => {
    if (config.webhookSecret) {
      navigator.clipboard.writeText(config.webhookSecret);
      toast({ title: "Secret webhook copié" });
    }
  };

  if (isLoading) {
    return <div className="p-6">Chargement...</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Intégrations Email</h1>
          <p className="text-muted-foreground mt-2">
            Transformez automatiquement les emails en tâches SAV
          </p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={resetForm} data-testid="button-create-integration">
              <Plus className="mr-2 h-4 w-4" />
              Nouvelle intégration
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingConfig ? "Modifier l'intégration" : "Nouvelle intégration email"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="name">Nom de l'intégration</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="SAV Production"
                  required
                  data-testid="input-integration-name"
                />
              </div>

              <div>
                <Label htmlFor="targetEmail">Email surveillé</Label>
                <Input
                  id="targetEmail"
                  type="email"
                  value={formData.targetEmail}
                  onChange={(e) => setFormData({ ...formData, targetEmail: e.target.value })}
                  placeholder="sav@votreentreprise.com"
                  required
                  data-testid="input-target-email"
                />
              </div>

              <div>
                <Label htmlFor="projectId">Projet destination</Label>
                <Select
                  value={formData.projectId.toString()}
                  onValueChange={(value) =>
                    setFormData({ ...formData, projectId: parseInt(value) })
                  }
                >
                  <SelectTrigger data-testid="select-project">
                    <SelectValue placeholder="Sélectionner un projet" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id.toString()}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="defaultPriority">Priorité par défaut</Label>
                  <Select
                    value={formData.defaultPriority}
                    onValueChange={(value) =>
                      setFormData({ ...formData, defaultPriority: value })
                    }
                  >
                    <SelectTrigger data-testid="select-priority">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Basse</SelectItem>
                      <SelectItem value="medium">Moyenne</SelectItem>
                      <SelectItem value="high">Haute</SelectItem>
                      <SelectItem value="urgent">Urgente</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="defaultStatus">Statut par défaut</Label>
                  <Select
                    value={formData.defaultStatus}
                    onValueChange={(value) =>
                      setFormData({ ...formData, defaultStatus: value })
                    }
                  >
                    <SelectTrigger data-testid="select-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todo">À faire</SelectItem>
                      <SelectItem value="in_progress">En cours</SelectItem>
                      <SelectItem value="done">Terminé</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="webhookSecret">Secret webhook (auto-généré)</Label>
                <div className="flex gap-2">
                  <Input
                    id="webhookSecret"
                    value={formData.webhookSecret}
                    onChange={(e) => setFormData({ ...formData, webhookSecret: e.target.value })}
                    placeholder="Auto-généré"
                    data-testid="input-webhook-secret"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setFormData({ ...formData, webhookSecret: crypto.randomUUID() })
                    }
                    data-testid="button-regenerate-secret"
                  >
                    Regénérer
                  </Button>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="isActive"
                  checked={formData.isActive}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, isActive: checked })
                  }
                  data-testid="switch-is-active"
                />
                <Label htmlFor="isActive">Activer l'integration</Label>
              </div>

              <div className="border-t pt-4 mt-4">
                <div className="flex items-center space-x-2 mb-4">
                  <Switch
                    id="imapEnabled"
                    checked={formData.imapEnabled}
                    onCheckedChange={(checked) =>
                      setFormData({ ...formData, imapEnabled: checked })
                    }
                    data-testid="switch-imap-enabled"
                  />
                  <Label htmlFor="imapEnabled" className="text-base font-semibold">
                    Mode IMAP direct (sans Make.com)
                  </Label>
                </div>

                {formData.imapEnabled && (
                  <div className="space-y-4 p-4 bg-muted/50 rounded-lg">
                    <p className="text-sm text-muted-foreground">
                      Configurez la connexion IMAP pour recuperer automatiquement les emails.
                    </p>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="imapHost">Serveur IMAP</Label>
                        <Input
                          id="imapHost"
                          value={formData.imapHost}
                          onChange={(e) => setFormData({ ...formData, imapHost: e.target.value })}
                          placeholder="imap.gmail.com"
                          data-testid="input-imap-host"
                        />
                      </div>
                      <div>
                        <Label htmlFor="imapPort">Port</Label>
                        <Input
                          id="imapPort"
                          type="number"
                          value={formData.imapPort}
                          onChange={(e) => setFormData({ ...formData, imapPort: parseInt(e.target.value) || 993 })}
                          placeholder="993"
                          data-testid="input-imap-port"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="imapUser">Utilisateur IMAP</Label>
                        <Input
                          id="imapUser"
                          value={formData.imapUser}
                          onChange={(e) => setFormData({ ...formData, imapUser: e.target.value })}
                          placeholder="email@exemple.com"
                          data-testid="input-imap-user"
                        />
                      </div>
                      <div>
                        <Label htmlFor="imapPassword">Mot de passe / App Password</Label>
                        <Input
                          id="imapPassword"
                          type="password"
                          value={formData.imapPassword}
                          onChange={(e) => setFormData({ ...formData, imapPassword: e.target.value })}
                          placeholder="********"
                          data-testid="input-imap-password"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="imapFolder">Dossier à surveiller</Label>
                        <Input
                          id="imapFolder"
                          value={formData.imapFolder}
                          onChange={(e) => setFormData({ ...formData, imapFolder: e.target.value })}
                          placeholder="INBOX"
                          data-testid="input-imap-folder"
                        />
                      </div>
                      <div>
                        <Label htmlFor="imapFilterFrom">Filtrer par expéditeur (FROM)</Label>
                        <Input
                          id="imapFilterFrom"
                          value={formData.imapFilterFrom}
                          onChange={(e) => setFormData({ ...formData, imapFilterFrom: e.target.value })}
                          placeholder="client@exemple.com (optionnel)"
                          data-testid="input-imap-filter-from"
                        />
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="imapFilterTo">Filtrer par destinataire (TO)</Label>
                      <Input
                        id="imapFilterTo"
                        value={formData.imapFilterTo}
                        onChange={(e) => setFormData({ ...formData, imapFilterTo: e.target.value })}
                        placeholder="prod@com-see.com (idéal pour listes de diffusion)"
                        data-testid="input-imap-filter-to"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        Utilisez ce champ pour les listes de diffusion Google Workspace
                      </p>
                    </div>

                    <div className="flex items-center space-x-2">
                      <Switch
                        id="imapUseTls"
                        checked={formData.imapUseTls}
                        onCheckedChange={(checked) =>
                          setFormData({ ...formData, imapUseTls: checked })
                        }
                        data-testid="switch-imap-tls"
                      />
                      <Label htmlFor="imapUseTls">Utiliser TLS/SSL (recommande)</Label>
                    </div>
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsCreateDialogOpen(false);
                    setEditingConfig(null);
                    resetForm();
                  }}
                  data-testid="button-cancel"
                >
                  Annuler
                </Button>
                <Button type="submit" data-testid="button-save-integration">
                  {editingConfig ? "Mettre à jour" : "Créer"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {configs.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">
              Aucune intégration configurée. Créez-en une pour commencer.
            </p>
          </Card>
        ) : (
          configs.map((config) => {
            const project = projects.find((p) => p.id === config.projectId);
            return (
              <Card key={config.id} className="p-6" data-testid={`card-integration-${config.id}`}>
                <div className="flex items-start justify-between">
                  <div className="space-y-3 flex-1">
                    <div className="flex items-center gap-3">
                      <h3 className="text-xl font-semibold" data-testid={`text-name-${config.id}`}>
                        {config.name}
                      </h3>
                      {config.isActive ? (
                        <span className="flex items-center text-green-600 text-sm" data-testid={`status-active-${config.id}`}>
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Actif
                        </span>
                      ) : (
                        <span className="flex items-center text-gray-400 text-sm" data-testid={`status-inactive-${config.id}`}>
                          <XCircle className="h-4 w-4 mr-1" />
                          Inactif
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <span className="text-muted-foreground">Email surveillé : </span>
                        <span className="font-mono" data-testid={`text-email-${config.id}`}>{config.targetEmail}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Projet : </span>
                        <span data-testid={`text-project-${config.id}`}>{project?.name || "N/A"}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Priorité : </span>
                        <span data-testid={`text-priority-${config.id}`}>{config.defaultPriority}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Statut : </span>
                        <span data-testid={`text-status-${config.id}`}>{config.defaultStatus}</span>
                      </div>
                    </div>
                    {config.imapEnabled && (
                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                          <Server className="h-3 w-3 mr-1" />
                          IMAP: {config.imapHost}
                        </Badge>
                        {config.imapFilterFrom && (
                          <Badge variant="outline">
                            <Mail className="h-3 w-3 mr-1" />
                            De: {config.imapFilterFrom}
                          </Badge>
                        )}
                        {config.imapFilterTo && (
                          <Badge variant="outline" className="bg-green-50 border-green-200">
                            <Mail className="h-3 w-3 mr-1" />
                            À: {config.imapFilterTo}
                          </Badge>
                        )}
                      </div>
                    )}
                    <div className="flex gap-2 flex-wrap">
                      {config.imapEnabled ? (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => testImapConnection(config.id)}
                            disabled={testingConnection === config.id}
                            data-testid={`button-test-imap-${config.id}`}
                          >
                            {testingConnection === config.id ? (
                              <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                            ) : (
                              <Server className="h-3 w-3 mr-1" />
                            )}
                            Tester connexion
                          </Button>
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => checkEmailsNow(config.id)}
                            disabled={checkingEmails === config.id}
                            data-testid={`button-check-emails-${config.id}`}
                          >
                            {checkingEmails === config.id ? (
                              <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                            ) : (
                              <RefreshCw className="h-3 w-3 mr-1" />
                            )}
                            Verifier maintenant
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setShowNotificationsFor(showNotificationsFor === config.id ? null : config.id)}
                            data-testid={`button-notifications-${config.id}`}
                          >
                            <Bell className="h-3 w-3 mr-1" />
                            Notifications
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => copyWebhookUrl(config)}
                            data-testid={`button-copy-url-${config.id}`}
                          >
                            <Copy className="h-3 w-3 mr-1" />
                            Copier URL webhook
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => copyWebhookSecret(config)}
                            data-testid={`button-copy-secret-${config.id}`}
                          >
                            <Copy className="h-3 w-3 mr-1" />
                            Copier secret
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEdit(config)}
                      data-testid={`button-edit-${config.id}`}
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteMutation.mutate(config.id)}
                      data-testid={`button-delete-${config.id}`}
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                </div>
                
                {showNotificationsFor === config.id && (
                  <div className="mt-4 pt-4 border-t">
                    <EmailNotificationTemplates 
                      configId={config.id} 
                      configName={config.name} 
                    />
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>

      <Card className="p-6 bg-blue-50 dark:bg-blue-950">
        <h3 className="font-semibold mb-2">Configuration Make.com</h3>
        <p className="text-sm text-muted-foreground mb-3">
          Pour chaque intégration, configurez un webhook dans Make.com :
        </p>
        <ol className="text-sm space-y-2 list-decimal list-inside">
          <li>Créez un nouveau scénario dans Make.com</li>
          <li>Ajoutez un trigger "Webhook" → "Custom webhook"</li>
          <li>Copiez l'URL webhook affichée ci-dessus</li>
          <li>
            Dans Make.com, ajoutez un module HTTP → "Make a request" qui envoie les données à votre
            webhook
          </li>
          <li>Ajoutez le header "X-Webhook-Signature" avec le secret copié</li>
        </ol>
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => window.open("/MAKE_EMAIL_INTEGRATION.md", "_blank")}
          data-testid="button-view-documentation"
        >
          Voir la documentation complète
        </Button>
      </Card>
    </div>
  );
}
