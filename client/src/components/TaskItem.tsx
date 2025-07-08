import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
  TriangleAlert
} from "lucide-react";
import type { TaskWithDetails } from "@shared/schema";

interface TaskItemProps {
  task: TaskWithDetails;
  onUpdate: (taskId: number, updates: Partial<TaskWithDetails>) => void;
}

export function TaskItem({ task, onUpdate }: TaskItemProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isChecked, setIsChecked] = useState(task.completed);

  const updateTaskMutation = useMutation({
    mutationFn: async (updates: Partial<TaskWithDetails>) => {
      const response = await apiRequest("PUT", `/api/tasks/${task.id}`, updates);
      return response.json();
    },
    onSuccess: (updatedTask) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", task.projectId, "tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", task.projectId, "activities"] });
      onUpdate(task.id, updatedTask);
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to update task. Please try again.",
        variant: "destructive",
      });
      // Revert the checkbox state
      setIsChecked(task.completed);
    },
  });

  const handleCheckboxChange = (checked: boolean) => {
    setIsChecked(checked);
    updateTaskMutation.mutate({ 
      completed: checked,
      status: checked ? "done" : "todo"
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
    <div className="bg-card rounded-lg shadow-sm border border-border p-4 hover:shadow-md transition-shadow duration-200">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3 flex-1">
          <Checkbox
            checked={isChecked}
            onCheckedChange={handleCheckboxChange}
            disabled={updateTaskMutation.isPending}
          />
          <div className="flex-1">
            <h3 className={`text-sm font-medium ${isChecked ? "line-through text-muted-foreground" : "text-foreground"}`}>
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
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
