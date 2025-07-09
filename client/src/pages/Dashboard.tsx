import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/Header";
import { ViewControls } from "@/components/ViewControls";
import { TaskList } from "@/components/TaskList";
import { TaskModal } from "@/components/TaskModal";
import { ActivitySidebar } from "@/components/ActivitySidebar";
import type { Project, TaskWithDetails, User } from "@shared/schema";

export default function Dashboard() {
  const [location] = useLocation();
  const { user, isAuthenticated, isLoading } = useAuth();
  const [currentView, setCurrentView] = useState<"list" | "kanban" | "calendar">("list");
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isActivitySidebarOpen, setIsActivitySidebarOpen] = useState(false);

  // No authentication required - using demo mode

  // Get project ID from URL
  const projectId = location.startsWith("/projects/") 
    ? parseInt(location.split("/projects/")[1]) 
    : null;

  // Demo projects data
  const projects: Project[] = [
    {
      id: 1,
      name: "Projet Demo",
      description: "Un projet de démonstration pour tester l'application",
      status: "active",
      color: "#3B82F6",
      ownerId: "demo-user",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 2,
      name: "Application Mobile",
      description: "Développement d'une application mobile moderne",
      status: "in_progress",
      color: "#10B981",
      ownerId: "demo-user",
      createdAt: new Date(),
      updatedAt: new Date(),
    }
  ];

  // Demo tasks data
  const [tasks, setTasks] = useState<TaskWithDetails[]>([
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
    }
  ]);
  const tasksLoading = false;

  const currentProject = projectId ? projects.find(p => p.id === projectId) : null;

  // Demo team members
  const teamMembers: User[] = [
    {
      id: "1",
      email: "marie@exemple.com",
      firstName: "Marie",
      lastName: "Dupont",
      profileImageUrl: null,
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: "2",
      email: "pierre@exemple.com",
      firstName: "Pierre",
      lastName: "Martin",
      profileImageUrl: null,
      role: "collaborator",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  // Demo user
  const demoUser: User = {
    id: "demo-user",
    firstName: "Utilisateur",
    lastName: "Demo",
    email: "demo@exemple.com",
    profileImageUrl: null,
    role: "admin",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // Demo clients data
  const clients = [
    {
      id: 1,
      name: "Entreprise ABC",
      company: "ABC Corp",
      email: "contact@abc.com",
      phone: "01 23 45 67 89",
      address: "123 Rue de la Paix, 75001 Paris",
      status: "active" as const,
      notes: "Client principal",
      ownerId: "demo-user",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 2,
      name: "Société XYZ",
      company: "XYZ Ltd",
      email: "info@xyz.com",
      phone: "01 98 76 54 32",
      address: "456 Avenue des Champs, 75008 Paris",
      status: "active" as const,
      notes: "Client secondaire",
      ownerId: "demo-user",
      createdAt: new Date(),
      updatedAt: new Date(),
    }
  ];

  const handleTaskUpdate = (taskId: number, updates: Partial<TaskWithDetails>) => {
    // Update tasks in demo mode
    setTasks(prevTasks => 
      prevTasks.map(task => 
        task.id === taskId ? { ...task, ...updates } : task
      )
    );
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
        <div className="flex-1 overflow-y-auto p-6">
          <div className="text-center py-12">
            <div className="text-muted-foreground">
              <div className="text-6xl mb-4">🏠</div>
              <h3 className="text-lg font-medium mb-2">Bienvenue dans ProjectFlow</h3>
              <p className="text-sm">Sélectionnez un projet dans la barre latérale pour commencer</p>
            </div>
          </div>
        </div>
      ) : currentProject ? (
        <TaskList
          tasks={tasks}
          isLoading={tasksLoading}
          onTaskUpdate={handleTaskUpdate}
        />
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
        onClose={() => {
          console.log("Closing task modal");
          setIsTaskModalOpen(false);
        }}
        projectId={currentProject?.id || 1}
        users={teamMembers}
        clients={clients}
        onTaskCreated={(newTask) => {
          console.log("New task created:", newTask);
          setTasks(prevTasks => [...prevTasks, newTask]);
        }}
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
