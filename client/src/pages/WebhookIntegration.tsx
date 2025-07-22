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
            </div>

            <div className="space-y-2">
              <Label>Secret Webhook</Label>
              <Input
                value={config?.webhookSecret || "Non configuré"}
                readOnly
                type="password"
              />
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
                  <strong>Variables d'environnement</strong>
                  <div className="mt-2 p-2 bg-muted rounded text-xs font-mono">
                    MAKE_WEBHOOK_URL=https://hook.eu1.make.com/...<br/>
                    WEBHOOK_SECRET=votre_secret_optionnel
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <div className="flex-shrink-0 w-6 h-6 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-xs font-bold">
                  4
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
                <p className="text-sm text-muted-foreground">
                  Configurez d'abord l'URL du webhook dans les variables d'environnement
                </p>
              )}
            </div>

            {config?.active && (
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
      projectId: 1
    }
  }
}, null, 2)}
                </pre>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}