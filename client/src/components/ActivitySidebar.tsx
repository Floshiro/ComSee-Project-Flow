import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { X } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import type { ActivityWithUser } from "@shared/schema";

interface ActivitySidebarProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: number;
}

export function ActivitySidebar({ isOpen, onClose, projectId }: ActivitySidebarProps) {
  // Demo activities data
  const activities: ActivityWithUser[] = [
    {
      id: 1,
      type: "task_created",
      description: "Tâche 'Intégration de paiement' créée",
      projectId,
      userId: "demo-user",
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
      user: {
        id: "demo-user",
        firstName: "Marie",
        lastName: "Dupont",
        email: "marie@exemple.com",
        profileImageUrl: null,
        role: "admin",
        createdAt: new Date(),
        updatedAt: new Date(),
      }
    },
    {
      id: 2,
      type: "task_updated",
      description: "Statut de 'Design interface' changé vers En cours",
      projectId,
      userId: "2",
      createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000), // 4 hours ago
      user: {
        id: "2",
        firstName: "Pierre",
        lastName: "Martin",
        email: "pierre@exemple.com",
        profileImageUrl: null,
        role: "collaborator",
        createdAt: new Date(),
        updatedAt: new Date(),
      }
    },
    {
      id: 3,
      type: "comment_added",
      description: "Commentaire ajouté sur 'Tests unitaires'",
      projectId,
      userId: "demo-user",
      createdAt: new Date(Date.now() - 6 * 60 * 60 * 1000), // 6 hours ago
      user: {
        id: "demo-user",
        firstName: "Marie",
        lastName: "Dupont",
        email: "marie@exemple.com",
        profileImageUrl: null,
        role: "admin",
        createdAt: new Date(),
        updatedAt: new Date(),
      }
    }
  ];
  const isLoading = false;

  const getInitials = (firstName?: string, lastName?: string) => {
    return `${firstName?.[0] || ""}${lastName?.[0] || ""}`.toUpperCase() || "U";
  };

  return (
    <div className={`fixed right-0 top-0 h-full w-80 bg-card shadow-xl border-l border-border transform transition-transform duration-300 z-50 ${
      isOpen ? "translate-x-0" : "translate-x-full"
    }`}>
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-foreground">Activity Log</h3>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        
        <div className="space-y-4">
          {activities.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-muted-foreground">
                <div className="text-4xl mb-2">📈</div>
                <p className="text-sm">Aucune activité récente</p>
              </div>
            </div>
          ) : (
            activities.map((activity) => (
              <div key={activity.id} className="flex items-start space-x-3">
                <Avatar className="w-8 h-8">
                  <AvatarImage src={activity.user.profileImageUrl || ""} alt={activity.user.firstName || ""} />
                  <AvatarFallback>{getInitials(activity.user.firstName, activity.user.lastName)}</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <p className="text-sm text-foreground">
                    <span className="font-medium">
                      {activity.user.firstName} {activity.user.lastName}
                    </span>{" "}
                    {activity.description}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {activity.createdAt && formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true, locale: fr })}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
