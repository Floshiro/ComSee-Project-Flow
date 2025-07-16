import { useState } from "react";
import { Link } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ProjectModal } from "@/components/ProjectModal";
import { SpaceCreationModal } from "@/components/SpaceCreationModal";
import { useQuery } from "@tanstack/react-query";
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
  Grid3X3,
  ChevronDown,
  ChevronRight,
  Edit,
  Mail,
  LogOut
} from "lucide-react";
import type { Project, Space } from "@shared/schema";

interface SidebarProps {
  currentPath: string;
}

export function Sidebar({ currentPath }: SidebarProps) {
  const { user, logout } = useAuth();
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isSpaceModalOpen, setIsSpaceModalOpen] = useState(false);
  const [editingSpace, setEditingSpace] = useState<any>(null);
  const [expandedSpaces, setExpandedSpaces] = useState<Set<number>>(new Set([1])); // Premier espace ouvert par défaut

  // Fetch spaces from database
  const { data: spaces = [], isLoading: spacesLoading } = useQuery({
    queryKey: ["/api/spaces"],
    enabled: !!user,
    retry: false,
  });

  // Fetch projects from database
  const { data: projects = [], isLoading: projectsLoading } = useQuery({
    queryKey: ["/api/projects"],
    enabled: !!user,
    retry: false,
  });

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
    { href: "/tasks", icon: CheckSquare, label: "Mes Tâches" },
    { href: "/calendar", icon: Calendar, label: "Calendrier" },
    { href: "/team", icon: Users, label: "Équipe" },
    { href: "/clients", icon: Building2, label: "Clients" },
    { href: "/products", icon: Package, label: "Produits" },
    { href: "/email-integration", icon: Mail, label: "Intégration Email" },
  ];

  const toggleSpaceExpansion = (spaceId: number) => {
    setExpandedSpaces(prev => {
      const newSet = new Set(prev);
      if (newSet.has(spaceId)) {
        newSet.delete(spaceId);
      } else {
        newSet.add(spaceId);
      }
      return newSet;
    });
  };

  const getProjectsBySpace = (spaceId: number) => {
    return projects.filter(project => project.spaceId === spaceId);
  };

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
        
        {/* Spaces Section */}
        <div className="pt-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Espaces
            </h3>
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-6 w-6 p-0"
              onClick={() => setIsSpaceModalOpen(true)}
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>
          <div className="space-y-1">
            {spacesLoading ? (
              <div className="px-3 py-2 text-sm text-muted-foreground">
                Chargement des espaces...
              </div>
            ) : Array.isArray(spaces) ? spaces.map((space) => {
              const isExpanded = expandedSpaces.has(space.id);
              const spaceProjects = getProjectsBySpace(space.id);
              
              return (
                <div key={space.id}>
                  <div className="flex items-center px-3 py-2 text-sm text-muted-foreground hover:bg-accent rounded-md cursor-pointer group">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-4 w-4 p-0 mr-2"
                      onClick={() => toggleSpaceExpansion(space.id)}
                    >
                      {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                    </Button>
                    <div 
                      className="w-3 h-3 rounded-full mr-3" 
                      style={{ backgroundColor: space.color }}
                    />
                    <Link href={`/spaces/${space.id}`} className="flex-1">
                      <span className="truncate">{space.name}</span>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(e) => {
                        e.preventDefault();
                        setEditingSpace(space);
                        setIsSpaceModalOpen(true);
                      }}
                    >
                      <Edit className="h-3 w-3" />
                    </Button>
                  </div>
                  
                  {isExpanded && (
                    <div className="ml-6 space-y-1">
                      {spaceProjects.map((project) => (
                        <Link key={project.id} href={`/projects/${project.id}`}>
                          <div className="flex items-center px-3 py-2 text-sm text-muted-foreground hover:bg-accent rounded-md cursor-pointer">
                            <div className={`w-2 h-2 rounded-full mr-3 ${getStatusColor(project.status)}`} />
                            <span className="truncate">{project.name}</span>
                          </div>
                        </Link>
                      ))}
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="w-full justify-start px-3 py-2 text-sm text-muted-foreground hover:bg-accent"
                        onClick={() => setIsProjectModalOpen(true)}
                      >
                        <Plus className="h-3 w-3 mr-2" />
                        Nouveau projet
                      </Button>
                    </div>
                  )}
                </div>
              );
            }) : (
              <div className="px-3 py-2 text-sm text-muted-foreground">
                Aucun espace trouvé
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-border space-y-2">
        <Button 
          variant="ghost" 
          className="w-full justify-start"
        >
          <Settings className="w-4 h-4 mr-2" />
          Paramètres
        </Button>
        <Button 
          variant="ghost" 
          className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50"
          onClick={logout}
        >
          <LogOut className="w-4 h-4 mr-2" />
          Déconnexion
        </Button>
      </div>

      {/* Project Modal */}
      <ProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        onProjectCreated={() => {
          // Projects will be automatically refreshed by React Query
        }}
      />
      
      {/* Space Creation/Edit Modal */}
      <SpaceCreationModal
        isOpen={isSpaceModalOpen}
        onClose={() => {
          setIsSpaceModalOpen(false);
          setEditingSpace(null);
        }}
        onSpaceCreated={(newSpace) => {
          setExpandedSpaces(prev => new Set([...prev, newSpace.id])); // Ouvrir automatiquement le nouvel espace
        }}
        onSpaceUpdated={() => {
          // Spaces will be automatically refreshed by React Query
        }}
        space={editingSpace}
      />
    </div>
  );
}
