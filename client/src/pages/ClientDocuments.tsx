import { useState, useEffect } from "react";
import { useSearch, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  ArrowLeft, 
  FolderOpen, 
  FileText, 
  Calendar, 
  User, 
  Search,
  Filter,
  CheckCircle,
  Clock,
  AlertCircle,
  XCircle
} from "lucide-react";
import type { Project, Client } from "@shared/schema";

export default function ClientDocuments() {
  const search = useSearch();
  const [, setLocation] = useLocation();
  const [searchTerm, setSearchTerm] = useState("");
  
  // Récupérer l'ID du client depuis l'URL
  const clientId = search ? new URLSearchParams(search).get("clientId") : null;
  
  // Récupérer les informations du client
  const { data: client, isLoading: clientLoading } = useQuery<Client>({
    queryKey: [`/api/clients/${clientId}`],
    queryFn: async () => {
      const response = await fetch(`/api/clients/${clientId}`);
      if (!response.ok) {
        throw new Error('Failed to fetch client');
      }
      return response.json();
    },
    enabled: !!clientId,
  });

  // Récupérer tous les projets
  const { data: allProjects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Récupérer les cycles de vie du client
  const { data: lifecycles = [], isLoading: lifecyclesLoading } = useQuery({
    queryKey: [`/api/client-lifecycles?clientId=${clientId}`],
    queryFn: async () => {
      const response = await fetch(`/api/client-lifecycles?clientId=${clientId}`);
      if (!response.ok) {
        throw new Error('Failed to fetch lifecycles');
      }
      return response.json();
    },
    enabled: !!clientId,
  });

  // Récupérer les projets assignés au client via l'API
  const { data: clientProjectIds = [], isLoading: assignmentsLoading } = useQuery<number[]>({
    queryKey: [`/api/client-projects/${clientId}`],
    queryFn: async () => {
      const response = await fetch(`/api/client-projects/${clientId}`);
      if (!response.ok) {
        // Si l'API n'existe pas encore, retourner un tableau vide
        if (response.status === 404) {
          return [];
        }
        throw new Error('Failed to fetch client projects');
      }
      const data = await response.json();
      // Extraire les IDs des projets
      return data.map((item: any) => item.projectId);
    },
    enabled: !!clientId,
  });

  // Filtrer les projets pour ne garder que ceux du client
  const clientProjects = allProjects.filter(project => 
    clientProjectIds.includes(project.id)
  );

  // Filtrer par recherche
  const filteredProjects = clientProjects.filter(project =>
    project.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    project.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredLifecycles = lifecycles.filter((lifecycle: any) =>
    lifecycle.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    lifecycle.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
      case "completed":
        return "bg-green-500";
      case "on_hold":
      case "in_progress":
        return "bg-yellow-500";
      case "cancelled":
        return "bg-red-500";
      case "draft":
        return "bg-gray-500";
      default:
        return "bg-blue-500";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "active":
      case "completed":
        return <CheckCircle className="h-4 w-4" />;
      case "on_hold":
      case "in_progress":
        return <Clock className="h-4 w-4" />;
      case "cancelled":
        return <XCircle className="h-4 w-4" />;
      case "draft":
        return <AlertCircle className="h-4 w-4" />;
      default:
        return <FileText className="h-4 w-4" />;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "active":
        return "Actif";
      case "on_hold":
        return "En attente";
      case "completed":
        return "Terminé";
      case "cancelled":
        return "Annulé";
      case "draft":
        return "Brouillon";
      case "in_progress":
        return "En cours";
      default:
        return status;
    }
  };

  const getStageIcon = (stage: string) => {
    switch (stage) {
      case "discovery":
        return <Search className="h-4 w-4" />;
      case "quote":
        return <FileText className="h-4 w-4" />;
      case "onboarding":
        return <User className="h-4 w-4" />;
      case "specification":
        return <FolderOpen className="h-4 w-4" />;
      default:
        return <FileText className="h-4 w-4" />;
    }
  };

  const getStageLabel = (stage: string) => {
    switch (stage) {
      case "discovery":
        return "Découverte";
      case "quote":
        return "Devis";
      case "onboarding":
        return "Onboarding";
      case "specification":
        return "Spécifications";
      default:
        return stage;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "urgent":
        return "bg-red-500";
      case "high":
        return "bg-orange-500";
      case "medium":
        return "bg-yellow-500";
      case "low":
        return "bg-green-500";
      default:
        return "bg-gray-500";
    }
  };

  const getPriorityLabel = (priority: string) => {
    switch (priority) {
      case "urgent":
        return "Urgent";
      case "high":
        return "Haute";
      case "medium":
        return "Moyenne";
      case "low":
        return "Basse";
      default:
        return priority;
    }
  };

  const isLoading = clientLoading || projectsLoading || lifecyclesLoading || assignmentsLoading;

  if (!clientId) {
    return (
      <div className="flex-1 overflow-y-auto p-6">
        <div className="text-center py-12">
          <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">Aucun client sélectionné</h3>
          <p className="text-muted-foreground mb-4">
            Veuillez sélectionner un client depuis la page clients
          </p>
          <Button onClick={() => setLocation("/clients")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour aux clients
          </Button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex-1 overflow-y-auto p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="space-y-6">
        {/* En-tête */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocation("/clients")}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Retour
            </Button>
            <div>
              <h1 className="text-2xl font-bold">
                Dossier de {client?.company || client?.name}
              </h1>
              <p className="text-muted-foreground">
                Documents et projets associés au client
              </p>
            </div>
          </div>
        </div>

        {/* Barre de recherche */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            type="text"
            placeholder="Rechercher dans les documents et projets..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Onglets */}
        <Tabs defaultValue="projects" className="space-y-4">
          <TabsList>
            <TabsTrigger value="projects">
              <FolderOpen className="h-4 w-4 mr-2" />
              Projets ({filteredProjects.length})
            </TabsTrigger>
            <TabsTrigger value="lifecycles">
              <FileText className="h-4 w-4 mr-2" />
              Cycles de vie ({filteredLifecycles.length})
            </TabsTrigger>
          </TabsList>

          {/* Projets */}
          <TabsContent value="projects" className="space-y-4">
            {filteredProjects.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <FolderOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Aucun projet trouvé</h3>
                  <p className="text-muted-foreground">
                    {searchTerm 
                      ? "Aucun projet ne correspond à votre recherche"
                      : "Aucun projet n'est assigné à ce client"
                    }
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredProjects.map((project) => (
                  <Card 
                    key={project.id} 
                    className="hover:shadow-md transition-shadow cursor-pointer"
                    onClick={() => setLocation(`/projects/${project.id}`)}
                  >
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="text-lg">{project.name}</CardTitle>
                          {project.description && (
                            <CardDescription className="mt-1">
                              {project.description}
                            </CardDescription>
                          )}
                        </div>
                        <Badge className={getStatusColor(project.status)}>
                          <span className="flex items-center gap-1">
                            {getStatusIcon(project.status)}
                            {getStatusLabel(project.status)}
                          </span>
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center text-sm text-muted-foreground">
                        <Calendar className="h-4 w-4 mr-1" />
                        Créé le {project.createdAt ? new Date(project.createdAt).toLocaleDateString('fr-FR') : 'Date inconnue'}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Cycles de vie */}
          <TabsContent value="lifecycles" className="space-y-4">
            {filteredLifecycles.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Aucun cycle de vie trouvé</h3>
                  <p className="text-muted-foreground">
                    {searchTerm 
                      ? "Aucun cycle de vie ne correspond à votre recherche"
                      : "Aucun cycle de vie n'est créé pour ce client"
                    }
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredLifecycles.map((lifecycle: any) => (
                  <Card 
                    key={lifecycle.id} 
                    className="hover:shadow-md transition-shadow cursor-pointer"
                    onClick={() => setLocation(`/client-lifecycle?clientId=${clientId}&lifecycleId=${lifecycle.id}`)}
                  >
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="text-lg flex items-center gap-2">
                            {getStageIcon(lifecycle.stage)}
                            {lifecycle.title}
                          </CardTitle>
                          {lifecycle.description && (
                            <CardDescription className="mt-1">
                              {lifecycle.description}
                            </CardDescription>
                          )}
                        </div>
                        <Badge className={getStatusColor(lifecycle.status)}>
                          <span className="flex items-center gap-1">
                            {getStatusIcon(lifecycle.status)}
                            {getStatusLabel(lifecycle.status)}
                          </span>
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-muted-foreground">Étape</span>
                          <Badge variant="outline">
                            {getStageLabel(lifecycle.stage)}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-muted-foreground">Priorité</span>
                          <Badge className={getPriorityColor(lifecycle.priority)}>
                            {getPriorityLabel(lifecycle.priority)}
                          </Badge>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}