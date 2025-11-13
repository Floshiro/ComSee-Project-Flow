import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import {
  Settings,
  Users,
  Briefcase,
  FolderKanban,
  CheckSquare,
  Tags,
  FileText,
  Layers,
  Package,
  Mail,
  Shield,
  Activity,
  Database,
  ArrowRight
} from "lucide-react";

interface EntityStats {
  users: number;
  clients: number;
  spaces: number;
  projects: number;
  tasks: number;
  labels: number;
  templates: number;
  products: number;
  customStatuses: number;
  activities: number;
}

export default function AdminDashboard() {
  const { user } = useAuth();

  const { data: stats, isLoading } = useQuery<EntityStats>({
    queryKey: ["/api/admin/stats"],
    enabled: user?.role === "admin",
  });

  if (user?.role !== "admin") {
    return (
      <div className="container mx-auto p-6">
        <Card className="border-destructive" data-testid="card-access-denied">
          <CardHeader>
            <CardTitle className="text-destructive flex items-center gap-2" data-testid="text-access-denied-title">
              <Shield className="w-5 h-5" />
              Accès refusé
            </CardTitle>
            <CardDescription data-testid="text-access-denied-description">
              Vous n'avez pas les permissions nécessaires pour accéder à cette page.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const entities = [
    {
      name: "Utilisateurs",
      description: "Gérer les comptes utilisateurs et permissions",
      icon: Users,
      count: stats?.users || 0,
      color: "text-blue-600",
      bgColor: "bg-blue-50 dark:bg-blue-950",
      path: "/admin/users"
    },
    {
      name: "Clients",
      description: "Gérer les entreprises et contacts",
      icon: Briefcase,
      count: stats?.clients || 0,
      color: "text-green-600",
      bgColor: "bg-green-50 dark:bg-green-950",
      path: "/admin/clients"
    },
    {
      name: "Espaces",
      description: "Gérer les espaces de travail",
      icon: Layers,
      count: stats?.spaces || 0,
      color: "text-purple-600",
      bgColor: "bg-purple-50 dark:bg-purple-950",
      path: "/admin/spaces"
    },
    {
      name: "Projets",
      description: "Gérer tous les projets",
      icon: FolderKanban,
      count: stats?.projects || 0,
      color: "text-orange-600",
      bgColor: "bg-orange-50 dark:bg-orange-950",
      path: "/admin/projects"
    },
    {
      name: "Tâches",
      description: "Voir et gérer toutes les tâches",
      icon: CheckSquare,
      count: stats?.tasks || 0,
      color: "text-cyan-600",
      bgColor: "bg-cyan-50 dark:bg-cyan-950",
      path: "/admin/tasks"
    },
    {
      name: "Étiquettes",
      description: "Gérer les étiquettes de tâches",
      icon: Tags,
      count: stats?.labels || 0,
      color: "text-pink-600",
      bgColor: "bg-pink-50 dark:bg-pink-950",
      path: "/admin/labels"
    },
    {
      name: "Templates",
      description: "Gérer les modèles de projets",
      icon: FileText,
      count: stats?.templates || 0,
      color: "text-indigo-600",
      bgColor: "bg-indigo-50 dark:bg-indigo-950",
      path: "/admin/templates"
    },
    {
      name: "Produits",
      description: "Gérer le catalogue de produits",
      icon: Package,
      count: stats?.products || 0,
      color: "text-amber-600",
      bgColor: "bg-amber-50 dark:bg-amber-950",
      path: "/admin/products"
    },
    {
      name: "Statuts personnalisés",
      description: "Gérer les statuts personnalisés",
      icon: Settings,
      count: stats?.customStatuses || 0,
      color: "text-teal-600",
      bgColor: "bg-teal-50 dark:bg-teal-950",
      path: "/admin/custom-statuses"
    },
    {
      name: "Activités",
      description: "Consulter l'historique des activités",
      icon: Activity,
      count: stats?.activities || 0,
      color: "text-red-600",
      bgColor: "bg-red-50 dark:bg-red-950",
      path: "/admin/activities"
    },
    {
      name: "Schema Builder",
      description: "Créer des entités personnalisées",
      icon: Database,
      count: 0,
      color: "text-violet-600",
      bgColor: "bg-violet-50 dark:bg-violet-950",
      path: "/admin/schema-builder"
    }
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Shield className="w-8 h-8 text-primary" />
            Administration
          </h1>
          <p className="text-muted-foreground mt-1">
            Gérez toutes les entités de votre plateforme
          </p>
        </div>
        <Link href="/admin/schema-builder" data-testid="link-create-entity">
          <Button variant="outline" className="gap-2" data-testid="button-create-entity">
            <Database className="w-4 h-4" />
            Créer une nouvelle entité
          </Button>
        </Link>
      </div>

      {/* Stats Overview */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[...Array(10)].map((_, i) => (
            <Card key={i} className="animate-pulse" data-testid={`skeleton-entity-${i}`}>
              <CardHeader className="pb-3">
                <div className="h-4 bg-muted rounded w-3/4" data-testid={`skeleton-title-${i}`}></div>
                <div className="h-3 bg-muted rounded w-1/2 mt-2" data-testid={`skeleton-description-${i}`}></div>
              </CardHeader>
              <CardContent>
                <div className="h-8 bg-muted rounded w-1/3" data-testid={`skeleton-count-${i}`}></div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {entities.map((entity) => {
            const Icon = entity.icon;
            const testIdKey = entity.name.toLowerCase().replace(/\s+/g, '-');
            return (
              <Link key={entity.name} href={entity.path} data-testid={`link-entity-${testIdKey}`}>
                <Card className="hover:shadow-lg transition-all cursor-pointer group h-full" data-testid={`card-entity-${testIdKey}`}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className={`p-3 rounded-lg ${entity.bgColor}`}>
                        <Icon className={`w-6 h-6 ${entity.color}`} />
                      </div>
                      <ArrowRight className="w-5 h-5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                    <CardTitle className="text-lg mt-3" data-testid={`text-entity-name-${testIdKey}`}>{entity.name}</CardTitle>
                    <CardDescription className="text-sm" data-testid={`text-entity-description-${testIdKey}`}>
                      {entity.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-bold" data-testid={`text-entity-count-${testIdKey}`}>{entity.count}</span>
                      <span className="text-sm text-muted-foreground">éléments</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Actions rapides</CardTitle>
          <CardDescription>
            Accédez rapidement aux fonctionnalités d'administration courantes
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link href="/admin/export" data-testid="link-action-export-data">
            <Button variant="outline" className="w-full justify-start gap-2" data-testid="button-export-data">
              <Mail className="w-4 h-4" />
              Exporter toutes les données
            </Button>
          </Link>
          <Link href="/admin/bulk-actions" data-testid="link-action-bulk-actions">
            <Button variant="outline" className="w-full justify-start gap-2" data-testid="button-bulk-actions">
              <Settings className="w-4 h-4" />
              Actions groupées
            </Button>
          </Link>
          <Link href="/admin/schema-builder" data-testid="link-action-schema-builder">
            <Button variant="outline" className="w-full justify-start gap-2" data-testid="button-schema-builder">
              <Database className="w-4 h-4" />
              Créateur de schéma
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
