import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FolderOpen, CheckSquare, Users, Calendar, BarChart, Shield, LogIn, Loader2 } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface LoginResponse {
  success: boolean;
  user: {
    id: string;
    username: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
  };
}

export default function Landing() {
  const { toast } = useToast();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const loginMutation = useMutation({
    mutationFn: async (credentials: { username: string; password: string }) => {
      const response = await apiRequest("POST", "/api/auth/login", credentials);
      return await response.json() as LoginResponse;
    },
    onSuccess: (data) => {
      toast({
        title: "Connexion réussie",
        description: `Bienvenue ${data.user.firstName || data.user.username}!`,
      });
      // Refresh the page to trigger auth check
      window.location.reload();
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur de connexion",
        description: error.message || "Identifiants invalides",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      toast({
        title: "Erreur",
        description: "Veuillez remplir tous les champs",
        variant: "destructive",
      });
      return;
    }
    loginMutation.mutate({ username: username.trim(), password: password.trim() });
  };

  const features = [
    {
      icon: FolderOpen,
      title: "Gestion de Projets",
      description: "Organisez vos projets avec une structure hiérarchique et des flux de travail personnalisés"
    },
    {
      icon: CheckSquare,
      title: "Gestion des Tâches",
      description: "Créez, assignez et suivez les tâches avec plusieurs niveaux de priorité et statuts"
    },
    {
      icon: Users,
      title: "Collaboration d'Équipe",
      description: "Travaillez ensemble avec des mises à jour en temps réel, commentaires et partage de fichiers"
    },
    {
      icon: Calendar,
      title: "Vues Multiples",
      description: "Basculez entre les vues liste, tableau Kanban et calendrier"
    },
    {
      icon: BarChart,
      title: "Suivi d'Activité",
      description: "Surveillez l'avancement des projets avec des journaux d'activité détaillés et des insights"
    },
    {
      icon: Shield,
      title: "Accès par Rôles",
      description: "Contrôle d'accès sécurisé avec des rôles admin, collaborateur et client"
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-accent">
      {/* Header */}
      <header className="border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-center">
            <div className="flex items-center space-x-3">
              <FolderOpen className="h-8 w-8 text-primary" />
              <h1 className="text-2xl font-bold text-foreground">ProjectFlow</h1>
            </div>
          </div>
        </div>
      </header>

      {/* Login Section */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          <div className="max-w-md mx-auto">
            <Card className="border-border shadow-lg">
              <CardHeader className="text-center">
                <CardTitle className="text-2xl">Connexion</CardTitle>
                <CardDescription>
                  Connectez-vous pour accéder à votre espace de travail
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="username">Nom d'utilisateur</Label>
                    <Input
                      id="username"
                      type="text"
                      placeholder="Entrez votre nom d'utilisateur"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      disabled={loginMutation.isPending}
                      data-testid="input-username"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Mot de passe</Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder="Entrez votre mot de passe"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={loginMutation.isPending}
                      data-testid="input-password"
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={loginMutation.isPending}
                    data-testid="button-login"
                  >
                    {loginMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Connexion en cours...
                      </>
                    ) : (
                      <>
                        <LogIn className="h-4 w-4 mr-2" />
                        Se connecter
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-12 bg-card/50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h3 className="text-2xl font-bold text-foreground mb-4">
              Plateforme de Gestion de Projets
            </h3>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Gérez vos projets, tâches et équipes efficacement avec ProjectFlow.
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature) => (
              <Card key={feature.title} className="border-border hover:shadow-lg transition-shadow">
                <CardHeader className="pb-2">
                  <feature.icon className="h-8 w-8 text-primary mb-2" />
                  <CardTitle className="text-lg text-foreground">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm">{feature.description}</CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card/80 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-center">
            <div className="flex items-center space-x-3">
              <FolderOpen className="h-5 w-5 text-primary" />
              <span className="text-sm text-muted-foreground">© 2024 ProjectFlow. All rights reserved.</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
