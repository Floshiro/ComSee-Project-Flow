import { useState } from "react";
import { useLocation, Link } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Header } from "@/components/Header";
import { ViewControls } from "@/components/ViewControls";
import { TaskList } from "@/components/TaskList";
import { TaskTableView } from "@/components/TaskTableView";
import { TaskModal } from "@/components/TaskModal";
import { ActivitySidebar } from "@/components/ActivitySidebar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FolderOpen, Plus, Calendar, BarChart3, CheckSquare } from "lucide-react";
import { demoProjects, demoUsers } from "@/data/demoData";
import type { Project, TaskWithDetails, User } from "@shared/schema";

export default function Dashboard() {
  const [location] = useLocation();
  const { user, isAuthenticated, isLoading } = useAuth();
  const queryClient = useQueryClient();
  const [currentView, setCurrentView] = useState<"list" | "kanban" | "calendar" | "table">("list");
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isActivitySidebarOpen, setIsActivitySidebarOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskWithDetails | null>(null);

  // Get project ID from URL
  const projectId = location.startsWith("/projects/") 
    ? parseInt(location.split("/projects/")[1]) 
    : null;
  
  console.log("Dashboard - Current location:", location);
  console.log("Dashboard - Project ID:", projectId);

  // Récupérer les projets depuis l'API
  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
    enabled: !!user,
  });

  // Récupérer les tâches pour un projet spécifique
  const { data: apiTasks = [], isLoading: tasksLoading } = useQuery<TaskWithDetails[]>({
    queryKey: ["/api/tasks", projectId],
    queryFn: async () => {
      const url = projectId ? `/api/tasks?projectId=${projectId}` : '/api/tasks';
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error('Failed to fetch tasks');
      }
      return response.json();
    },
    enabled: !!user,
  });

  // Demo tasks data with subtasks (fallback for demo mode)
  const [demoTasks, setDemoTasks] = useState<TaskWithDetails[]>([
    {
      id: 1,
      title: "Concevoir l'interface utilisateur",
      description: "Créer les maquettes et le design de l'application",
      status: "in_progress",
      priority: "high",
      projectId: 1,
      assigneeId: null,
      clientId: null,
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      completed: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      comments: [],
      files: [],
      labels: [],
      subtasks: [
        {
          id: 101,
          title: "Créer les wireframes",
          description: "Définir la structure de base des pages",
          status: "done",
          priority: "medium",
          projectId: 1,
          assigneeId: null,
          clientId: null,
          parentTaskId: 1,
          dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
          completed: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          comments: [],
          files: [],
          labels: [],
          subtasks: [],
        },
        {
          id: 102,
          title: "Choisir la palette de couleurs",
          description: "Définir les couleurs principales et secondaires",
          status: "in_progress",
          priority: "low",
          projectId: 1,
          assigneeId: null,
          clientId: null,
          parentTaskId: 1,
          dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
          completed: false,
          createdAt: new Date(),
          updatedAt: new Date(),
          comments: [],
          files: [],
          labels: [],
          subtasks: [],
        }
      ],
    },
    {
      id: 2,
      title: "Développer l'API backend",
      description: "Implémenter les endpoints REST pour l'application",
      status: "todo",
      priority: "medium",
      projectId: 1,
      assigneeId: null,
      clientId: null,
      dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      completed: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      comments: [],
      files: [],
      labels: [],
      subtasks: [],
    }
  ]);


  const currentProject = projectId ? projects.find(p => p.id === projectId) : null;
  
  console.log("Dashboard - Current project:", currentProject);
  console.log("Dashboard - Available projects:", projects);

  // Utilisation des données réelles API au lieu des données de démonstration
  const tasks = projectId ? apiTasks.filter(task => task.projectId === projectId) : apiTasks;
  
  console.log("Dashboard - API Tasks:", apiTasks);
  console.log("Dashboard - Filtered tasks:", tasks);
  console.log("Dashboard - ProjectId:", projectId);
  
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
    enabled: !!user,
  });

  // Récupérer les clients depuis l'API
  const { data: clients = [] } = useQuery({
    queryKey: ["/api/clients"],
    queryFn: async () => {
      const response = await fetch('/api/clients');
      if (!response.ok) {
        throw new Error('Failed to fetch clients');
      }
      return response.json();
    },
    enabled: !!user,
  });

  const handleTaskUpdate = async (taskId: number, updates: Partial<TaskWithDetails>) => {
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      });
      
      if (!response.ok) {
        throw new Error('Failed to update task');
      }
      
      // Invalider le cache pour recharger les données
      await queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    } catch (error) {
      console.error('Error updating task:', error);
    }
  };

  const handleCreateSubtask = (parentTaskId: number) => {
    // Créer une sous-tâche avec le parent défini
    const newSubtask: TaskWithDetails = {
      id: Date.now(),
      title: "Nouvelle sous-tâche",
      description: "",
      status: "todo",
      priority: "medium",
      assigneeId: null,
      projectId: currentProject?.id || 1,
      listId: 1, // ID de liste par défaut
      parentTaskId: parentTaskId,
      clientId: null,
      dueDate: null,
      completed: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      comments: [],
      files: [],
      labels: [],
      subtasks: [],
    };

    // Ajouter la sous-tâche à la tâche parent
    setTasks(prevTasks => 
      prevTasks.map(task => {
        if (task.id === parentTaskId) {
          return {
            ...task,
            subtasks: [...(task.subtasks || []), newSubtask]
          };
        }
        return task;
      })
    );
  };

  const handleTaskEdit = (task: TaskWithDetails) => {
    console.log("Dashboard - handleTaskEdit called, task:", task);
    setEditingTask(task);
    setIsTaskModalOpen(true);
  };

  const handleTaskDelete = async (taskId: number) => {
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'DELETE',
      });
      
      if (!response.ok) {
        throw new Error('Failed to delete task');
      }
      
      // Invalider le cache pour recharger les données
      await queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    } catch (error) {
      console.error('Error deleting task:', error);
    }
  };

  const handleTaskCreated = async (newTask: TaskWithDetails) => {
    // Les données sont maintenant automatiquement mises à jour via l'invalidation du cache
    // dans le TaskModal, donc nous n'avons plus besoin de manipuler l'état local
    setEditingTask(null);
  };

  const handleTaskModalClose = () => {
    setIsTaskModalOpen(false);
    setEditingTask(null);
  };

  if (isLoading) {
    return (
      <div className="w-full flex items-center justify-center bg-background p-6">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Chargement...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Header
        project={currentProject}
        onCreateTask={() => {
          console.log("Opening task modal, currentProject:", currentProject);
          setIsTaskModalOpen(true);
        }}
        teamMembers={teamMembers}
      />
      
      {currentProject && (
        <ViewControls
          currentView={currentView}
          onViewChange={setCurrentView}
          taskCount={tasks.length}
          teamMembers={teamMembers}
        />
      )}
      
      {location === "/" ? (
        <div className="flex-1 overflow-y-auto p-8 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
          <div className="text-center py-16">
            <div className="mb-8">
              <div className="text-7xl mb-6">🏠</div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">Bienvenue dans ProjectFlow</h3>
              <p className="text-gray-600 dark:text-gray-400 mb-8 max-w-md mx-auto">Sélectionnez un projet dans la barre latérale pour commencer ou créez-en un nouveau</p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
                {projects.map((project) => (
                  <Link key={project.id} href={`/projects/${project.id}`}>
                    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 hover:shadow-xl hover:border-[hsl(var(--clickup-purple))] transition-all duration-300 cursor-pointer group transform hover:-translate-y-1">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center">
                          <div 
                            className="w-4 h-4 rounded-full mr-3" 
                            style={{ backgroundColor: project.color }}
                          />
                          <h4 className="font-semibold text-gray-900 dark:text-white group-hover:text-[hsl(var(--clickup-purple))] transition-colors">{project.name}</h4>
                        </div>
                        <Badge className={`${project.status === 'active' ? 'status-in_progress' : project.status === 'completed' ? 'status-done' : 'status-todo'} px-2 py-1 text-xs rounded-full border-none`}>
                          {project.status === 'active' ? 'Actif' : project.status === 'completed' ? 'Terminé' : 'En pause'}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-4 line-clamp-2">{project.description || "Aucune description"}</p>
                      <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-500">
                        <span className="flex items-center">
                          <FolderOpen className="w-3 h-3 mr-1" />
                          Projet
                        </span>
                        <span className="capitalize">{project.status}</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : currentProject ? (
        currentView === "table" ? (
          <div className="flex-1 overflow-y-auto p-6">
            <TaskTableView
              tasks={tasks}
              onTaskEdit={handleTaskEdit}
              onTaskDelete={handleTaskDelete}
              onTaskUpdate={handleTaskUpdate}
            />
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto">
            <TaskList
              tasks={tasks}
              isLoading={tasksLoading}
              onTaskUpdate={handleTaskUpdate}
              onTaskEdit={handleTaskEdit}
              onTaskDelete={handleTaskDelete}
              onCreateSubtask={handleCreateSubtask}
            />
          </div>
        )
      ) : (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="text-center py-12">
            <div className="text-muted-foreground">
              <div className="text-6xl mb-4">❌</div>
              <h3 className="text-lg font-medium mb-2">Projet non trouvé</h3>
              <p className="text-sm">Le projet que vous cherchez n'existe pas</p>
            </div>
          </div>
        </div>
      )}
      
      {/* Task Modal */}
      <TaskModal
        isOpen={isTaskModalOpen}
        onClose={handleTaskModalClose}
        projectId={currentProject?.id}
        projects={projects}
        users={teamMembers}
        clients={clients}
        onTaskCreated={handleTaskCreated}
        task={editingTask}
      />
      
      {/* Activity Sidebar */}
      {currentProject && (
        <ActivitySidebar
          isOpen={isActivitySidebarOpen}
          onClose={() => setIsActivitySidebarOpen(false)}
          projectId={currentProject.id}
        />
      )}
    </>
  );
}
