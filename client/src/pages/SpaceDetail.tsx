import { useState } from "react";
import { useRoute } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProjectModal } from "@/components/ProjectModal";
import { Link } from "wouter";
import { Plus, FolderOpen, Calendar, Users, BarChart3, Edit, MoreVertical } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Space, Project } from "@shared/schema";

export default function SpaceDetail() {
  const [, params] = useRoute("/spaces/:spaceId");
  const spaceId = params?.spaceId ? parseInt(params.spaceId) : null;
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [activeFilter, setActiveFilter] = useState<"all" | "active" | "completed" | "archived">("all");

  // Récupérer les détails de l'espace
  const { data: space, isLoading: spaceLoading } = useQuery<Space>({
    queryKey: ["/api/spaces", spaceId],
    enabled: !!spaceId,
  });

  const { data: allSpaces = [] } = useQuery<Space[]>({
    queryKey: ["/api/spaces"],
  });

  // Récupérer les projets de l'espace
  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
    select: (data) => data.filter(project => project.spaceId === spaceId),
    enabled: !!spaceId,
  });

  const filteredProjects = activeFilter === "all"
    ? projects
    : projects.filter(p => p.status === activeFilter);

  const filterTabs = [
    { key: "all" as const, label: "Tous", count: projects.length },
    { key: "active" as const, label: "Actifs", count: projects.filter(p => p.status === "active").length },
    { key: "completed" as const, label: "Terminés", count: projects.filter(p => p.status === "completed").length },
    { key: "archived" as const, label: "Archivés", count: projects.filter(p => p.status === "archived").length },
  ];

  const getEmptyMessage = () => {
    switch (activeFilter) {
      case "active": return "Aucun projet actif dans cet espace.";
      case "completed": return "Aucun projet terminé dans cet espace.";
      case "archived": return "Aucun projet archivé dans cet espace.";
      default: return "Cet espace ne contient aucun projet. Créez votre premier projet pour commencer.";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-blue-500";
      case "completed":
        return "bg-green-500";
      case "archived":
        return "bg-gray-500";
      default:
        return "bg-purple-500";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "active":
        return "Actif";
      case "completed":
        return "Terminé";
      case "archived":
        return "Archivé";
      default:
        return status;
    }
  };

  if (spaceLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg text-muted-foreground">Chargement de l'espace...</div>
      </div>
    );
  }

  if (!space) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg text-muted-foreground">Espace non trouvé</div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* En-tête de l'espace */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div
            className="w-12 h-12 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: space.color }}
          >
            <FolderOpen className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{space.name}</h1>
            {space.description && (
              <p className="text-muted-foreground mt-1">{space.description}</p>
            )}
          </div>
        </div>
        <Button onClick={() => setIsProjectModalOpen(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Nouveau projet
        </Button>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Projets</CardTitle>
            <FolderOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{projects.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Projets Actifs</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {projects.filter(p => p.status === "active").length}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Projets Terminés</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {projects.filter(p => p.status === "completed").length}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Projets Archivés</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {projects.filter(p => p.status === "archived").length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Liste des projets */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Projets</h2>
        </div>

        {/* Onglets de filtre */}
        <div className="flex gap-1 mb-4 border-b">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveFilter(tab.key)}
              className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
                activeFilter === tab.key
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:border-muted-foreground"
              }`}
            >
              {tab.label}
              <span className={`ml-2 text-xs px-1.5 py-0.5 rounded-full ${
                activeFilter === tab.key
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {projectsLoading ? (
          <div className="text-center py-8">
            <div className="text-muted-foreground">Chargement des projets...</div>
          </div>
        ) : filteredProjects.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FolderOpen className="w-12 h-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">Aucun projet</h3>
              <p className="text-muted-foreground text-center mb-4">
                {getEmptyMessage()}
              </p>
              {activeFilter === "all" && (
                <Button onClick={() => setIsProjectModalOpen(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Créer un projet
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProjects.map((project) => (
              <Card key={project.id} className="hover:shadow-md transition-shadow relative group">
                <Link href={`/projects/${project.id}`} className="block cursor-pointer">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: project.color }}
                        />
                        <CardTitle className="text-lg">{project.name}</CardTitle>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className={`${getStatusColor(project.status)} text-white`}>
                          {getStatusLabel(project.status)}
                        </Badge>
                        {/* Dropdown menu for project actions */}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={(e) => e.preventDefault()}
                              data-testid={`project-menu-${project.id}`}
                            >
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setEditingProject(project);
                                setIsProjectModalOpen(true);
                              }}
                              data-testid={`edit-project-${project.id}`}
                            >
                              <Edit className="w-4 h-4 mr-2" />
                              Modifier le projet
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                    {project.description && (
                      <CardDescription>{project.description}</CardDescription>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <span>Créé le {project.createdAt ? new Date(project.createdAt).toLocaleDateString() : 'Date inconnue'}</span>
                      <span>Cliquez pour voir les tâches</span>
                    </div>
                  </CardContent>
                </Link>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Modal de création/édition de projet */}
      <ProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => {
          setIsProjectModalOpen(false);
          setEditingProject(null);
        }}
        project={editingProject || undefined}
        spaceId={spaceId || undefined}
        onProjectCreated={() => {
          setIsProjectModalOpen(false);
          setEditingProject(null);
        }}
      />
    </div>
  );
}