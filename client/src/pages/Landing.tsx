import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FolderOpen, CheckSquare, Users, Calendar, BarChart, Shield, LogIn } from "lucide-react";
import { SiGoogle } from "react-icons/si";

export default function Landing() {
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

  const handleLogin = () => {
    window.location.href = "/api/login";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-accent">
      {/* Header */}
      <header className="border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <FolderOpen className="h-8 w-8 text-primary" />
              <h1 className="text-2xl font-bold text-foreground">ProjectFlow</h1>
            </div>
            <Button onClick={handleLogin} data-testid="button-login">
              <LogIn className="h-4 w-4 mr-2" />
              Se connecter
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-5xl font-bold text-foreground mb-6">
            Optimisez Votre Gestion de Projets
          </h2>
          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            Une plateforme de gestion de projets complète qui aide les équipes à collaborer efficacement, 
            suivre les progrès et livrer les projets dans les temps.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button 
              size="lg" 
              onClick={handleLogin}
              className="text-lg px-8 py-4"
              data-testid="button-start-projects"
            >
              <SiGoogle className="h-5 w-5 mr-2" />
              Se connecter avec Google
            </Button>
            <Button 
              variant="outline" 
              size="lg" 
              className="text-lg px-8 py-4"
              onClick={handleLogin}
              data-testid="button-learn-more"
            >
              <LogIn className="h-5 w-5 mr-2" />
              Connexion classique
            </Button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-card/50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h3 className="text-3xl font-bold text-foreground mb-4">
              Tout ce dont Vous Avez Besoin pour Gérer vos Projets
            </h3>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              De la gestion des tâches à la collaboration d'équipe, ProjectFlow fournit tous les outils 
              dont vous avez besoin pour maintenir vos projets sur la bonne voie.
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature) => (
              <Card key={feature.title} className="border-border hover:shadow-lg transition-shadow">
                <CardHeader>
                  <feature.icon className="h-10 w-10 text-primary mb-4" />
                  <CardTitle className="text-foreground">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{feature.description}</CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20">
        <div className="container mx-auto px-4 text-center">
          <h3 className="text-3xl font-bold text-foreground mb-4">
            Prêt à Transformer Votre Gestion de Projets ?
          </h3>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            Rejoignez des milliers d'équipes qui font confiance à ProjectFlow pour livrer leurs projets avec succès.
          </p>
          <Button 
            size="lg" 
            onClick={handleLogin}
            className="text-lg px-8 py-4"
            data-testid="button-start-now"
          >
            <SiGoogle className="h-5 w-5 mr-2" />
            Commencer Maintenant
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card/80 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <FolderOpen className="h-6 w-6 text-primary" />
              <span className="text-sm text-muted-foreground">© 2024 ProjectFlow. All rights reserved.</span>
            </div>
            <div className="flex space-x-6">
              <a href="#" className="text-sm text-muted-foreground hover:text-foreground">Confidentialité</a>
              <a href="#" className="text-sm text-muted-foreground hover:text-foreground">Conditions</a>
              <a href="#" className="text-sm text-muted-foreground hover:text-foreground">Support</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
