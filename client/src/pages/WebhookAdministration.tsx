import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { 
  Webhook, 
  Send, 
  CheckCircle, 
  AlertCircle, 
  Settings,
  ExternalLink,
  Copy,
  Mail,
  XCircle,
  Database,
  FileText,
  Download
} from "lucide-react";

interface WebhookConfig {
  makeWebhookUrl: string;
  webhookSecret: string;
  events: string[];
  active: boolean;
}

interface EmailIntegration {
  id: number;
  fromEmail: string;
  toEmail: string;
  subject: string;
  body: string;
  messageId: string | null;
  taskId: number | null;
  projectId: number;
  processed: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function WebhookAdministration() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // États pour webhooks Make.com
  const [webhookUrl, setWebhookUrl] = useState("");
  
  // États pour intégration email
  const [testEmail, setTestEmail] = useState({
    from: "client@example.com",
    subject: "Test d'intégration email",
    body: "Ceci est un test d'intégration email automatique pour le projet SAV."
  });

  // Récupérer la configuration des webhooks
  const { data: config, isLoading: configLoading } = useQuery<WebhookConfig>({
    queryKey: ["/api/webhooks/config"],
    retry: false,
  });

  // Récupérer les intégrations email
  const { data: emails = [], isLoading: emailsLoading } = useQuery<EmailIntegration[]>({
    queryKey: ["/api/email/integrations"],
  });

  // Mutation pour tester le webhook Make.com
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

  // Mutation pour tester l'intégration email
  const testIntegrationMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/email/test"),
    onSuccess: (data) => {
      toast({
        title: "Test réussi",
        description: data.message,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/email/integrations"] });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur de test",
        description: error.message || "Le test a échoué",
        variant: "destructive",
      });
    },
  });

  // Mutation pour envoyer un webhook email simulé
  const webhookEmailMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/email/webhook", data),
    onSuccess: (data) => {
      toast({
        title: "Webhook traité",
        description: data.message,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/email/integrations"] });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur webhook",
        description: error.message || "Le webhook a échoué",
        variant: "destructive",
      });
    },
  });

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copié !",
      description: "Le texte a été copié dans le presse-papiers.",
    });
  };

  const handleTestIntegration = () => {
    testIntegrationMutation.mutate();
  };

  const handleCustomWebhook = () => {
    // Utiliser la structure JSON exacte attendue par Make.com
    const webhookData = {
      date: new Date().toISOString(),
      Sujet: testEmail.subject,
      email: testEmail.from,
      texte: testEmail.body,
    };
    webhookEmailMutation.mutate(webhookData);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('fr-FR');
  };

  const eventLabels = {
    "task.created": "Tâche créée",
    "task.updated": "Tâche mise à jour", 
    "task.deleted": "Tâche supprimée"
  };

  if (configLoading || emailsLoading) {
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
          <h1 className="text-3xl font-bold">Administration des Webhooks</h1>
          <p className="text-muted-foreground">
            Gérez les intégrations webhooks et emails pour l'automatisation des tâches
          </p>
        </div>
      </div>

      <Tabs defaultValue="make-webhooks" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="make-webhooks" className="flex items-center gap-2" data-testid="tab-make-webhooks">
            <Webhook className="h-4 w-4" />
            Webhooks Make.com
          </TabsTrigger>
          <TabsTrigger value="email-sav" className="flex items-center gap-2" data-testid="tab-email-sav">
            <Mail className="h-4 w-4" />
            Email vers SAV
          </TabsTrigger>
        </TabsList>

        <TabsContent value="make-webhooks" className="space-y-6">
          {/* Message d'aide pour la configuration */}
          {!config?.active && (
            <div className="bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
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
                        </div>
                      </div>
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
                    data-testid="button-test-make-webhook"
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
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="email-sav" className="space-y-6">
          {/* Section de test */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Send className="w-5 h-5" />
                  Test d'intégration
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="test-from">Email expéditeur</Label>
                  <Input
                    id="test-from"
                    value={testEmail.from}
                    onChange={(e) => setTestEmail({ ...testEmail, from: e.target.value })}
                    placeholder="client@example.com"
                    data-testid="input-email-from"
                  />
                </div>
                
                <div>
                  <Label htmlFor="test-subject">Sujet</Label>
                  <Input
                    id="test-subject"
                    value={testEmail.subject}
                    onChange={(e) => setTestEmail({ ...testEmail, subject: e.target.value })}
                    placeholder="Sujet de l'email"
                    data-testid="input-email-subject"
                  />
                </div>
                
                <div>
                  <Label htmlFor="test-body">Message</Label>
                  <Textarea
                    id="test-body"
                    value={testEmail.body}
                    onChange={(e) => setTestEmail({ ...testEmail, body: e.target.value })}
                    placeholder="Contenu de l'email"
                    rows={4}
                    data-testid="textarea-email-body"
                  />
                </div>
                
                <div className="flex gap-2">
                  <Button
                    onClick={handleTestIntegration}
                    disabled={testIntegrationMutation.isPending}
                    className="flex-1"
                    data-testid="button-test-quick"
                  >
                    {testIntegrationMutation.isPending ? "Test en cours..." : "Test rapide"}
                  </Button>
                  
                  <Button
                    onClick={handleCustomWebhook}
                    disabled={webhookEmailMutation.isPending}
                    variant="outline"
                    className="flex-1"
                    data-testid="button-test-custom"
                  >
                    {webhookEmailMutation.isPending ? "Envoi..." : "Test personnalisé"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="w-5 h-5" />
                  Configuration Google Workspace
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
                  <h3 className="font-semibold mb-2 text-blue-800 dark:text-blue-200">Email de réception</h3>
                  <p className="text-sm text-blue-600 dark:text-blue-400">pro@com-see.com</p>
                  <p className="text-xs text-blue-500 dark:text-blue-500 mt-1">Liste mail Google Workspace</p>
                </div>
                
                <div className="bg-green-50 dark:bg-green-950 p-4 rounded-lg border border-green-200 dark:border-green-800">
                  <h3 className="font-semibold mb-2 text-green-800 dark:text-green-200">Projet cible</h3>
                  <p className="text-sm text-green-600 dark:text-green-400">SAV (Service Après-Vente)</p>
                  <p className="text-xs text-green-500 dark:text-green-500 mt-1">Les emails deviennent des tâches automatiquement</p>
                </div>
                
                <div className="bg-purple-50 dark:bg-purple-950 p-4 rounded-lg border border-purple-200 dark:border-purple-800">
                  <h3 className="font-semibold mb-2 text-purple-800 dark:text-purple-200">URL du webhook</h3>
                  <div className="flex items-center gap-2">
                    <code className="text-sm text-purple-600 dark:text-purple-400 bg-purple-100 dark:bg-purple-900 px-2 py-1 rounded flex-1 break-all">
                      {window.location.origin}/api/email/webhook
                    </code>
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => copyToClipboard(`${window.location.origin}/api/email/webhook`)}
                      data-testid="button-copy-webhook-url"
                    >
                      Copier
                    </Button>
                  </div>
                </div>
                
                <div className="bg-yellow-50 dark:bg-yellow-950 p-4 rounded-lg border border-yellow-200 dark:border-yellow-800">
                  <h3 className="font-semibold mb-2 text-yellow-800 dark:text-yellow-200">Solutions d'intégration</h3>
                  <div className="space-y-2">
                    <div className="bg-white dark:bg-gray-800 p-3 rounded border border-yellow-300 dark:border-yellow-700">
                      <h4 className="font-medium text-yellow-900 dark:text-yellow-100 mb-1">🚀 Recommandé : Make.com</h4>
                      <p className="text-xs text-yellow-700 dark:text-yellow-300">Solution no-code simple et visuelle</p>
                      <ul className="text-xs text-yellow-600 dark:text-yellow-400 mt-1 space-y-1">
                        <li>• Interface glisser-déposer</li>
                        <li>• Monitoring intégré</li>
                        <li>• Gratuit jusqu'à 1000 emails/mois</li>
                      </ul>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <Button 
                      size="sm" 
                      variant="default"
                      onClick={() => window.open('/MAKE_EMAIL_INTEGRATION.md', '_blank')}
                      className="flex items-center gap-1"
                      data-testid="button-guide-make"
                    >
                      <FileText className="w-3 h-3" />
                      Guide Make.com
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Liste des emails reçus */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="w-5 h-5" />
                Emails reçus ({emails.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {emails.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Mail className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
                  <p>Aucun email reçu pour le moment</p>
                  <p className="text-sm">Utilisez le bouton de test ci-dessus pour tester l'intégration</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {emails.map((email) => (
                    <div key={email.id} className="border rounded-lg p-4 hover:bg-muted/50 transition-colors">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-semibold">{email.subject}</h3>
                            <Badge variant={email.processed ? "default" : "secondary"}>
                              {email.processed ? (
                                <CheckCircle className="w-3 h-3 mr-1" />
                              ) : (
                                <XCircle className="w-3 h-3 mr-1" />
                              )}
                              {email.processed ? "Traité" : "En attente"}
                            </Badge>
                          </div>
                          
                          <div className="text-sm text-muted-foreground space-y-1">
                            <p><strong>De:</strong> {email.fromEmail}</p>
                            <p><strong>À:</strong> {email.toEmail}</p>
                            <p><strong>Reçu le:</strong> {formatDate(email.createdAt)}</p>
                            {email.processed && email.taskId && (
                              <p className="flex items-center gap-1">
                                <strong>Tâche créée:</strong> 
                                <span className="text-primary">#{email.taskId}</span>
                                <ExternalLink className="w-3 h-3" />
                              </p>
                            )}
                          </div>
                          
                          <div className="mt-2 p-2 bg-muted rounded text-sm">
                            {email.body.length > 200 
                              ? `${email.body.substring(0, 200)}...` 
                              : email.body
                            }
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}