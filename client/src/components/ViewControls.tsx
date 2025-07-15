import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { List, Columns, Calendar, Filter, ArrowUpDown, Table } from "lucide-react";
import type { User } from "@shared/schema";

interface ViewControlsProps {
  currentView: "list" | "kanban" | "calendar" | "table";
  onViewChange: (view: "list" | "kanban" | "calendar" | "table") => void;
  taskCount: number;
  teamMembers: User[];
}

export function ViewControls({ 
  currentView, 
  onViewChange, 
  taskCount, 
  teamMembers 
}: ViewControlsProps) {
  const views = [
    { key: "list" as const, icon: List, label: "Liste" },
    { key: "table" as const, icon: Table, label: "Tableau" },
    { key: "kanban" as const, icon: Columns, label: "Kanban" },
    { key: "calendar" as const, icon: Calendar, label: "Calendrier" },
  ];

  const getInitials = (firstName?: string, lastName?: string) => {
    return `${firstName?.[0] || ""}${lastName?.[0] || ""}`.toUpperCase() || "U";
  };

  return (
    <div className="bg-card border-b border-border px-6 py-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          {/* View Toggle */}
          <div className="flex bg-accent rounded-lg p-1">
            {views.map((view) => (
              <Button
                key={view.key}
                variant={currentView === view.key ? "default" : "ghost"}
                size="sm"
                onClick={() => onViewChange(view.key)}
                className={`px-3 py-1 text-sm font-medium ${
                  currentView === view.key
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <view.icon className="w-4 h-4 mr-1" />
                {view.label}
              </Button>
            ))}
          </div>
          
          {/* Filters */}
          <div className="flex items-center space-x-2">
            <Button variant="outline" size="sm">
              <Filter className="w-4 h-4 mr-1" />
              Filtrer
            </Button>
            <Button variant="outline" size="sm">
              <ArrowUpDown className="w-4 h-4 mr-1" />
              Trier
            </Button>
          </div>
        </div>
        
        <div className="flex items-center space-x-3">
          <span className="text-sm text-muted-foreground">
            {taskCount} tâche{taskCount !== 1 ? 's' : ''}
          </span>
          <div className="flex -space-x-2">
            {teamMembers.slice(0, 3).map((member) => (
              <Avatar key={member.id} className="w-8 h-8 border-2 border-background">
                <AvatarImage src={member.profileImageUrl || ""} alt={member.firstName || ""} />
                <AvatarFallback>{getInitials(member.firstName, member.lastName)}</AvatarFallback>
              </Avatar>
            ))}
            {teamMembers.length > 3 && (
              <div className="w-8 h-8 rounded-full bg-accent border-2 border-background flex items-center justify-center">
                <span className="text-xs font-medium text-muted-foreground">
                  +{teamMembers.length - 3}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
