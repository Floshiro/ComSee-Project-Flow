import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmailNotificationTemplates } from "@/components/EmailNotificationTemplates";
import { Loader2, Mail, Settings, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface EmailIntegrationConfig {
  id: number;
  name: string;
  targetEmail: string;
  projectId: number;
  isActive: boolean;
  imapEnabled: boolean;
  imapHost: string | null;
  imapUser: string | null;
}

export default function SavEmailAdmin() {
  const { data: configs = [], isLoading } = useQuery<EmailIntegrationConfig[]>({
    queryKey: ["/api/email-integrations/configs"],
  });

  const savConfig = configs.find(c => c.projectId === 2);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Mail className="h-6 w-6" />
          Emails de Réponse SAV
        </h1>
        <p className="text-muted-foreground mt-1">
          Configurez les templates d'emails envoyés automatiquement lors du traitement des demandes SAV
        </p>
      </div>

      {!savConfig ? (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Aucune configuration email n'est associée au projet SAV. 
            Veuillez d'abord configurer une intégration email dans Administration → Intégrations Email.
          </AlertDescription>
        </Alert>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Configuration Active
              </CardTitle>
              <CardDescription>
                Les emails seront envoyés depuis cette configuration
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Nom:</span>
                  <p className="font-medium">{savConfig.name}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Email cible:</span>
                  <p className="font-medium">{savConfig.targetEmail}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Serveur IMAP:</span>
                  <p className="font-medium">{savConfig.imapHost || "Non configuré"}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Utilisateur SMTP:</span>
                  <p className="font-medium">{savConfig.imapUser || "Non configuré"}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Templates de Notification</CardTitle>
              <CardDescription>
                Créez et gérez les templates d'emails envoyés automatiquement aux clients
              </CardDescription>
            </CardHeader>
            <CardContent>
              <EmailNotificationTemplates 
                configId={savConfig.id} 
                configName={savConfig.name} 
              />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
