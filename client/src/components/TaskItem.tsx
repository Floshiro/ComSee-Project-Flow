import { useState } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import { format } from "date-fns";
import { TimeTracker } from "@/components/TimeTracker";
import { 
  CheckCircle, 
  Clock, 
  AlertCircle, 
  MessageCircle, 
  Paperclip, 
  MoreHorizontal,
  TriangleAlert,
  Edit2,
  Trash2,
  Copy,
  Archive,
  Plus,
  ChevronDown,
  ChevronRight
} from "lucide-react";
import type { TaskWithDetails } from "@shared/schema";

interface TaskItemProps {
  task: TaskWithDetails;
  onUpdate: (taskId: number, updates: Partial<TaskWithDetails>) => void;
  onEdit?: (task: TaskWithDetails) => void;
  onDelete?: (taskId: number) => void;
  onCreateSubtask?: (parentTaskId: number) => void;
  level?: number; // Pour l'indentation des sous-tâches
}

export function TaskItem({ task, onUpdate, onEdit, onDelete, onCreateSubtask, level = 0 }: TaskItemProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isChecked, setIsChecked] = useState(task.completed);
  const [isExpanded, setIsExpanded] = useState(true);

  const hasSubtasks = task.subtasks && task.subtasks.length > 0;

  // Charger les statuts personnalisés
  const { data: customStatuses = [] } = useQuery<Array<{
    id: number;
    name: string;
    color: string;
    position: number;
    isDefault: boolean;
    spaceId: number | null;
    projectId: number | null;
  }>>({
    queryKey: ["/api/custom-statuses"],
  });

  // Fonction pour convertir hex en rgba
  const hexToRgba = (hex: string, alpha: number) => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  const updateTaskMutation = useMutation({
    mutationFn: async (updates: Partial<TaskWithDetails>) => {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      });
      
      if (!response.ok) {
        throw new Error('Failed to update task');
      }
      
      return response.json();
    },
    onSuccess: (updatedTask) => {
      onUpdate(task.id, updatedTask);
      toast({
        title: "Succès",
        description: "Tâche mise à jour !",
      });
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: "Échec de la mise à jour. Veuillez réessayer.",
        variant: "destructive",
      });
      setIsChecked(task.completed);
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: 'DELETE',
      });
      
      if (!response.ok) {
        throw new Error('Failed to delete task');
      }
      
      return task.id;
    },
    onSuccess: () => {
      // Invalider le cache pour mettre à jour l'interface
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", task.projectId, "tasks"] });
      
      if (onDelete) {
        onDelete(task.id);
      }
      toast({
        title: "Succès",
        description: "Tâche supprimée !",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Échec de la suppression. Veuillez réessayer.",
        variant: "destructive",
      });
    },
  });

  const handleCheckboxChange = (checked: boolean) => {
    setIsChecked(checked);
    updateTaskMutation.mutate({ 
      completed: checked,
      status: checked ? "done" : "todo"
    });
  };

  const handleEdit = () => {
    console.log("TaskItem - handleEdit called, task:", task);
    if (onEdit) {
      onEdit(task);
    }
  };

  const handleDelete = () => {
    if (confirm("Êtes-vous sûr de vouloir supprimer cette tâche ?")) {
      deleteTaskMutation.mutate();
    }
  };

  const handleDuplicate = () => {
    const duplicatedTask = {
      ...task,
      id: Date.now(),
      title: `${task.title} (Copie)`,
      completed: false,
      status: "todo" as const,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    onUpdate(duplicatedTask.id, duplicatedTask);
    toast({
      title: "Succès",
      description: "Tâche dupliquée !",
    });
  };

  const handleArchive = () => {
    updateTaskMutation.mutate({ 
      status: "done",
      completed: true
    });
  };

  const getPriorityConfig = (priority: string) => {
    const config = {
      low: { icon: Clock, color: "text-green-600", className: "priority-low", label: "Faible" },
      medium: { icon: Clock, color: "text-yellow-600", className: "priority-medium", label: "Moyenne" },
      high: { icon: AlertCircle, color: "text-orange-600", className: "priority-high", label: "Haute" },
      urgent: { icon: TriangleAlert, color: "text-red-600", className: "priority-urgent", label: "Urgente" },
    };
    return config[priority as keyof typeof config] || config.medium;
  };

  const getStatusConfig = (status: string) => {
    // Chercher d'abord dans les statuts personnalisés
    const customStatus = customStatuses.find(s => s.name === status);
    if (customStatus) {
      return { 
        label: customStatus.name, 
        className: "",
        color: customStatus.color,
        isCustom: true
      };
    }

    // Sinon utiliser la configuration par défaut
    const config = {
      todo: { label: "À Faire", className: "status-todo", color: undefined, isCustom: false },
      in_progress: { label: "En Cours", className: "status-in_progress", color: undefined, isCustom: false },
      review: { label: "En Révision", className: "status-review", color: undefined, isCustom: false },
      done: { label: "Terminé", className: "status-done", color: undefined, isCustom: false },
    };
    return config[status as keyof typeof config] || config.todo;
  };

  const getInitials = (firstName?: string, lastName?: string) => {
    return `${firstName?.[0] || ""}${lastName?.[0] || ""}`.toUpperCase() || "U";
  };

  const priorityConfig = getPriorityConfig(task.priority);
  const statusConfig = getStatusConfig(task.status);

  return (
    <div 
      className={`task-card p-4 ${level > 0 ? 'border-l-4 border-l-blue-400 bg-muted/30' : ''}`}
      onClick={handleEdit}
      style={{ marginLeft: level * 40 }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3 flex-1">
          {level > 0 && (
            <span className="text-xs text-muted-foreground mr-1">↳</span>
          )}
          <Checkbox
            checked={isChecked ?? false}
            onCheckedChange={handleCheckboxChange}
            disabled={updateTaskMutation.isPending}
            onClick={(e) => e.stopPropagation()}
          />
          <div className="flex-1">
            <h3 
              className={`text-sm font-medium hover:text-primary transition-colors ${isChecked ? "line-through text-muted-foreground" : "text-foreground"}`}
            >
              {task.title}
            </h3>
            {task.description && (
              <p className="text-sm text-muted-foreground mt-1">
                {task.description}
              </p>
            )}
            <div className="flex items-center space-x-4 mt-2">
              <Badge 
                variant="outline" 
                className={`${priorityConfig.className} border-none px-2 py-1 text-xs font-medium rounded-full`}
              >
                <priorityConfig.icon className="w-3 h-3 mr-1" />
                {priorityConfig.label}
              </Badge>
              
              <Badge 
                variant="outline" 
                className={`border px-2 py-1 text-xs font-medium rounded-full ${statusConfig.className}`}
                style={'isCustom' in statusConfig && statusConfig.isCustom && statusConfig.color ? {
                  backgroundColor: hexToRgba(statusConfig.color, 0.1),
                  color: statusConfig.color,
                  borderColor: statusConfig.color
                } : undefined}
                data-testid={`status-badge-${task.id}`}
              >
                {task.completed ? (
                  <CheckCircle className="w-3 h-3 mr-1" />
                ) : (
                  <Clock className="w-3 h-3 mr-1" />
                )}
                {task.completed ? "Terminé" : statusConfig.label}
              </Badge>
              
              {task.dueDate && (
                <span className="text-xs text-muted-foreground">
                  Échéance: {format(new Date(task.dueDate), "MMM d, yyyy")}
                </span>
              )}
              
              {task.comments.length > 0 && (
                <div className="flex items-center text-xs text-muted-foreground">
                  <MessageCircle className="w-3 h-3 mr-1" />
                  {task.comments.length} commentaire{task.comments.length !== 1 ? 's' : ''}
                </div>
              )}
              
              {task.files.length > 0 && (
                <div className="flex items-center text-xs text-muted-foreground">
                  <Paperclip className="w-3 h-3 mr-1" />
                  {task.files.length} fichier{task.files.length !== 1 ? 's' : ''}
                </div>
              )}
            </div>
          </div>
        </div>
        
        <div className="flex items-center space-x-3" onClick={(e) => e.stopPropagation()}>
          <TimeTracker taskId={task.id} taskTitle={task.title} compact showTotal />
          {task.assignee && (
            <Avatar className="w-8 h-8">
              <AvatarImage src="" alt={task.assignee?.firstName ?? ""} />
              <AvatarFallback className="bg-[hsl(var(--clickup-purple))] text-white text-xs">
                {getInitials(task.assignee?.firstName, task.assignee?.lastName)}
              </AvatarFallback>
            </Avatar>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => e.stopPropagation()}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={handleEdit}>
                <Edit2 className="h-4 w-4 mr-2" />
                Modifier
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleDuplicate}>
                <Copy className="h-4 w-4 mr-2" />
                Dupliquer
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleArchive}>
                <Archive className="h-4 w-4 mr-2" />
                Archiver
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem 
                onClick={handleDelete}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Supprimer
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}
