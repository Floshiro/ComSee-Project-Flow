import { useState } from "react";
import { Link } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ProjectModal } from "@/components/ProjectModal";
import { 
  Home, 
  CheckSquare, 
  Calendar, 
  Users, 
  Settings,
  Plus,
  FolderOpen,
  Building2,
  Package,
  Grid3X3
} from "lucide-react";
import type { Project } from "@shared/schema";

interface SidebarProps {
  currentPath: string;
}

export function Sidebar({ currentPath }: SidebarProps) {
  const { user } = useAuth();
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [projects, setProjects] = useState<Project[]>([
    {
      id: 1,
      name: "Site Web E-commerce",
      description: "Développement d'une plateforme de vente en ligne moderne",
      status: "active",
      ownerId: "demo-user",
      createdAt: new Date("2024-01-15"),
      updatedAt: new Date("2024-01-20"),
    },
    {
      id: 2,
      name: "Application Mobile",
      description: "App mobile pour la gestion des tâches",
      status: "active",
      ownerId: "demo-user",
      createdAt: new Date("2024-02-01"),
      updatedAt: new Date("2024-02-05"),
    },
    {
      id: 3,
      name: "Refonte Design",
      description: "Modernisation de l'interface utilisateur",
      status: "completed",
      ownerId: "demo-user",
      createdAt: new Date("2024-01-01"),
      updatedAt: new Date("2024-01-30"),
    }
  ]);

  const getInitials = (firstName?: string, lastName?: string) => {
    return `${firstName?.[0] || ""}${lastName?.[0] || ""}`.toUpperCase() || "U";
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

  const navItems = [
    { href: "/", icon: Home, label: "Tableau de Bord" },
    { href: "/spaces", icon: Grid3X3, label: "Espaces" },
    { href: "/tasks", icon: CheckSquare, label: "Mes Tâches" },
    { href: "/calendar", icon: Calendar, label: "Calendrier" },
    { href: "/team", icon: Users, label: "Équipe" },
    { href: "/clients", icon: Building2, label: "Clients" },
    { href: "/products", icon: Package, label: "Produits" },
  ];

  return (
    <div className="w-64 bg-card shadow-sm border-r border-border flex flex-col">
      {/* Logo & User Info */}
      <div className="p-6 border-b border-border">
        <div className="flex items-center mb-4">
          <FolderOpen className="text-primary text-2xl mr-3" />
          <h1 className="text-xl font-bold text-foreground">ProjectFlow</h1>
        </div>
        {user && (
          <div className="flex items-center">
            <Avatar className="w-8 h-8 mr-3">
              <AvatarImage src={user.profileImageUrl || ""} alt={user.firstName || ""} />
              <AvatarFallback>{getInitials(user.firstName, user.lastName)}</AvatarFallback>
            </Avatar>
            <div>
              <p className="text-sm font-medium text-foreground">
                {user.firstName} {user.lastName}
              </p>
              <p className="text-xs text-muted-foreground capitalize">{user.role}</p>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-6 space-y-2">
        {navItems.map((item) => (
          <Link key={item.href} href={item.href}>
            <div
              className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                currentPath === item.href
                  ? "text-primary bg-primary/10"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent"
              }`}
            >
              <item.icon className="w-4 h-4 mr-3" />
              {item.label}
            </div>
          </Link>
        ))}
        
        {/* Projects Section */}
        <div className="pt-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Projets
            </h3>
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-6 w-6 p-0"
              onClick={() => setIsProjectModalOpen(true)}
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>
          <div className="space-y-1">
            {projects.map((project) => (
              <Link key={project.id} href={`/projects/${project.id}`}>
                <div className="flex items-center px-3 py-2 text-sm text-muted-foreground hover:bg-accent rounded-md cursor-pointer">
                  <div className={`w-3 h-3 rounded-full mr-3 ${getStatusColor(project.status)}`} />
                  <span className="truncate">{project.name}</span>
                </div>
              </Link>
            ))}
            {projects.length === 0 && (
              <p className="text-xs text-muted-foreground px-3 py-2">
                Aucun projet encore
              </p>
            )}
          </div>
        </div>
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-border">
        <Button 
          variant="ghost" 
          className="w-full justify-start"
        >
          <Settings className="w-4 h-4 mr-2" />
          Paramètres
        </Button>
      </div>

      {/* Project Modal */}
      <ProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        onProjectCreated={(newProject) => {
          setProjects(prev => [...prev, newProject]);
        }}
      />
    </div>
  );
}
