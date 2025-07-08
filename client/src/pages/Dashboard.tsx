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

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Non autorisé",
        description: "Vous êtes déconnecté. Reconnexion en cours...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  // Get project ID from URL
  const projectId = location.startsWith("/projects/") 
    ? parseInt(location.split("/projects/")[1]) 
    : null;

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
    enabled: !!user,
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Non autorisé",
          description: "Vous êtes déconnecté. Reconnexion en cours...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
      }
    },
  });

  const { data: tasks = [], isLoading: tasksLoading } = useQuery<TaskWithDetails[]>({
    queryKey: ["/api/projects", projectId, "tasks"],
    enabled: !!projectId,
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Non autorisé",
          description: "Vous êtes déconnecté. Reconnexion en cours...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
      }
    },
  });

  const currentProject = projectId ? projects.find(p => p.id === projectId) : null;

  // Mock team members - in a real app, this would come from the API
  const teamMembers: User[] = [
    {
      id: "1",
      email: "john@example.com",
      firstName: "John",
      lastName: "Doe",
      profileImageUrl: null,
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: "2",
      email: "jane@example.com",
      firstName: "Jane",
      lastName: "Smith",
      profileImageUrl: null,
      role: "collaborator",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const handleTaskUpdate = (taskId: number, updates: Partial<TaskWithDetails>) => {
    // This would be handled by React Query's cache updates
    console.log("Task updated:", taskId, updates);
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
