import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { Mail, CheckCircle, XCircle, Send, Database, ExternalLink, FileText, Download } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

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

export default function EmailIntegration() {
  const queryClient = useQueryClient();
  const [testEmail, setTestEmail] = useState({
    from: "client@example.com",
    subject: "Test d'intégration email",
    body: "Ceci est un test d'intégration email automatique pour le projet SAV."
  });

  // Récupérer les intégrations email
  const { data: emails = [], isLoading } = useQuery<EmailIntegration[]>({
    queryKey: ["/api/email/integrations"],
  });

  // Mutation pour tester l'intégration
  const testIntegrationMutation = useMutation({
    mutationFn: () => apiRequest("/api/email/test", "POST"),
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

  // Mutation pour envoyer un webhook simulé
  const webhookMutation = useMutation({
    mutationFn: (data: any) => apiRequest("/api/email/webhook", "POST", data),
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
    webhookMutation.mutate(webhookData);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('fr-FR');
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-2 mb-6">
        <Mail className="w-6 h-6 text-blue-600" />
        <h1 className="text-2xl font-bold">Intégration Email</h1>
      </div>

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
              />
            </div>
            
            <div>
              <Label htmlFor="test-subject">Sujet</Label>
              <Input
                id="test-subject"
                value={testEmail.subject}
                onChange={(e) => setTestEmail({ ...testEmail, subject: e.target.value })}
                placeholder="Sujet de l'email"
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
              />
            </div>
            
            <div className="flex gap-2">
              <Button
                onClick={handleTestIntegration}
                disabled={testIntegrationMutation.isPending}
                className="flex-1"
              >
                {testIntegrationMutation.isPending ? "Test en cours..." : "Test rapide"}
              </Button>
              
              <Button
                onClick={handleCustomWebhook}
                disabled={webhookMutation.isPending}
                variant="outline"
                className="flex-1"
              >
                {webhookMutation.isPending ? "Envoi..." : "Test personnalisé"}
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
            <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
              <h3 className="font-semibold mb-2 text-blue-800">Email de réception</h3>
              <p className="text-sm text-blue-600">pro@com-see.com</p>
              <p className="text-xs text-blue-500 mt-1">Liste mail Google Workspace</p>
            </div>
            
            <div className="bg-green-50 p-4 rounded-lg border border-green-200">
              <h3 className="font-semibold mb-2 text-green-800">Projet cible</h3>
              <p className="text-sm text-green-600">SAV (Service Après-Vente)</p>
              <p className="text-xs text-green-500 mt-1">Les emails deviennent des tâches automatiquement</p>
            </div>
            
            <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
              <h3 className="font-semibold mb-2 text-purple-800">URL du webhook</h3>
              <div className="flex items-center gap-2">
                <code className="text-sm text-purple-600 bg-purple-100 px-2 py-1 rounded flex-1 break-all">
                  {window.location.origin}/api/email/webhook
                </code>
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => navigator.clipboard.writeText(`${window.location.origin}/api/email/webhook`)}
                >
                  Copier
                </Button>
              </div>
            </div>
            
            <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
              <h3 className="font-semibold mb-2 text-yellow-800">Solutions d'intégration</h3>
              <div className="space-y-2">
                <div className="bg-white p-3 rounded border border-yellow-300">
                  <h4 className="font-medium text-yellow-900 mb-1">🚀 Recommandé : Make.com</h4>
                  <p className="text-xs text-yellow-700">Solution no-code simple et visuelle</p>
                  <ul className="text-xs text-yellow-600 mt-1 space-y-1">
                    <li>• Interface glisser-déposer</li>
                    <li>• Monitoring intégré</li>
                    <li>• Gratuit jusqu'à 1000 emails/mois</li>
                  </ul>
                </div>
                <div className="bg-white p-3 rounded border border-yellow-300">
                  <h4 className="font-medium text-yellow-900 mb-1">⚙️ Avancé : Google Apps Script</h4>
                  <p className="text-xs text-yellow-700">Solution avec code personnalisable</p>
                  <ul className="text-xs text-yellow-600 mt-1 space-y-1">
                    <li>• Contrôle total du traitement</li>
                    <li>• Gratuit mais nécessite du code</li>
                  </ul>
                </div>
              </div>
              <div className="flex gap-2 mt-3">
                <Button 
                  size="sm" 
                  variant="default"
                  onClick={() => window.open('/MAKE_EMAIL_INTEGRATION.md', '_blank')}
                  className="flex items-center gap-1"
                >
                  <FileText className="w-3 h-3" />
                  Guide Make.com
                </Button>
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => window.open('/google-apps-script.js', '_blank')}
                  className="flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  Script Google Apps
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
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : emails.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Mail className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <p>Aucun email reçu pour le moment</p>
              <p className="text-sm">Utilisez le bouton de test ci-dessus pour tester l'intégration</p>
            </div>
          ) : (
            <div className="space-y-4">
              {emails.map((email) => (
                <div key={email.id} className="border rounded-lg p-4 hover:bg-gray-50 transition-colors">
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
                      
                      <div className="text-sm text-gray-600 space-y-1">
                        <p><strong>De:</strong> {email.fromEmail}</p>
                        <p><strong>À:</strong> {email.toEmail}</p>
                        <p><strong>Reçu le:</strong> {formatDate(email.createdAt)}</p>
                        {email.processed && email.taskId && (
                          <p className="flex items-center gap-1">
                            <strong>Tâche créée:</strong> 
                            <span className="text-blue-600">#{email.taskId}</span>
                            <ExternalLink className="w-3 h-3" />
                          </p>
                        )}
                      </div>
                      
                      <div className="mt-2 p-2 bg-gray-100 rounded text-sm">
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
    </div>
  );
}