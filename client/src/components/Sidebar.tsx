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
  Plus,
  FolderOpen,
  Building2,
  Package,
  Grid3X3,
  ChevronDown,
  ChevronRight,
  Edit,
  Mail,
  LogOut,
  Webhook,
  Settings,
  FileText,
  Sliders
} from "lucide-react";
import { Logo } from "@/components/ui/logo";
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
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set()); // Sections de menu pliables

  // Fetch spaces from database
  const { data: spaces = [], isLoading: spacesLoading } = useQuery({
    queryKey: ["/api/spaces"],
    enabled: !!user,
    retry: false,
  });

  // Fetch projects from database
  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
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

  const mainNavItems = [
    { href: "/", icon: Home, label: "Tableau de Bord" },
    { href: "/tasks", icon: CheckSquare, label: "Mes Tâches" },
    { href: "/calendar", icon: Calendar, label: "Calendrier" },
  ];

  const adminNavItems = [
    { href: "/team", icon: Users, label: "Équipe" },
    { href: "/project-templates", icon: FolderOpen, label: "Modèles de Projets" },
    { href: "/status-manager", icon: Settings, label: "Gestion des Statuts" },
    { href: "/webhook-administration", icon: Webhook, label: "Administration Webhooks" },
    { href: "/discovery-fields-admin", icon: Sliders, label: "Config. Découverte" },
    { href: "/onboarding-tabs-admin", icon: Sliders, label: "Config. Onboarding" },
  ];

  const clientManagementItems = [
    { href: "/clients", icon: Building2, label: "Clients" },
    { href: "/client-lifecycle", icon: FileText, label: "Documents projets client" },
    { href: "/products", icon: Package, label: "Produits" },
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

  const toggleSectionExpansion = (sectionId: string) => {
    setExpandedSections(prev => {
      const newSet = new Set(prev);
      if (newSet.has(sectionId)) {
        newSet.delete(sectionId);
      } else {
        newSet.add(sectionId);
      }
      return newSet;
    });
  };

  const getProjectsBySpace = (spaceId: number) => {
    return projects.filter(project => project.spaceId === spaceId);
  };

  return (
    <div className="w-64 bg-[hsl(var(--sidebar))] shadow-xl border-r border-[hsl(var(--sidebar-border))] flex flex-col">
      {/* Logo & User Info */}
      <div className="p-6 border-b border-[hsl(var(--sidebar-border))]">
        <div className="flex items-center mb-4">
          <Logo size="sm" />
        </div>
        {user && (
          <div className="flex items-center">
            <Avatar className="w-8 h-8 mr-3">
              <AvatarImage src="" alt={user.firstName || ""} />
              <AvatarFallback className="bg-[hsl(var(--sidebar-primary))] text-white">{getInitials(user.firstName, user.lastName)}</AvatarFallback>
            </Avatar>
            <div>
              <p className="text-sm font-medium text-[hsl(var(--sidebar-foreground))]">
                {user.firstName} {user.lastName}
              </p>
              <p className="text-xs text-[hsl(var(--sidebar-foreground))]/70 capitalize">{user.role}</p>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-6 space-y-2">
        {/* Navigation principale */}
        {mainNavItems.map((item) => (
          <Link key={item.href} href={item.href}>
            <div
              className={`flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200 cursor-pointer ${
                currentPath === item.href
                  ? "text-[hsl(var(--sidebar-primary))] bg-[hsl(var(--sidebar-accent))] shadow-sm"
                  : "text-[hsl(var(--sidebar-foreground))]/80 hover:text-[hsl(var(--sidebar-foreground))] hover:bg-[hsl(var(--sidebar-accent))]/50"
              }`}
            >
              <item.icon className="w-4 h-4 mr-3" />
              {item.label}
            </div>
          </Link>
        ))}

        {/* Section Administration */}
        <div className="pt-4">
          <div 
            className="flex items-center px-3 py-2 text-sm font-medium text-[hsl(var(--sidebar-foreground))]/80 hover:bg-[hsl(var(--sidebar-accent))]/50 rounded-lg cursor-pointer transition-all duration-200"
            onClick={() => toggleSectionExpansion('administration')}
          >
            {expandedSections.has('administration') ? 
              <ChevronDown className="w-4 h-4 mr-2" /> : 
              <ChevronRight className="w-4 h-4 mr-2" />
            }
            <Users className="w-4 h-4 mr-2" />
            Administration
          </div>
          {expandedSections.has('administration') && (
            <div className="ml-6 space-y-1 mt-1">
              {adminNavItems.map((item) => (
                <Link key={item.href} href={item.href}>
                  <div
                    className={`flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200 cursor-pointer ${
                      currentPath === item.href
                        ? "text-[hsl(var(--sidebar-primary))] bg-[hsl(var(--sidebar-accent))] shadow-sm"
                        : "text-[hsl(var(--sidebar-foreground))]/70 hover:text-[hsl(var(--sidebar-foreground))] hover:bg-[hsl(var(--sidebar-accent))]/50"
                    }`}
                  >
                    <item.icon className="w-4 h-4 mr-3" />
                    {item.label}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Section Gestion Client */}
        <div className="pt-2">
          <div 
            className="flex items-center px-3 py-2 text-sm font-medium text-[hsl(var(--sidebar-foreground))]/80 hover:bg-[hsl(var(--sidebar-accent))]/50 rounded-lg cursor-pointer transition-all duration-200"
            onClick={() => toggleSectionExpansion('gestion-client')}
          >
            {expandedSections.has('gestion-client') ? 
              <ChevronDown className="w-4 h-4 mr-2" /> : 
              <ChevronRight className="w-4 h-4 mr-2" />
            }
            <Building2 className="w-4 h-4 mr-2" />
            Gestion Client
          </div>
          {expandedSections.has('gestion-client') && (
            <div className="ml-6 space-y-1 mt-1">
              {clientManagementItems.map((item) => (
                <Link key={item.href} href={item.href}>
                  <div
                    className={`flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200 cursor-pointer ${
                      currentPath === item.href
                        ? "text-[hsl(var(--sidebar-primary))] bg-[hsl(var(--sidebar-accent))] shadow-sm"
                        : "text-[hsl(var(--sidebar-foreground))]/70 hover:text-[hsl(var(--sidebar-foreground))] hover:bg-[hsl(var(--sidebar-accent))]/50"
                    }`}
                  >
                    <item.icon className="w-4 h-4 mr-3" />
                    {item.label}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
        
        {/* Spaces Section */}
        <div className="pt-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-[hsl(var(--sidebar-foreground))]/60 uppercase tracking-wide">
              Espaces
            </h3>
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-6 w-6 p-0 text-[hsl(var(--sidebar-foreground))]/60 hover:text-[hsl(var(--sidebar-primary))] hover:bg-[hsl(var(--sidebar-accent))]/50"
              onClick={() => setIsSpaceModalOpen(true)}
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>
          <div className="space-y-1">
            {spacesLoading ? (
              <div className="px-3 py-2 text-sm text-[hsl(var(--sidebar-foreground))]/60">
                Chargement des espaces...
              </div>
            ) : Array.isArray(spaces) ? spaces.map((space) => {
              const isExpanded = expandedSpaces.has(space.id);
              const spaceProjects = getProjectsBySpace(space.id);
              
              return (
                <div key={space.id}>
                  <div className="flex items-center px-3 py-2 text-sm text-[hsl(var(--sidebar-foreground))]/80 hover:bg-[hsl(var(--sidebar-accent))]/50 rounded-lg cursor-pointer group transition-all duration-200">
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
                          <div className="flex items-center px-3 py-2 text-sm text-[hsl(var(--sidebar-foreground))]/70 hover:bg-[hsl(var(--sidebar-accent))]/30 hover:text-[hsl(var(--sidebar-foreground))] rounded-lg cursor-pointer transition-all duration-200">
                            <div className={`w-2 h-2 rounded-full mr-3 ${getStatusColor(project.status)}`} />
                            <span className="truncate">{project.name}</span>
                          </div>
                        </Link>
                      ))}
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="w-full justify-start px-3 py-2 text-sm text-[hsl(var(--sidebar-foreground))]/60 hover:bg-[hsl(var(--sidebar-accent))]/30 hover:text-[hsl(var(--sidebar-primary))] rounded-lg transition-all duration-200"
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
              <div className="px-3 py-2 text-sm text-[hsl(var(--sidebar-foreground))]/60">
                Aucun espace trouvé
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-[hsl(var(--sidebar-border))] space-y-2">
        <Link href="/webhook-integration">
          <Button 
            variant="ghost" 
            className={`w-full justify-start rounded-lg transition-all duration-200 ${
              currentPath === "/webhook-integration"
                ? "text-[hsl(var(--sidebar-primary))] bg-[hsl(var(--sidebar-accent))] shadow-sm"
                : "text-[hsl(var(--sidebar-foreground))]/80 hover:text-[hsl(var(--sidebar-foreground))] hover:bg-[hsl(var(--sidebar-accent))]/50"
            }`}
          >
            <Webhook className="w-4 h-4 mr-2" />
            Webhooks Make
          </Button>
        </Link>
        <Link href="/email-to-task">
          <Button 
            variant="ghost" 
            className={`w-full justify-start rounded-lg transition-all duration-200 ${
              currentPath === "/email-to-task"
                ? "text-[hsl(var(--sidebar-primary))] bg-[hsl(var(--sidebar-accent))] shadow-sm"
                : "text-[hsl(var(--sidebar-foreground))]/80 hover:text-[hsl(var(--sidebar-foreground))] hover:bg-[hsl(var(--sidebar-accent))]/50"
            }`}
          >
            <Mail className="w-4 h-4 mr-2" />
            Email vers SAV
          </Button>
        </Link>
        <Button 
          variant="ghost" 
          className="w-full justify-start text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-all duration-200"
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
          setExpandedSpaces(prev => new Set(Array.from(prev).concat([newSpace.id]))); // Ouvrir automatiquement le nouvel espace
        }}
        onSpaceUpdated={() => {
          // Spaces will be automatically refreshed by React Query
        }}
        space={editingSpace}
      />
    </div>
  );
}
