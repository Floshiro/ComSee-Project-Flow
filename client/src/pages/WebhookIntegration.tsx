import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { 
  Webhook, 
  Send, 
  CheckCircle, 
  AlertCircle, 
  Settings,
  ExternalLink,
  Copy
} from "lucide-react";

interface WebhookConfig {
  makeWebhookUrl: string;
  webhookSecret: string;
  events: string[];
  active: boolean;
}

export default function WebhookIntegration() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [webhookUrl, setWebhookUrl] = useState("");

  // Récupérer la configuration actuelle
  const { data: config, isLoading } = useQuery<WebhookConfig>({
    queryKey: ["/api/webhooks/config"],
    retry: false,
  });

  // Mutation pour tester le webhook
  const testWebhookMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/webhooks/test");
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Test réussi !",
        description: "Le webhook de test a été envoyé avec succès à Make.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: "Échec de l'envoi du webhook de test.",
        variant: "destructive",
      });
    },
  });

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copié !",
      description: "L'URL a été copiée dans le presse-papiers.",
    });
  };

  const eventLabels = {
    "task.created": "Tâche créée",
    "task.updated": "Tâche mise à jour", 
    "task.deleted": "Tâche supprimée"
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center gap-3">
        <Webhook className="h-8 w-8 text-primary" />
        <div>
          <h1 className="text-3xl font-bold">Intégration Make.com</h1>
          <p className="text-muted-foreground">
            Configurez les webhooks pour synchroniser les tâches avec vos scénarios Make
          </p>
        </div>
      </div>

      {/* Message d'aide pour la configuration */}
      {!config?.active && (
        <div className="bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg p-4 mb-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="font-medium text-amber-800 dark:text-amber-200 mb-1">
                Configuration requise
              </h3>
              <p className="text-sm text-amber-700 dark:text-amber-300 mb-3">
                Pour activer les webhooks Make.com, vous devez configurer les variables d'environnement dans Replit :
              </p>
              <ol className="text-sm text-amber-700 dark:text-amber-300 space-y-2 pl-4">
                <li className="flex gap-2">
                  <span className="font-medium">1.</span>
                  <span>Cliquez sur l'onglet <strong>"Secrets"</strong> dans le panneau de gauche de Replit</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-medium">2.</span>
                  <span>Ajoutez la variable <code className="bg-amber-100 dark:bg-amber-900 px-1 rounded font-mono">MAKE_WEBHOOK_URL</code></span>
                </li>
                <li className="flex gap-2">
                  <span className="font-medium">3.</span>
                  <span>Collez l'URL de votre webhook Make.com (commence par https://hook.eu1.make.com/...)</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-medium">4.</span>
                  <span>Redémarrez l'application pour appliquer les changements</span>
                </li>
              </ol>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Configuration actuelle */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Configuration Actuelle
            </CardTitle>
            <CardDescription>
              État de la configuration des webhooks Make
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Statut</Label>
              <Badge variant={config?.active ? "default" : "secondary"}>
                {config?.active ? (
                  <>
                    <CheckCircle className="h-3 w-3 mr-1" />
                    Actif
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-3 w-3 mr-1" />
                    Inactif
                  </>
                )}
              </Badge>
            </div>

            <div className="space-y-2">
              <Label>URL du Webhook Make</Label>
              <div className="flex gap-2">
                <Input
                  value={config?.makeWebhookUrl || "Non configuré"}
                  readOnly
                  className="flex-1"
                />
                {config?.makeWebhookUrl && (
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => copyToClipboard(config.makeWebhookUrl)}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                )}
              </div>
              {!config?.active && (
                <p className="text-sm text-amber-600 dark:text-amber-400">
                  ⚠️ Configurez MAKE_WEBHOOK_URL dans les variables d'environnement Replit
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Secret Webhook</Label>
              <Input
                value={config?.webhookSecret || "Non configuré"}
                readOnly
                type="password"
              />
              <p className="text-xs text-muted-foreground">
                Optionnel : Variable WEBHOOK_SECRET pour sécuriser les webhooks
              </p>
            </div>

            <div className="space-y-2">
              <Label>Événements surveillés</Label>
              <div className="flex flex-wrap gap-2">
                {config?.events.map((event) => (
                  <Badge key={event} variant="outline">
                    {eventLabels[event as keyof typeof eventLabels] || event}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Instructions d'installation */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ExternalLink className="h-5 w-5" />
              Configuration Make.com
            </CardTitle>
            <CardDescription>
              Étapes pour configurer l'intégration avec Make
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3 text-sm">
              <div className="flex gap-3">
                <div className="flex-shrink-0 w-6 h-6 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-xs font-bold">
                  1
                </div>
                <div>
                  <strong>Créer un scénario Make</strong>
                  <p className="text-muted-foreground">
                    Créez un nouveau scénario sur Make.com avec un trigger "Webhook"
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <div className="flex-shrink-0 w-6 h-6 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-xs font-bold">
                  2
                </div>
                <div>
                  <strong>Copier l'URL du webhook</strong>
                  <p className="text-muted-foreground">
                    Copiez l'URL générée par Make et ajoutez-la aux variables d'environnement
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <div className="flex-shrink-0 w-6 h-6 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-xs font-bold">
                  3
                </div>
                <div>
                  <strong>Configuration dans Replit</strong>
                  <p className="text-muted-foreground mb-2">
                    Ajoutez ces variables dans l'onglet "Secrets" de Replit :
                  </p>
                  <div className="mt-2 p-3 bg-muted rounded">
                    <div className="text-xs font-mono space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-blue-600 dark:text-blue-400">MAKE_WEBHOOK_URL</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard("MAKE_WEBHOOK_URL")}
                          className="h-6 px-2"
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Valeur : https://hook.eu1.make.com/votre-url-webhook
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-blue-600 dark:text-blue-400">WEBHOOK_SECRET</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard("WEBHOOK_SECRET")}
                          className="h-6 px-2"
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Valeur : votre_secret_optionnel (pour la sécurité)
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <div className="flex-shrink-0 w-6 h-6 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-xs font-bold">
                  4
                </div>
                <div>
                  <strong>Redémarrer l'application</strong>
                  <p className="text-muted-foreground">
                    Après avoir ajouté les variables, redémarrez l'application pour les prendre en compte
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <div className="flex-shrink-0 w-6 h-6 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-xs font-bold">
                  5
                </div>
                <div>
                  <strong>Tester l'intégration</strong>
                  <p className="text-muted-foreground">
                    Utilisez le bouton de test ci-dessous pour valider la configuration
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Test du webhook */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Send className="h-5 w-5" />
              Test du Webhook
            </CardTitle>
            <CardDescription>
              Envoyer un webhook de test pour valider la configuration
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <Button
                onClick={() => testWebhookMutation.mutate()}
                disabled={testWebhookMutation.isPending || !config?.active}
                className="flex items-center gap-2"
              >
                <Send className="h-4 w-4" />
                {testWebhookMutation.isPending ? "Envoi..." : "Envoyer Test"}
              </Button>
              
              {!config?.active && (
                <div className="text-sm text-muted-foreground">
                  <p className="mb-2">⚠️ Configuration requise :</p>
                  <p className="text-xs">
                    Ajoutez <code className="bg-muted px-1 rounded font-mono">MAKE_WEBHOOK_URL</code> dans l'onglet "Secrets" de Replit
                  </p>
                </div>
              )}
            </div>

            {config?.active && (
              <>
                <div className="mt-4 bg-red-50 dark:bg-red-900/20 p-4 rounded-lg border border-red-200 dark:border-red-800">
                  <h4 className="font-medium text-red-800 dark:text-red-200 mb-2 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    🚨 Votre scénario Make crée des doublons ?
                  </h4>
                  <div className="text-sm text-red-700 dark:text-red-300 space-y-2">
                    <p><strong>Problème :</strong> Vos mises à jour de tâches créent de nouveaux événements au lieu de modifier l'existant.</p>
                    <p><strong>Cause :</strong> Votre scénario Make n'utilise pas le champ <code className="bg-red-100 dark:bg-red-800 px-1 rounded">calendarEventId</code> pour identifier l'événement existant.</p>
                    <div className="bg-red-100 dark:bg-red-800/50 p-3 rounded mt-2">
                      <p className="font-medium mb-1">Solution :</p>
                      <ol className="space-y-1 text-xs list-decimal list-inside">
                        <li>Ajoutez un <strong>Router</strong> avec 4 routes dans Make.com</li>
                        <li>Route "task.updated" avec filtre sur <code>calendarEventId</code> existant → <strong>Update Event</strong></li>
                        <li>Route "task.updated" avec <code>calendarEventId</code> vide → <strong>Create Event</strong></li>
                        <li>Consultez le fichier <code>MAKE_CONFIGURATION_STEP_BY_STEP.md</code></li>
                      </ol>
                    </div>
                  </div>
                </div>

                <div className="mt-4 p-4 bg-muted rounded-lg">
                  <h4 className="font-medium mb-2">Données de test envoyées :</h4>
                  <pre className="text-xs overflow-x-auto">
{JSON.stringify({
  event: "task.created",
  timestamp: new Date().toISOString(),
  data: {
    task: {
      id: 999,
      title: "Test Webhook",
      description: "Tâche de test pour valider le webhook Make",
      status: "todo",
      priority: "medium",
      projectId: 1,
      clientId: "Nom du Client", // ✅ Nom au lieu d'un numéro
      calendarEventId: null
    },
    eventType: "new", // ✅ Indicateur nouvel événement vs modification
    isNewEvent: true
  }
}, null, 2)}
                  </pre>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}