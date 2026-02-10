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
  Sliders,
  Lightbulb,
  Lock,
  LayoutList,
  Shield
} from "lucide-react";
import { Logo } from "@/components/ui/logo";
import type { Project, Space, MenuItem } from "@shared/schema";
import * as Icons from "lucide-react";

interface SidebarProps {
  currentPath: string;
}

export function Sidebar({ currentPath }: SidebarProps) {
  const { user, logout } = useAuth();
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isSpaceModalOpen, setIsSpaceModalOpen] = useState(false);
  const [editingSpace, setEditingSpace] = useState<any>(null);
  const [expandedSpaces, setExpandedSpaces] = useState<Set<number>>(() => {
    try {
      const saved = localStorage.getItem('sidebar-expanded-spaces');
      if (saved) return new Set(JSON.parse(saved) as number[]);
    } catch {}
    return new Set([1]);
  });
  const [expandedSections, setExpandedSections] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('sidebar-expanded-sections');
      if (saved) return new Set(JSON.parse(saved) as string[]);
    } catch {}
    return new Set();
  });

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

  // Fetch menu items from database
  const { data: menuItems = [], isLoading: menuItemsLoading, error: menuError } = useQuery<(MenuItem & { children?: MenuItem[] })[]>({
    queryKey: ["/api/menu-items"],
    enabled: !!user,
    retry: false,
  });

  // Log errors for debugging (menu items are optional, so we don't show error toast)
  if (menuError) {
    console.error("Failed to load menu items:", menuError);
  }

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

  // Helper to get icon component from icon name
  const getIconComponent = (iconName: string) => {
    const Icon = Icons[iconName as keyof typeof Icons];
    return Icon || Icons.Menu;
  };

  // Menu items are already filtered by the server based on user role
  // We just separate root items and sections here
  const rootItems = menuItems.filter(item => item.type === "link" && item.path !== "/configuration");
  const configItem = menuItems.find(item => item.type === "link" && item.path === "/configuration");
  const sections = menuItems.filter(item => item.type === "section");

  const toggleSpaceExpansion = (spaceId: number) => {
    setExpandedSpaces(prev => {
      const newSet = new Set(prev);
      if (newSet.has(spaceId)) {
        newSet.delete(spaceId);
      } else {
        newSet.add(spaceId);
      }
      try { localStorage.setItem('sidebar-expanded-spaces', JSON.stringify(Array.from(newSet))); } catch {}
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
      try { localStorage.setItem('sidebar-expanded-sections', JSON.stringify(Array.from(newSet))); } catch {}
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
        {/* Loading state */}
        {menuItemsLoading ? (
          <div className="px-3 py-2 text-sm text-[hsl(var(--sidebar-foreground))]/60">
            Chargement du menu...
          </div>
        ) : (
          <>
            {/* Root level menu items (links without parent) */}
            {rootItems.map((item) => {
              const ItemIcon = getIconComponent(item.icon);
              return (
                <Link key={item.id} href={item.path || "#"}>
                  <div
                    className={`flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200 cursor-pointer ${
                      currentPath === item.path
                        ? "text-[hsl(var(--sidebar-primary))] bg-[hsl(var(--sidebar-accent))] shadow-sm"
                        : "text-[hsl(var(--sidebar-foreground))]/80 hover:text-[hsl(var(--sidebar-foreground))] hover:bg-[hsl(var(--sidebar-accent))]/50"
                    }`}
                  >
                    <ItemIcon className="w-4 h-4 mr-3" />
                    {item.label}
                  </div>
                </Link>
              );
            })}

            {/* Sections with their children */}
            {sections.map((section) => {
              const SectionIcon = getIconComponent(section.icon);
              const sectionKey = `section-${section.id}`;
              const isExpanded = expandedSections.has(sectionKey);
              
              return (
                <div key={section.id} className="pt-2">
                  <div 
                    className="flex items-center px-3 py-2 text-sm font-medium text-[hsl(var(--sidebar-foreground))]/80 hover:bg-[hsl(var(--sidebar-accent))]/50 rounded-lg cursor-pointer transition-all duration-200"
                    onClick={() => toggleSectionExpansion(sectionKey)}
                  >
                    {isExpanded ? 
                      <ChevronDown className="w-4 h-4 mr-2" /> : 
                      <ChevronRight className="w-4 h-4 mr-2" />
                    }
                    <SectionIcon className="w-4 h-4 mr-2" />
                    {section.label}
                  </div>
                  {isExpanded && section.children && section.children.length > 0 && (
                    <div className="ml-6 space-y-1 mt-1">
                      {section.children.map((child) => {
                        const ChildIcon = getIconComponent(child.icon);
                        return (
                          <Link key={child.id} href={child.path || "#"}>
                            <div
                              className={`flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200 cursor-pointer ${
                                currentPath === child.path
                                  ? "text-[hsl(var(--sidebar-primary))] bg-[hsl(var(--sidebar-accent))] shadow-sm"
                                  : "text-[hsl(var(--sidebar-foreground))]/70 hover:text-[hsl(var(--sidebar-foreground))] hover:bg-[hsl(var(--sidebar-accent))]/50"
                              }`}
                            >
                              <ChildIcon className="w-4 h-4 mr-3" />
                              {child.label}
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}
        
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
      <div className="p-4 border-t border-[hsl(var(--sidebar-border))]">
        {configItem && (
          <Link href={configItem.path || "/configuration"}>
            <div
              className={`flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200 cursor-pointer mb-1 ${
                currentPath === configItem.path
                  ? "text-[hsl(var(--sidebar-primary))] bg-[hsl(var(--sidebar-accent))] shadow-sm"
                  : "text-[hsl(var(--sidebar-foreground))]/80 hover:text-[hsl(var(--sidebar-foreground))] hover:bg-[hsl(var(--sidebar-accent))]/50"
              }`}
            >
              <Settings className="w-4 h-4 mr-3" />
              {configItem.label}
            </div>
          </Link>
        )}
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
