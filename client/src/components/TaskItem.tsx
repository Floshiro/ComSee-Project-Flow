import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import { format } from "date-fns";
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
      low: { icon: Clock, color: "text-blue-600", bg: "bg-blue-100", text: "text-blue-800", label: "Faible" },
      medium: { icon: Clock, color: "text-yellow-600", bg: "bg-yellow-100", text: "text-yellow-800", label: "Moyenne" },
      high: { icon: AlertCircle, color: "text-red-600", bg: "bg-red-100", text: "text-red-800", label: "Haute" },
      urgent: { icon: TriangleAlert, color: "text-red-600", bg: "bg-red-100", text: "text-red-800", label: "Urgente" },
    };
    return config[priority as keyof typeof config] || config.medium;
  };

  const getStatusConfig = (status: string) => {
    const config = {
      todo: { label: "À Faire", bg: "bg-gray-100", text: "text-gray-800" },
      in_progress: { label: "En Cours", bg: "bg-yellow-100", text: "text-yellow-800" },
      review: { label: "En Révision", bg: "bg-blue-100", text: "text-blue-800" },
      done: { label: "Terminé", bg: "bg-green-100", text: "text-green-800" },
    };
    return config[status as keyof typeof config] || config.todo;
  };

  const getInitials = (firstName?: string, lastName?: string) => {
    return `${firstName?.[0] || ""}${lastName?.[0] || ""}`.toUpperCase() || "U";
  };

  const priorityConfig = getPriorityConfig(task.priority);
  const statusConfig = getStatusConfig(task.status);

  return (
    <div className="bg-card rounded-lg shadow-sm border border-border p-4 hover:shadow-md transition-shadow duration-200 cursor-pointer" onClick={handleEdit}>
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3 flex-1">
          <Checkbox
            checked={isChecked}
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
                className={`${priorityConfig.bg} ${priorityConfig.text} border-none`}
              >
                <priorityConfig.icon className="w-3 h-3 mr-1" />
                {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} Priority
              </Badge>
              
              <Badge 
                variant="outline" 
                className={`${statusConfig.bg} ${statusConfig.text} border-none`}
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
        
        <div className="flex items-center space-x-3">
          {task.assignee && (
            <Avatar className="w-8 h-8">
              <AvatarImage src={task.assignee.profileImageUrl || ""} alt={task.assignee.firstName || ""} />
              <AvatarFallback>{getInitials(task.assignee.firstName, task.assignee.lastName)}</AvatarFallback>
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
