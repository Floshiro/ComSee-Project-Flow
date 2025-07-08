import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Sidebar } from "@/components/Sidebar";
import { Header } from "@/components/Header";
import { ViewControls } from "@/components/ViewControls";
import { TaskList } from "@/components/TaskList";
import { TaskModal } from "@/components/TaskModal";
import { ActivitySidebar } from "@/components/ActivitySidebar";
import { isUnauthorizedError } from "@/lib/authUtils";
import type { Project, TaskWithDetails, User } from "@shared/schema";

export default function Dashboard() {
  const [location] = useLocation();
  const { user, isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();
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
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-background">
      <Sidebar currentPath={location} />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header
          project={currentProject}
          onCreateTask={() => setIsTaskModalOpen(true)}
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
                <h3 className="text-lg font-medium mb-2">Welcome to ProjectFlow</h3>
                <p className="text-sm">Select a project from the sidebar to get started</p>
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
                <h3 className="text-lg font-medium mb-2">Project Not Found</h3>
                <p className="text-sm">The project you're looking for doesn't exist</p>
              </div>
            </div>
          </div>
        )}
      </div>
      
      {/* Task Modal */}
      {currentProject && (
        <TaskModal
          isOpen={isTaskModalOpen}
          onClose={() => setIsTaskModalOpen(false)}
          projectId={currentProject.id}
          users={teamMembers}
          onTaskCreated={(newTask) => {
            setTasks(prevTasks => [...prevTasks, newTask]);
          }}
        />
      )}
      
      {/* Activity Sidebar */}
      {currentProject && (
        <ActivitySidebar
          isOpen={isActivitySidebarOpen}
          onClose={() => setIsActivitySidebarOpen(false)}
          projectId={currentProject.id}
        />
      )}
    </div>
  );
}
