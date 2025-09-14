import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Mail, 
  CheckCircle, 
  AlertCircle, 
  Copy, 
  Send,
  Webhook,
  Server,
  Code,
  TestTube,
  Info
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function EmailToTaskIntegration() {
  const { toast } = useToast();
  const [isTestingEmail, setIsTestingEmail] = useState(false);
  const [testEmailData, setTestEmailData] = useState({
    from: "client@example.com",
    to: "prod@com-see.com",
    subject: "Problème avec mon site web",
    text: "Bonjour,\n\nJ'ai un problème avec mon site web. Il ne se charge plus correctement depuis ce matin.\n\nMerci de votre aide.\n\nCordialement,\nClient Test"
  });

  const webhookUrl = `${window.location.origin}/api/email/webhook`;

  const testEmailIntegration = async () => {
    setIsTestingEmail(true);
    try {
      const response = await fetch('/api/email/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      
      const data = await response.json();
      
      if (data.success) {
        toast({
          title: "Test réussi !",
          description: `Tâche créée avec l'ID: ${data.taskId}`,
        });
      } else {
        toast({
          title: "Échec du test",
          description: data.message,
          variant: "destructive"
        });
      }
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de tester l'intégration email",
        variant: "destructive"
      });
    } finally {
      setIsTestingEmail(false);
    }
  };

  const testCustomEmail = async () => {
    setIsTestingEmail(true);
    try {
      const response = await fetch('/api/email/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(testEmailData)
      });
      
      const data = await response.json();
      
      if (data.success) {
        toast({
          title: "Email traité avec succès !",
          description: `Tâche créée avec l'ID: ${data.taskId}`,
        });
      } else {
        toast({
          title: "Échec du traitement",
          description: data.message,
          variant: "destructive"
        });
      }
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de traiter l'email",
        variant: "destructive"
      });
    } finally {
      setIsTestingEmail(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copié !",
      description: "L'URL a été copiée dans le presse-papier",
    });
  };

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Intégration Email vers Tâches SAV</h1>
          <p className="text-muted-foreground mt-2">
            Transformez automatiquement les emails reçus sur prod@com-see.com en tâches dans le projet SAV
          </p>
        </div>

        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Comment ça marche ?</AlertTitle>
          <AlertDescription>
            Les emails envoyés à <strong>prod@com-see.com</strong> peuvent être automatiquement 
            convertis en tâches dans le projet <strong>SAV</strong> via un scénario Make.com.
          </AlertDescription>
        </Alert>

        <Tabs defaultValue="config" className="space-y-4">
          <TabsList>
            <TabsTrigger value="config">
              <Server className="h-4 w-4 mr-2" />
              Configuration
            </TabsTrigger>
            <TabsTrigger value="test">
              <TestTube className="h-4 w-4 mr-2" />
              Test
            </TabsTrigger>
            <TabsTrigger value="make">
              <Webhook className="h-4 w-4 mr-2" />
              Make.com
            </TabsTrigger>
          </TabsList>

          <TabsContent value="config" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Endpoint Webhook</CardTitle>
                <CardDescription>
                  URL à utiliser dans votre scénario Make.com pour envoyer les emails
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center space-x-2">
                  <Input value={webhookUrl} readOnly className="font-mono text-sm" />
                  <Button 
                    variant="outline" 
                    size="icon"
                    onClick={() => copyToClipboard(webhookUrl)}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <div className="space-y-2">
                  <Label>Méthode HTTP</Label>
                  <Badge variant="secondary">POST</Badge>
                </div>
                <div className="space-y-2">
                  <Label>Headers requis</Label>
                  <code className="block p-2 bg-muted rounded text-sm">
                    Content-Type: application/json
                  </code>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Format des données</CardTitle>
                <CardDescription>
                  Structure JSON attendue par le webhook
                </CardDescription>
              </CardHeader>
              <CardContent>
                <pre className="p-4 bg-muted rounded overflow-x-auto">
                  <code>{`{
  "from": "expediteur@example.com",
  "to": "prod@com-see.com",
  "subject": "Sujet de l'email",
  "text": "Contenu texte de l'email",
  "html": "<p>Contenu HTML optionnel</p>",
  "messageId": "unique-id@mail.com"
}`}</code>
                </pre>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="test" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Test rapide</CardTitle>
                <CardDescription>
                  Testez l'intégration avec un email prédéfini
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button 
                  onClick={testEmailIntegration}
                  disabled={isTestingEmail}
                >
                  <Send className="h-4 w-4 mr-2" />
                  {isTestingEmail ? "Test en cours..." : "Envoyer un email test"}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Test personnalisé</CardTitle>
                <CardDescription>
                  Créez votre propre email de test
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Expéditeur</Label>
                  <Input 
                    value={testEmailData.from}
                    onChange={(e) => setTestEmailData({...testEmailData, from: e.target.value})}
                    placeholder="client@example.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Destinataire</Label>
                  <Input 
                    value={testEmailData.to}
                    onChange={(e) => setTestEmailData({...testEmailData, to: e.target.value})}
                    disabled
                  />
                </div>
                <div className="space-y-2">
                  <Label>Sujet</Label>
                  <Input 
                    value={testEmailData.subject}
                    onChange={(e) => setTestEmailData({...testEmailData, subject: e.target.value})}
                    placeholder="Problème avec le site"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Message</Label>
                  <Textarea 
                    value={testEmailData.text}
                    onChange={(e) => setTestEmailData({...testEmailData, text: e.target.value})}
                    rows={5}
                    placeholder="Contenu de l'email..."
                  />
                </div>
                <Button 
                  onClick={testCustomEmail}
                  disabled={isTestingEmail}
                  className="w-full"
                >
                  <Mail className="h-4 w-4 mr-2" />
                  {isTestingEmail ? "Envoi en cours..." : "Envoyer cet email test"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="make" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Configuration Make.com</CardTitle>
                <CardDescription>
                  Étapes pour configurer votre scénario Make.com
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-4">
                  <div className="flex gap-4">
                    <div className="flex-shrink-0">
                      <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-medium">
                        1
                      </div>
                    </div>
                    <div className="flex-1">
                      <h4 className="font-medium">Créer un nouveau scénario</h4>
                      <p className="text-sm text-muted-foreground">
                        Dans Make.com, créez un nouveau scénario nommé "Email vers SAV"
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex-shrink-0">
                      <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-medium">
                        2
                      </div>
                    </div>
                    <div className="flex-1">
                      <h4 className="font-medium">Configurer le module Email</h4>
                      <p className="text-sm text-muted-foreground">
                        Ajoutez un module "Gmail {'>'} Watch Emails" ou "Email {'>'} Watch Emails"
                      </p>
                      <ul className="text-sm text-muted-foreground mt-2 space-y-1">
                        <li>• Connectez votre compte email</li>
                        <li>• Filtrez les emails pour prod@com-see.com</li>
                        <li>• Marquez comme lu après traitement</li>
                      </ul>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex-shrink-0">
                      <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-medium">
                        3
                      </div>
                    </div>
                    <div className="flex-1">
                      <h4 className="font-medium">Ajouter le module HTTP</h4>
                      <p className="text-sm text-muted-foreground">
                        Ajoutez "HTTP {'>'} Make a request" avec :
                      </p>
                      <ul className="text-sm text-muted-foreground mt-2 space-y-1">
                        <li>• URL : {webhookUrl}</li>
                        <li>• Method : POST</li>
                        <li>• Body type : JSON</li>
                      </ul>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex-shrink-0">
                      <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-medium">
                        4
                      </div>
                    </div>
                    <div className="flex-1">
                      <h4 className="font-medium">Mapper les données</h4>
                      <p className="text-sm text-muted-foreground">
                        Configurez le mapping JSON :
                      </p>
                      <pre className="mt-2 p-2 bg-muted rounded text-xs overflow-x-auto">
{`{
  "from": "{{1.from}}",
  "to": "{{1.to}}",
  "subject": "{{1.subject}}",
  "text": "{{1.text}}",
  "attachments": [
    {
      "filename": "{{item.fileName}}",
      "content": "{{item.data}}",
      "contentType": "{{item.contentType}}",
      "size": {{item.size}}
    }
  ]
}`}</pre>
                      <p className="text-xs text-muted-foreground mt-2">
                        ⚠️ Note: Pour gérer les pièces jointes, utilisez un module Iterator sur les attachments de l'email
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex-shrink-0">
                      <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-medium">
                        5
                      </div>
                    </div>
                    <div className="flex-1">
                      <h4 className="font-medium">Pièces jointes (optionnel)</h4>
                      <p className="text-sm text-muted-foreground">
                        Si votre module email récupère les pièces jointes :
                      </p>
                      <ul className="text-sm text-muted-foreground mt-2 space-y-1">
                        <li>• Ajoutez un module "Iterator" après le module email</li>
                        <li>• Configurez-le pour itérer sur les attachments</li>
                        <li>• Dans le module HTTP, mappez les pièces jointes comme montré ci-dessus</li>
                        <li>• Les fichiers seront automatiquement attachés à la tâche</li>
                      </ul>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex-shrink-0">
                      <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-medium">
                        6
                      </div>
                    </div>
                    <div className="flex-1">
                      <h4 className="font-medium">Activer et planifier</h4>
                      <p className="text-sm text-muted-foreground">
                        Activez le scénario et configurez l'exécution toutes les 5-15 minutes
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Alert>
              <CheckCircle className="h-4 w-4" />
              <AlertTitle>Prêt à fonctionner !</AlertTitle>
              <AlertDescription>
                Une fois configuré, tous les emails envoyés à <strong>prod@com-see.com</strong> seront 
                automatiquement transformés en tâches dans le projet SAV.
              </AlertDescription>
            </Alert>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}