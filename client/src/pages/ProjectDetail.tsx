import { useState } from "react";
import { useRoute } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TaskModal } from "@/components/TaskModal";
import { Link } from "wouter";
import { Plus, CheckSquare, Calendar, BarChart3, Users, ArrowLeft } from "lucide-react";
import type { Project, TaskWithDetails } from "@shared/schema";

export default function ProjectDetail() {
  const [, params] = useRoute("/projects/:projectId");
  const projectId = params?.projectId ? parseInt(params.projectId) : null;
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskWithDetails | null>(null);

  // Récupérer les détails du projet
  const { data: project, isLoading: projectLoading } = useQuery<Project>({
    queryKey: ["/api/projects", projectId],
    enabled: !!projectId,
  });

  const { data: allProjects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Récupérer les tâches du projet
  const { data: tasks = [], isLoading: tasksLoading } = useQuery<TaskWithDetails[]>({
    queryKey: ["/api/projects", projectId, "tasks"],
    queryFn: () => fetch(`/api/projects/${projectId}/tasks`).then((res) => res.json()),
    enabled: !!projectId,
  });

  // Récupérer les membres d'équipe
  const { data: teamMembers = [] } = useQuery({
    queryKey: ["/api/team/users"],
    queryFn: async () => {
      const response = await fetch('/api/team/users');
      if (!response.ok) {
        throw new Error('Failed to fetch team members');
      }
      return response.json();
    },
  });

  // Récupérer les clients
  const { data: clients = [] } = useQuery({
    queryKey: ["/api/clients"],
    queryFn: async () => {
      const response = await fetch('/api/clients');
      if (!response.ok) {
        throw new Error('Failed to fetch clients');
      }
      return response.json();
    },
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case "todo":
        return "bg-gray-500";
      case "in_progress":
        return "bg-blue-500";
      case "done":
        return "bg-green-500";
      default:
        return "bg-gray-500";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "todo":
        return "À faire";
      case "in_progress":
        return "En cours";
      case "done":
        return "Terminé";
      default:
        return status;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "bg-red-500";
      case "medium":
        return "bg-orange-500";
      case "low":
        return "bg-green-500";
      default:
        return "bg-gray-500";
    }
  };

  const getPriorityLabel = (priority: string) => {
    switch (priority) {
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

  const handleTaskEdit = (task: TaskWithDetails) => {
    console.log("ProjectDetail - handleTaskEdit called, task:", task);
    setEditingTask(task);
    setIsTaskModalOpen(true);
  };

  if (projectLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg text-muted-foreground">Chargement du projet...</div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg text-muted-foreground">Projet non trouvé</div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* En-tête du projet */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Retour
            </Button>
          </Link>
          <div
            className="w-12 h-12 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: project.color }}
          >
            <CheckSquare className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{project.name}</h1>
            {project.description && (
              <p className="text-muted-foreground mt-1">{project.description}</p>
            )}
          </div>
        </div>
        <Button onClick={() => setIsTaskModalOpen(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Nouvelle tâche
        </Button>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Tâches</CardTitle>
            <CheckSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{Array.isArray(tasks) ? tasks.length : 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">À faire</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {Array.isArray(tasks) ? tasks.filter(t => t.status === "todo").length : 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">En cours</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {Array.isArray(tasks) ? tasks.filter(t => t.status === "in_progress").length : 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Terminées</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {Array.isArray(tasks) ? tasks.filter(t => t.status === "done").length : 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Liste des tâches */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Tâches</h2>
        {tasksLoading ? (
          <div className="text-center py-8">
            <div className="text-muted-foreground">Chargement des tâches...</div>
          </div>
        ) : !Array.isArray(tasks) || tasks.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <CheckSquare className="w-12 h-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">Aucune tâche</h3>
              <p className="text-muted-foreground text-center mb-4">
                Ce projet ne contient aucune tâche. Créez votre première tâche pour commencer.
              </p>
              <Button onClick={() => setIsTaskModalOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Créer une tâche
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {Array.isArray(tasks) && tasks.map((task) => (
              <Card key={task.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => handleTaskEdit(task)}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-3 h-3 rounded-full ${getStatusColor(task.status)}`} />
                      <CardTitle className="text-lg">{task.title}</CardTitle>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className={`${getPriorityColor(task.priority)} text-white`}>
                        {getPriorityLabel(task.priority)}
                      </Badge>
                      <Badge variant="outline">
                        {getStatusLabel(task.status)}
                      </Badge>
                    </div>
                  </div>
                  {task.description && (
                    <CardDescription>{task.description}</CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <span>Créé le {new Date(task.createdAt).toLocaleDateString()}</span>
                    {task.dueDate && (
                      <span>Échéance : {new Date(task.dueDate).toLocaleDateString()}</span>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Modal de création de tâche */}
      <TaskModal
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false);
          setEditingTask(null);
        }}
        projectId={projectId}
        spaceId={project?.spaceId}
        projects={allProjects}
        users={teamMembers}
        task={editingTask}
        clients={clients}
        onTaskCreated={() => {
          setIsTaskModalOpen(false);
        }}
      />
    </div>
  );
}