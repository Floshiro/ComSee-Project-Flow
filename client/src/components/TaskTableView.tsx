import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Clock, CheckCircle, AlertCircle, MoreHorizontal, Trash2, Edit, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { TaskWithDetails } from "@shared/schema";

interface TaskTableViewProps {
  tasks: TaskWithDetails[];
  onTaskEdit?: (task: TaskWithDetails) => void;
  onTaskDelete?: (taskId: number) => void;
  onTaskUpdate?: (taskId: number, updates: Partial<TaskWithDetails>) => void;
}

export function TaskTableView({ tasks, onTaskEdit, onTaskDelete, onTaskUpdate }: TaskTableViewProps) {
  const [selectedTasks, setSelectedTasks] = useState<Set<number>>(new Set());
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Bulk delete mutation
  const bulkDeleteMutation = useMutation({
    mutationFn: async (taskIds: number[]) => {
      const response = await apiRequest("POST", "/api/tasks/bulk-delete", { taskIds });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Tâches supprimées",
        description: `${data.deletedCount} tâche(s) supprimée(s) avec succès`,
      });
      setSelectedTasks(new Set());
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de supprimer les tâches",
        variant: "destructive",
      });
    },
  });

  // Bulk update mutation
  const bulkUpdateMutation = useMutation({
    mutationFn: async ({ taskIds, updates }: { taskIds: number[]; updates: Record<string, any> }) => {
      const response = await apiRequest("POST", "/api/tasks/bulk-update", { taskIds, updates });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Tâches mises à jour",
        description: `${data.updatedCount} tâche(s) mise(s) à jour avec succès`,
      });
      setSelectedTasks(new Set());
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour les tâches",
        variant: "destructive",
      });
    },
  });

  const handleBulkDelete = () => {
    if (selectedTasks.size === 0) return;
    if (confirm(`Êtes-vous sûr de vouloir supprimer ${selectedTasks.size} tâche(s) ?`)) {
      bulkDeleteMutation.mutate(Array.from(selectedTasks));
    }
  };

  const handleBulkStatusChange = (status: string) => {
    if (selectedTasks.size === 0) return;
    bulkUpdateMutation.mutate({
      taskIds: Array.from(selectedTasks),
      updates: { status, completed: status === "done" },
    });
  };

  const handleBulkPriorityChange = (priority: string) => {
    if (selectedTasks.size === 0) return;
    bulkUpdateMutation.mutate({
      taskIds: Array.from(selectedTasks),
      updates: { priority },
    });
  };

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

  const getStatusBadge = (status: string, completed: boolean) => {
    if (completed) {
      return (
        <Badge variant="secondary" className="bg-green-100 text-green-800 border-green-200">
          <CheckCircle className="w-3 h-3 mr-1" />
          Terminé
        </Badge>
      );
    }

    // Chercher d'abord dans les statuts personnalisés
    const customStatus = customStatuses.find(s => s.name === status);
    if (customStatus) {
      return (
        <Badge 
          variant="secondary" 
          className="border"
          style={{ 
            backgroundColor: hexToRgba(customStatus.color, 0.1),
            color: customStatus.color,
            borderColor: customStatus.color 
          }}
        >
          <Clock className="w-3 h-3 mr-1" />
          {customStatus.name}
        </Badge>
      );
    }

    // Sinon utiliser la configuration par défaut
    const statusConfig = {
      todo: { label: "À faire", color: "bg-gray-100 text-gray-800 border-gray-200" },
      in_progress: { label: "En cours", color: "bg-blue-100 text-blue-800 border-blue-200" },
      review: { label: "Révision", color: "bg-yellow-100 text-yellow-800 border-yellow-200" },
      done: { label: "Terminé", color: "bg-green-100 text-green-800 border-green-200" },
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.todo;
    
    return (
      <Badge variant="secondary" className={config.color}>
        <Clock className="w-3 h-3 mr-1" />
        {config.label}
      </Badge>
    );
  };

  const getPriorityColor = (priority: string) => {
    const colors = {
      low: "text-blue-600",
      medium: "text-yellow-600", 
      high: "text-orange-600",
      urgent: "text-red-600"
    };
    return colors[priority as keyof typeof colors] || colors.medium;
  };

  const formatDate = (date: string | Date | null) => {
    if (!date) return "-";
    try {
      const dateObj = typeof date === 'string' ? new Date(date) : date;
      return format(dateObj, "dd MMM, HH:mm", { locale: fr });
    } catch {
      return "-";
    }
  };

  const getAssigneeInitials = (assigneeId: string | null) => {
    if (!assigneeId) return null;
    // Pour l'instant, retourner des initiales par défaut
    return assigneeId.substring(0, 2).toUpperCase();
  };

  const getAssigneeColor = (assigneeId: string | null) => {
    if (!assigneeId) return "bg-gray-200";
    
    const colors = ["bg-blue-500", "bg-green-500", "bg-purple-500", "bg-orange-500", "bg-pink-500"];
    const index = assigneeId.charCodeAt(0) % colors.length;
    return colors[index];
  };

  const handleTaskClick = (task: TaskWithDetails) => {
    if (onTaskEdit) {
      onTaskEdit(task);
    }
  };

  const handleCheckboxChange = (taskId: number, checked: boolean) => {
    if (onTaskUpdate) {
      onTaskUpdate(taskId, { completed: checked, status: checked ? "done" : "todo" });
    }
  };

  const toggleTaskSelection = (taskId: number) => {
    const newSelection = new Set(selectedTasks);
    if (newSelection.has(taskId)) {
      newSelection.delete(taskId);
    } else {
      newSelection.add(taskId);
    }
    setSelectedTasks(newSelection);
  };

  if (tasks.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="text-muted-foreground">
          <div className="text-6xl mb-4">📋</div>
          <h3 className="text-lg font-medium mb-2">Aucune tâche</h3>
          <p className="text-sm">Créez votre première tâche pour commencer</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-900 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
      {selectedTasks.size > 0 && (
        <div className="flex items-center gap-4 p-3 bg-blue-50 dark:bg-blue-900/20 border-b border-blue-200 dark:border-blue-800">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-blue-700 dark:text-blue-300">
              {selectedTasks.size} tâche(s) sélectionnée(s)
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedTasks(new Set())}
              className="h-6 w-6 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          
          <div className="flex items-center gap-2 ml-auto">
            <Select onValueChange={handleBulkStatusChange}>
              <SelectTrigger className="w-[140px] h-8">
                <SelectValue placeholder="Changer statut" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todo">À faire</SelectItem>
                <SelectItem value="in_progress">En cours</SelectItem>
                <SelectItem value="review">Révision</SelectItem>
                <SelectItem value="done">Terminé</SelectItem>
                {customStatuses.map((status) => (
                  <SelectItem key={status.id} value={status.name}>
                    {status.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select onValueChange={handleBulkPriorityChange}>
              <SelectTrigger className="w-[140px] h-8">
                <SelectValue placeholder="Changer priorité" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Basse</SelectItem>
                <SelectItem value="medium">Moyenne</SelectItem>
                <SelectItem value="high">Haute</SelectItem>
                <SelectItem value="urgent">Urgente</SelectItem>
              </SelectContent>
            </Select>
            
            <Button
              variant="destructive"
              size="sm"
              onClick={handleBulkDelete}
              disabled={bulkDeleteMutation.isPending}
              className="h-8"
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Supprimer
            </Button>
          </div>
        </div>
      )}
      
      <Table>
        <TableHeader>
          <TableRow className="border-b border-gray-200 dark:border-gray-700">
            <TableHead className="w-8">
              <Checkbox
                checked={selectedTasks.size === tasks.length && tasks.length > 0}
                onCheckedChange={(checked) => {
                  if (checked) {
                    setSelectedTasks(new Set(tasks.map(t => t.id)));
                  } else {
                    setSelectedTasks(new Set());
                  }
                }}
              />
            </TableHead>
            <TableHead className="font-medium text-gray-900">Nom</TableHead>
            <TableHead className="font-medium text-gray-900">Statut</TableHead>
            <TableHead className="font-medium text-gray-900">Client</TableHead>
            <TableHead className="font-medium text-gray-900">Date de début</TableHead>
            <TableHead className="font-medium text-gray-900">Date d'échéance</TableHead>
            <TableHead className="font-medium text-gray-900">Assigné</TableHead>
            <TableHead className="w-8"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tasks.map((task) => (
            <TableRow
              key={task.id}
              className="border-b border-gray-100 hover:bg-gray-50 transition-colors"
            >
              <TableCell>
                <Checkbox
                  checked={selectedTasks.has(task.id)}
                  onCheckedChange={() => toggleTaskSelection(task.id)}
                />
              </TableCell>
              <TableCell>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    checked={task.completed ?? false}
                    onCheckedChange={(checked) => handleCheckboxChange(task.id, checked === true)}
                  />
                  <div className="flex-1">
                    <div
                      className={`font-medium cursor-pointer hover:text-blue-600 transition-colors ${
                        task.completed ? "line-through text-gray-500" : "text-gray-900 dark:text-gray-100"
                      }`}
                      onClick={() => handleTaskClick(task)}
                    >
                      {task.title}
                    </div>
                    {task.description && (
                      <div className="text-sm text-gray-500 mt-1">
                        {task.description.substring(0, 50)}
                        {task.description.length > 50 && "..."}
                      </div>
                    )}
                  </div>
                </div>
              </TableCell>
              <TableCell>
                {getStatusBadge(task.status, task.completed ?? false)}
              </TableCell>
              <TableCell>
                {task.clientId ? (
                  <Badge variant="outline" className="text-xs">
                    Client #{task.clientId}
                  </Badge>
                ) : (
                  <span className="text-gray-400">-</span>
                )}
              </TableCell>
              <TableCell>
                <span className="text-sm text-gray-600">
                  {formatDate(task.createdAt)}
                </span>
              </TableCell>
              <TableCell>
                <span className={`text-sm ${task.dueDate ? 'text-gray-900' : 'text-gray-400'}`}>
                  {formatDate(task.dueDate)}
                </span>
              </TableCell>
              <TableCell>
                {task.assigneeId ? (
                  <Avatar className="h-6 w-6">
                    <AvatarFallback className={`text-white text-xs ${getAssigneeColor(task.assigneeId)}`}>
                      {getAssigneeInitials(task.assigneeId)}
                    </AvatarFallback>
                  </Avatar>
                ) : (
                  <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center">
                    <span className="text-gray-400 text-xs">?</span>
                  </div>
                )}
              </TableCell>
              <TableCell>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => handleTaskClick(task)}>
                      Modifier
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      onClick={() => onTaskDelete?.(task.id)}
                      className="text-red-600"
                    >
                      Supprimer
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}