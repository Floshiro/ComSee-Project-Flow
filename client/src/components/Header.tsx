import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Bell, Plus } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Logo } from "@/components/ui/logo";
import type { Project, User } from "@shared/schema";

interface HeaderProps {
  project?: Project;
  onCreateTask: () => void;
  teamMembers: User[];
}

export function Header({ project, onCreateTask, teamMembers }: HeaderProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const getStatusBadge = (status: string) => {
    const config = {
      active: { label: "Actif", variant: "default" as const },
      in_progress: { label: "En Cours", variant: "secondary" as const },
      completed: { label: "Terminé", variant: "outline" as const },
      archived: { label: "Archivé", variant: "secondary" as const },
    };
    
    return config[status as keyof typeof config] || config.active;
  };

  return (
    <header className="bg-white dark:bg-gray-900 shadow-sm border-b border-border px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-3">
            <Logo size="sm" showText={false} />
            <h2 className="text-2xl font-bold text-foreground">
              {project?.name || "Tableau de Bord"}
            </h2>
          </div>
          {project && (
            <Badge variant={getStatusBadge(project.status).variant}>
              {getStatusBadge(project.status).label}
            </Badge>
          )}
        </div>
        
        <div className="flex items-center space-x-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              placeholder="Rechercher des tâches..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-2 w-64"
            />
          </div>
          
          {/* Notifications */}
          <Button variant="ghost" size="icon" className="relative">
            <Bell className="h-4 w-4" />
            <span className="absolute -top-1 -right-1 w-3 h-3 bg-destructive rounded-full"></span>
          </Button>
          
          {/* Add Task Button */}
          <Button 
            onClick={() => {
              console.log("Add Task button clicked, project:", project);
              onCreateTask();
            }}
            className="flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Ajouter une Tâche
          </Button>
        </div>
      </div>
    </header>
  );
}
