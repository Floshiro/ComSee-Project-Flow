import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Plus, Trash2, Edit2, Mail, Variable, Send, Save, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  EMAIL_NOTIFICATION_TYPE_LABELS,
  EMAIL_TEMPLATE_VARIABLES,
} from "@shared/schema";

interface EmailNotificationTemplate {
  id: number;
  configId: number;
  type: string;
  subject: string;
  body: string;
  isActive: boolean;
  triggerStatus: string | null;
  replyTo: string | null;
  createdAt: string;
  updatedAt: string;
}

interface Props {
  configId: number;
  configName: string;
}

const TASK_STATUSES = [
  { value: "todo", label: "À faire" },
  { value: "in_progress", label: "En cours" },
  { value: "review", label: "En révision" },
  { value: "done", label: "Terminé" },
];

export function EmailNotificationTemplates({ configId, configName }: Props) {
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<EmailNotificationTemplate | null>(null);
  const [formData, setFormData] = useState({
    type: "task_taken" as string,
    subject: "",
    body: "",
    isActive: true,
    triggerStatus: "",
    replyTo: "",
  });

  const { data: templatesResponse, isLoading } = useQuery<{ success: boolean; templates: EmailNotificationTemplate[] }>({
    queryKey: ["/api/email-integrations/notification-templates", configId],
    queryFn: async () => {
      const res = await fetch(`/api/email-integrations/notification-templates/${configId}`);
      return res.json();
    },
  });

  const templates = templatesResponse?.templates || [];

  const createMutation = useMutation({
    mutationFn: (data: typeof formData) =>
      apiRequest("POST", "/api/email-integrations/notification-templates", {
        ...data,
        configId,
        triggerStatus: data.triggerStatus || null,
        replyTo: data.replyTo || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-integrations/notification-templates", configId] });
      toast({ title: "Template créé avec succès" });
      resetForm();
    },
    onError: () => {
      toast({ title: "Erreur lors de la création", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: typeof formData }) =>
      apiRequest("PUT", `/api/email-integrations/notification-templates/${id}`, {
        ...data,
        triggerStatus: data.triggerStatus || null,
        replyTo: data.replyTo || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-integrations/notification-templates", configId] });
      toast({ title: "Template mis à jour" });
      resetForm();
    },
    onError: () => {
      toast({ title: "Erreur lors de la mise à jour", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiRequest("DELETE", `/api/email-integrations/notification-templates/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-integrations/notification-templates", configId] });
      toast({ title: "Template supprimé" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la suppression", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({
      type: "task_taken",
      subject: "",
      body: "",
      isActive: true,
      triggerStatus: "",
      replyTo: "",
    });
    setIsEditing(false);
    setEditingTemplate(null);
  };

  const handleEdit = (template: EmailNotificationTemplate) => {
    setEditingTemplate(template);
    setFormData({
      type: template.type,
      subject: template.subject,
      body: template.body,
      isActive: template.isActive,
      triggerStatus: template.triggerStatus || "",
      replyTo: template.replyTo || "",
    });
    setIsEditing(true);
  };

  const handleSave = () => {
    if (editingTemplate) {
      updateMutation.mutate({ id: editingTemplate.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const insertVariable = (variable: string) => {
    setFormData(prev => ({
      ...prev,
      body: prev.body + variable,
    }));
  };

  const insertVariableInSubject = (variable: string) => {
    setFormData(prev => ({
      ...prev,
      subject: prev.subject + variable,
    }));
  };

  const getDefaultTemplate = (type: string) => {
    if (type === "task_taken") {
      return {
        subject: "Votre demande #{{task_id}} a été prise en charge",
        body: `Bonjour {{sender_name}},

Nous avons bien reçu votre demande concernant : {{task_title}}

Votre demande a été prise en charge par {{assignee_name}} et est en cours de traitement.

Référence : #{{task_id}}
Projet : {{project_name}}

Nous vous tiendrons informé(e) de l'avancement de votre demande.

Cordialement,
L'équipe ${configName}`,
      };
    } else {
      return {
        subject: "Votre demande #{{task_id}} est clôturée",
        body: `Bonjour {{sender_name}},

Nous vous informons que votre demande concernant : {{task_title}} a été traitée et clôturée.

Référence : #{{task_id}}
Projet : {{project_name}}
Date de clôture : {{date}}

Si vous avez des questions supplémentaires, n'hésitez pas à nous contacter.

Cordialement,
L'équipe ${configName}`,
      };
    }
  };

  const applyDefaultTemplate = () => {
    const defaults = getDefaultTemplate(formData.type);
    setFormData(prev => ({
      ...prev,
      subject: defaults.subject,
      body: defaults.body,
    }));
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Mail className="h-5 w-5" />
          Notifications automatiques
        </h3>
        <Button
          onClick={() => {
            resetForm();
            setIsEditing(true);
          }}
          size="sm"
          data-testid="button-add-template"
        >
          <Plus className="h-4 w-4 mr-1" />
          Nouveau template
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        Configurez des emails automatiques envoyés à l'expéditeur original lorsque le statut d'une tâche SAV change.
      </p>

      {templates.length === 0 && !isEditing ? (
        <Card className="p-6 text-center text-muted-foreground">
          <Mail className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p>Aucun template configuré</p>
          <p className="text-sm mt-2">
            Créez des templates pour envoyer des notifications automatiques aux clients.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {templates.map((template) => (
            <Card key={template.id} className="p-4" data-testid={`template-card-${template.id}`}>
              <div className="flex justify-between items-start">
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={template.isActive ? "default" : "secondary"}>
                      {template.isActive ? "Actif" : "Inactif"}
                    </Badge>
                    <Badge variant="outline">
                      {EMAIL_NOTIFICATION_TYPE_LABELS[template.type] || template.type}
                    </Badge>
                    {template.triggerStatus && (
                      <Badge variant="outline" className="bg-blue-50">
                        Déclenché par : {TASK_STATUSES.find(s => s.value === template.triggerStatus)?.label || template.triggerStatus}
                      </Badge>
                    )}
                  </div>
                  <p className="font-medium">{template.subject}</p>
                  <p className="text-sm text-muted-foreground line-clamp-2">{template.body}</p>
                </div>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleEdit(template)}
                    data-testid={`button-edit-template-${template.id}`}
                  >
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteMutation.mutate(template.id)}
                    data-testid={`button-delete-template-${template.id}`}
                  >
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={isEditing} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingTemplate ? "Modifier le template" : "Nouveau template de notification"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Type de notification</Label>
                <Select
                  value={formData.type}
                  onValueChange={(value) => setFormData({ ...formData, type: value })}
                >
                  <SelectTrigger data-testid="select-notification-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="task_taken">Prise en charge</SelectItem>
                    <SelectItem value="task_closed">Clôture</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Déclenché par le statut (optionnel)</Label>
                <Select
                  value={formData.triggerStatus || "any"}
                  onValueChange={(value) => setFormData({ ...formData, triggerStatus: value === "any" ? "" : value })}
                >
                  <SelectTrigger data-testid="select-trigger-status">
                    <SelectValue placeholder="Tous les changements" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Tous les changements</SelectItem>
                    {TASK_STATUSES.map((status) => (
                      <SelectItem key={status.value} value={status.value}>
                        {status.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <Label>Sujet de l'email</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={applyDefaultTemplate}
                  data-testid="button-apply-default"
                >
                  Appliquer le template par défaut
                </Button>
              </div>
              <Input
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                placeholder="Ex: Votre demande #{{task_id}} a été prise en charge"
                data-testid="input-subject"
              />
            </div>

            <div className="space-y-2">
              <Label>Corps de l'email</Label>
              <Textarea
                value={formData.body}
                onChange={(e) => setFormData({ ...formData, body: e.target.value })}
                placeholder="Rédigez le contenu de l'email..."
                rows={10}
                className="font-mono text-sm"
                data-testid="textarea-body"
              />
            </div>

            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="variables">
                <AccordionTrigger className="text-sm">
                  <div className="flex items-center gap-2">
                    <Variable className="h-4 w-4" />
                    Variables disponibles
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="grid grid-cols-2 gap-2 p-2">
                    {EMAIL_TEMPLATE_VARIABLES.map((variable) => (
                      <div
                        key={variable.key}
                        className="flex items-center justify-between p-2 bg-muted rounded-md text-sm"
                      >
                        <div>
                          <code className="text-primary">{variable.key}</code>
                          <p className="text-xs text-muted-foreground">{variable.description}</p>
                        </div>
                        <div className="flex gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => insertVariableInSubject(variable.key)}
                            title="Insérer dans le sujet"
                          >
                            S
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => insertVariable(variable.key)}
                            title="Insérer dans le corps"
                          >
                            C
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            <div className="space-y-2">
              <Label>Adresse de réponse (optionnel)</Label>
              <Input
                value={formData.replyTo}
                onChange={(e) => setFormData({ ...formData, replyTo: e.target.value })}
                placeholder="support@example.com"
                data-testid="input-reply-to"
              />
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                id="is-active"
                checked={formData.isActive}
                onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                data-testid="switch-is-active"
              />
              <Label htmlFor="is-active">Template actif</Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={resetForm} data-testid="button-cancel">
              Annuler
            </Button>
            <Button
              onClick={handleSave}
              disabled={!formData.subject || !formData.body || createMutation.isPending || updateMutation.isPending}
              data-testid="button-save-template"
            >
              {(createMutation.isPending || updateMutation.isPending) && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              <Save className="h-4 w-4 mr-2" />
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
