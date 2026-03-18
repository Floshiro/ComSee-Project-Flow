import { useState, useEffect } from "react";
import { useRoute } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { TaskModal } from "@/components/TaskModal";
import { ImportCSVModal } from "@/components/ImportCSVModal";
import { ProjectModal } from "@/components/ProjectModal";
import { Link } from "wouter";
import { Plus, CheckSquare, Calendar, BarChart3, Users, ArrowLeft, Grid3X3, List, Kanban, ChevronDown, Trash2, MoreVertical, Check, Clock, PlayCircle, ArrowRight, GripVertical, FileUp, Settings, LayoutList, Settings2, ArrowUpDown, ArrowUp, ArrowDown, X, Eye, EyeOff, CheckCheck } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent, useDroppable, DragOverEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Project, TaskWithDetails } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";
import { toast } from "@/hooks/use-toast";
import { useToast } from "@/hooks/use-toast";
import { CommentSection } from "@/components/CommentSection";
import { TaskDisplayCustomizeModal, useTaskDisplayPreferences } from "@/components/TaskDisplayCustomizeModal";
import { WorkflowSuggestions } from "@/components/WorkflowSuggestions";

import type { TaskDisplayField } from "@shared/schema";

// Component for a sortable task item
const SortableTaskItem = ({ task, onEdit, onDelete, onStatusChange, onToggleComplete, level = 0, customStatuses = [], hexToRgba, visibleFields }: {
  task: any;
  onEdit: (task: TaskWithDetails) => void;
  onDelete?: (taskId: number, taskTitle: string) => Promise<void>;
  onStatusChange?: (taskId: number, newStatus: string) => Promise<void>;
  onToggleComplete?: (taskId: number, completed: boolean) => Promise<void>;
  level: number;
  customStatuses?: Array<{ id: number; name: string; color: string; position: number; isDefault: boolean; spaceId: number | null; projectId: number | null; }>;
  hexToRgba: (hex: string, alpha: number) => string;
  visibleFields?: TaskDisplayField[];
}) => {
  const showField = (field: TaskDisplayField) => !visibleFields || visibleFields.includes(field);
  const {
    attributes,
    listeners,
    setNodeRef: setSortableNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id.toString() });

  // Make the task also a drop zone for reparenting
  const { isOver, setNodeRef: setDroppableNodeRef } = useDroppable({
    id: `dropzone-${task.id}`,
  });

  // Combine both refs
  const setNodeRef = (node: HTMLElement | null) => {
    setSortableNodeRef(node);
    setDroppableNodeRef(node);
  };

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  // Note: customStatuses prop contient déjà availableStatuses (filtrés par projet) passé depuis ProjectDetail
  const getStatusColor = (status: string) => {
    // Chercher d'abord dans les statuts disponibles (filtrés par projet)
    const statusObj = customStatuses?.find((s: any) => s.name === status);
    if (statusObj) {
      return undefined; // Pas de classe Tailwind, on utilise des styles inline
    }

    // Sinon utiliser la configuration par défaut
    switch (status) {
      case "todo":
        return "bg-gray-500";
      case "in_progress":
        return "bg-blue-500";
      case "done":
        return "bg-green-500";
      default:
        return "bg-gray-500";
    }
  };

  const getStatusLabel = (status: string) => {
    // Chercher d'abord dans les statuts disponibles (filtrés par projet)
    const statusObj = customStatuses?.find((s: any) => s.name === status);
    if (statusObj) {
      return statusObj.name;
    }

    // Sinon utiliser la configuration par défaut
    switch (status) {
      case "todo":
        return "À faire";
      case "in_progress":
        return "En cours";
      case "done":
        return "Terminé";
      default:
        return status;
    }
  };

  const getStatusStyle = (status: string) => {
    const statusObj = customStatuses?.find((s: any) => s.name === status);
    if (statusObj) {
      return {
        backgroundColor: hexToRgba(statusObj.color, 0.1),
        color: statusObj.color,
        borderColor: statusObj.color
      };
    }
    return undefined;
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "bg-red-500";
      case "urgent":
        return "bg-red-700";
      case "medium":
        return "bg-orange-500";
      case "low":
        return "bg-green-500";
      default:
        return "bg-gray-500";
    }
  };

  const getPriorityLabel = (priority: string) => {
    switch (priority) {
      case "high":
        return "Haute";
      case "medium":
        return "Moyenne";
      case "low":
        return "Basse";
      default:
        return priority;
    }
  };

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      className={`${level > 0 ? 'ml-6 border-l-2 border-gray-200 pl-4' : ''} ${isDragging ? 'opacity-50' : ''}`}
    >
      <Card className={`hover:shadow-md transition-all mb-2 group relative ${
        isOver ? 'ring-2 ring-blue-500 ring-opacity-50 bg-blue-50 dark:bg-blue-950' : ''
      }`}>
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            {/* Completion checkbox */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleComplete?.(task.id, !task.completed);
              }}
              className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-all ${
                task.completed
                  ? 'bg-green-500 border-green-500 text-white'
                  : 'border-gray-400 hover:border-green-500 dark:border-gray-500'
              }`}
              title={task.completed ? "Marquer comme non terminé" : "Marquer comme terminé"}
            >
              {task.completed && <Check className="w-3 h-3" />}
            </button>

            {/* Drag Handle */}
            <div 
              {...attributes} 
              {...listeners} 
              className="cursor-grab hover:cursor-grabbing"
              data-testid={`drag-handle-${task.id}`}
            >
              <GripVertical className="w-4 h-4 text-muted-foreground" />
            </div>

            <div className={`w-3 h-3 rounded-full ${getStatusColor(task.status)} flex-shrink-0`} />
            
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h3 
                  className="font-medium truncate cursor-pointer" 
                  onClick={() => onEdit(task)}
                  data-testid={`task-title-${task.id}`}
                >
                  {task.title}
                </h3>
                {/* Badge de statut cliquable */}
                {onStatusChange ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Badge 
                        variant="outline" 
                        className="text-xs cursor-pointer hover:bg-muted border"
                        onClick={(e) => e.stopPropagation()}
                        data-testid={`status-dropdown-${task.id}`}
                        style={getStatusStyle(task.status)}
                      >
                        {getStatusLabel(task.status)}
                        <ChevronDown className="w-3 h-3 ml-1" />
                      </Badge>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {customStatuses && customStatuses.length > 0 ? (
                        customStatuses.map((status) => (
                          <DropdownMenuItem 
                            key={status.name}
                            onClick={(e) => {
                              e.stopPropagation();
                              onStatusChange(task.id, status.name);
                            }}
                            style={status.isDefault ? undefined : { color: status.color }}
                          >
                            {!status.isDefault && (
                              <div 
                                className="w-3 h-3 rounded-full mr-2" 
                                style={{ backgroundColor: status.color }}
                              />
                            )}
                            {status.name}
                          </DropdownMenuItem>
                        ))
                      ) : (
                        <>
                          <DropdownMenuItem onClick={(e) => {
                            e.stopPropagation();
                            onStatusChange(task.id, 'En attente');
                          }}>
                            <Clock className="w-4 h-4 mr-2" />
                            En attente
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={(e) => {
                            e.stopPropagation();
                            onStatusChange(task.id, 'En cours');
                          }}>
                            <PlayCircle className="w-4 h-4 mr-2" />
                            En cours
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={(e) => {
                            e.stopPropagation();
                            onStatusChange(task.id, 'Terminé');
                          }}>
                            <Check className="w-4 h-4 mr-2" />
                            Terminé
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <Badge variant="outline" className="text-xs">
                    {getStatusLabel(task.status)}
                  </Badge>
                )}
              </div>
              {showField('description') && task.description && (
                <p className="text-sm text-muted-foreground truncate">{task.description}</p>
              )}
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              {showField('assignee') && task.assignee && (
                <Avatar className="w-8 h-8">
                  <AvatarImage src="" alt={task.assignee?.firstName ?? ""} />
                  <AvatarFallback className="bg-purple-600 text-white text-xs">
                    {`${task.assignee?.firstName?.[0] || ""}${task.assignee?.lastName?.[0] || ""}`.toUpperCase() || "U"}
                  </AvatarFallback>
                </Avatar>
              )}
              
              {showField('client') && task.client && (
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Users className="w-4 h-4" />
                  <span className="hidden sm:inline">{task.client.company || task.client.name}</span>
                </div>
              )}
              
              {showField('priority') && (
                <Badge variant="secondary" className={`${getPriorityColor(task.priority)} text-white text-xs`}>
                  {getPriorityLabel(task.priority)}
                </Badge>
              )}
              
              {showField('dueDate') && task.dueDate && (
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Calendar className="w-4 h-4" />
                  <span className="hidden md:inline">{new Date(task.dueDate).toLocaleDateString('fr-FR')}</span>
                </div>
              )}
              
              {showField('startDate') && task.startDate && (
                <div className="flex items-center gap-1 text-sm text-muted-foreground text-blue-600">
                  <Calendar className="w-4 h-4" />
                  <span className="hidden md:inline">Début: {new Date(task.startDate).toLocaleDateString('fr-FR')}</span>
                </div>
              )}
              
              {showField('deadline') && task.deadline && (
                <div className="flex items-center gap-1 text-sm text-red-600">
                  <Calendar className="w-4 h-4" />
                  <span className="hidden md:inline">Deadline: {new Date(task.deadline).toLocaleDateString('fr-FR')}</span>
                </div>
              )}
              
              {showField('duration') && task.duration && (
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  <span>{task.duration}h</span>
                </div>
              )}
              
              {/* Bouton de suppression */}
              {onDelete && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(task.id, task.title);
                  }}
                  data-testid={`delete-task-${task.id}`}
                >
                  <Trash2 className="w-4 h-4 text-red-500" />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
      {task.subtasks && task.subtasks.length > 0 && (
        <div className="mt-2">
          <TaskTree 
            tasks={task.subtasks} 
            onEdit={onEdit}
            onDelete={onDelete}
            onStatusChange={onStatusChange}
            onToggleComplete={onToggleComplete}
            level={level + 1}
            customStatuses={customStatuses}
            hexToRgba={hexToRgba}
            visibleFields={visibleFields}
          />
        </div>
      )}
    </div>
  );
};

// Component for displaying tasks in a tree structure with subtasks
const TaskTree = ({ tasks, onEdit, onDelete, onStatusChange, onToggleComplete, level = 0, customStatuses, hexToRgba, visibleFields }: {
  tasks: any[];
  onEdit: (task: TaskWithDetails) => void;
  onDelete?: (taskId: number, taskTitle: string) => Promise<void>;
  onStatusChange?: (taskId: number, newStatus: string) => Promise<void>;
  onToggleComplete?: (taskId: number, completed: boolean) => Promise<void>;
  level?: number;
  customStatuses?: Array<{ id: number; name: string; color: string; position: number; isDefault: boolean; spaceId: number | null; projectId: number | null; }>;
  hexToRgba: (hex: string, alpha: number) => string;
  visibleFields?: TaskDisplayField[];
}) => {
  const taskIds = tasks.map(task => task.id.toString());

  return (
    <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
      {tasks.map((task) => (
        <SortableTaskItem 
          key={task.id}
          task={task} 
          onEdit={onEdit}
          onDelete={onDelete}
          onStatusChange={onStatusChange}
          onToggleComplete={onToggleComplete}
          level={level}
          customStatuses={customStatuses}
          hexToRgba={hexToRgba}
          visibleFields={visibleFields}
        />
      ))}
    </SortableContext>
  );
};


// Fonction pour organiser les tâches en arborescence
const organizeTasksAsTree = (tasks: TaskWithDetails[]) => {
  const taskMap = new Map();
  const rootTasks: any[] = [];

  // Première passe : créer la map des tâches
  tasks.forEach(task => {
    taskMap.set(task.id, { ...task, subtasks: [] });
  });

  // Deuxième passe : construire la hiérarchie
  tasks.forEach(task => {
    const taskWithSubtasks = taskMap.get(task.id);
    if (task.parentTaskId) {
      const parent = taskMap.get(task.parentTaskId);
      if (parent) {
        parent.subtasks.push(taskWithSubtasks);
      } else {
        // Tâche orpheline : le parent n'existe pas dans cet ensemble, la traiter comme une racine
        rootTasks.push(taskWithSubtasks);
      }
    } else {
      rootTasks.push(taskWithSubtasks);
    }
  });

  // Trier récursivement par position
  const sortByPosition = (tasksArray: any[]) => {
    tasksArray.sort((a, b) => (a.position || 0) - (b.position || 0));
    tasksArray.forEach(task => {
      if (task.subtasks && task.subtasks.length > 0) {
        sortByPosition(task.subtasks);
      }
    });
  };

  sortByPosition(rootTasks);
  return rootTasks;
};

// Fonction pour aplatir l'arbre de tâches tout en conservant l'ordre hiérarchique
const flattenTaskTree = (tasks: TaskWithDetails[]) => {
  const tree = organizeTasksAsTree(tasks);
  const flatList: any[] = [];
  
  const flattenRecursive = (tasksArray: any[]) => {
    tasksArray.forEach(task => {
      flatList.push({ ...task, subtasks: [] });
      if (task.subtasks && task.subtasks.length > 0) {
        flattenRecursive(task.subtasks);
      }
    });
  };
  
  flattenRecursive(tree);
  return flatList;
};

export default function ProjectDetail() {
  const [, params] = useRoute("/projects/:projectId");
  const projectId = params?.projectId ? parseInt(params.projectId) : null;
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isImportCSVModalOpen, setIsImportCSVModalOpen] = useState(false);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isDisplayCustomizeModalOpen, setIsDisplayCustomizeModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskWithDetails | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "list" | "kanban" | "table">("list");
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [selectedTasks, setSelectedTasks] = useState<Set<number>>(new Set());
  const [hideCompleted, setHideCompleted] = useState(true);
  const [showCompletedSection, setShowCompletedSection] = useState(false);
  const [, setLocation] = useLocation();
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
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "tasks"] });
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
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "tasks"] });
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
      updates: { status, completed: status === "done" || status === "Terminé" },
    });
  };

  const handleBulkPriorityChange = (priority: string) => {
    if (selectedTasks.size === 0) return;
    bulkUpdateMutation.mutate({
      taskIds: Array.from(selectedTasks),
      updates: { priority },
    });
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

  const toggleAllTasks = (checked: boolean) => {
    if (checked && displayedTasks) {
      setSelectedTasks(new Set(displayedTasks.map((t: any) => t.id)));
    } else {
      setSelectedTasks(new Set());
    }
  };
  
  // Préférences d'affichage des tâches
  const { visibleFields } = useTaskDisplayPreferences(projectId || undefined, viewMode);
  
  // Drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );
  
  // Vider le cache au montage pour éviter la pollution des données
  useEffect(() => {
    if (projectId) {
      queryClient.removeQueries({ queryKey: ["/api/projects", projectId, "tasks"] });
    }
  }, [projectId, queryClient]);

  // Récupérer les statuts personnalisés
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

  // Filtrer les statuts pour le projet actuel
  // Si le projet a ses propres custom statuses, utiliser UNIQUEMENT ceux-là
  const projectSpecificStatuses = customStatuses.filter(status => status.projectId === projectId);
  const availableStatuses = projectSpecificStatuses.length > 0
    ? projectSpecificStatuses.sort((a, b) => a.position - b.position)
    : customStatuses.filter(status => !status.projectId).sort((a, b) => a.position - b.position);

  // Fonction pour convertir hex en rgba
  const hexToRgba = (hex: string, alpha: number) => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  // Récupérer les détails du projet
  const { data: project, isLoading: projectLoading } = useQuery<Project>({
    queryKey: ["/api/projects", projectId],
    queryFn: () => fetch(`/api/projects/${projectId}`).then((res) => res.json()),
    enabled: !!projectId,
  });

  const { data: allProjects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Récupérer les tâches du projet
  const { data: rawTasks = [], isLoading: tasksLoading } = useQuery<TaskWithDetails[]>({
    queryKey: ["/api/projects", projectId, "tasks"],
    queryFn: () => fetch(`/api/projects/${projectId}/tasks`).then((res) => res.json()),
    enabled: !!projectId,
  });

  // Filtrer pour s'assurer qu'on n'a que des tâches (pas des projets) 
  // Les projets ont status="active", les tâches ont d'autres statuts
  const tasks = Array.isArray(rawTasks) 
    ? rawTasks.filter(item => 
        item && 
        typeof item === 'object' &&
        'title' in item && 
        'priority' in item && 
        item.status !== 'active' // Exclure seulement les projets (status=active)
      )
    : [];
  
  console.log("🔍 Raw tasks from API:", rawTasks);
  console.log("🔍 Filtered tasks:", tasks);

  // Fonction pour gérer le tri des colonnes
  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  // Fonction pour trier les tâches
  const sortedTasks = [...tasks].sort((a: any, b: any) => {
    if (!sortColumn) return 0;
    
    let valueA: any;
    let valueB: any;
    
    switch (sortColumn) {
      case 'title':
        valueA = a.title?.toLowerCase() || '';
        valueB = b.title?.toLowerCase() || '';
        break;
      case 'description':
        valueA = a.description?.toLowerCase() || '';
        valueB = b.description?.toLowerCase() || '';
        break;
      case 'status':
        valueA = a.status?.toLowerCase() || '';
        valueB = b.status?.toLowerCase() || '';
        break;
      case 'priority':
        const priorityOrder: Record<string, number> = { high: 3, medium: 2, low: 1 };
        valueA = priorityOrder[a.priority] || 0;
        valueB = priorityOrder[b.priority] || 0;
        break;
      case 'startDate':
        valueA = a.startDate ? new Date(a.startDate).getTime() : 0;
        valueB = b.startDate ? new Date(b.startDate).getTime() : 0;
        break;
      case 'dueDate':
        valueA = a.dueDate ? new Date(a.dueDate).getTime() : 0;
        valueB = b.dueDate ? new Date(b.dueDate).getTime() : 0;
        break;
      case 'deadline':
        valueA = a.deadline ? new Date(a.deadline).getTime() : 0;
        valueB = b.deadline ? new Date(b.deadline).getTime() : 0;
        break;
      case 'duration':
        valueA = a.duration || 0;
        valueB = b.duration || 0;
        break;
      case 'assignee':
        valueA = a.assignee ? `${a.assignee.firstName} ${a.assignee.lastName}`.toLowerCase() : '';
        valueB = b.assignee ? `${b.assignee.firstName} ${b.assignee.lastName}`.toLowerCase() : '';
        break;
      case 'client':
        valueA = a.client ? (a.client.company || a.client.name || '').toLowerCase() : '';
        valueB = b.client ? (b.client.company || b.client.name || '').toLowerCase() : '';
        break;
      default:
        return 0;
    }
    
    if (valueA < valueB) return sortDirection === 'asc' ? -1 : 1;
    if (valueA > valueB) return sortDirection === 'asc' ? 1 : -1;
    return 0;
  });

  // Détecter si une tâche est "terminée" (status done/Terminé, ou completed=true, ou dernier statut du projet)
  const isCompletedTask = (task: any) => {
    if (task.completed === true) return true;
    if (task.status === 'Compléter' || task.status === 'Terminé' || task.status === 'done') return true;
    return false;
  };

  const toggleTaskComplete = async (taskId: number, completed: boolean) => {
    const updateInCache = (oldData: TaskWithDetails[] | undefined) => {
      if (!oldData) return oldData;
      return oldData.map(t => t.id === taskId ? { ...t, completed } : t);
    };
    queryClient.setQueryData(["/api/projects", projectId, "tasks"], updateInCache);
    try {
      await fetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed }),
      });
    } catch {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "tasks"] });
    }
  };

  // Tâches affichées (hors terminées si hideCompleted)
  const displayedTasks = hideCompleted ? sortedTasks.filter(t => !isCompletedTask(t)) : sortedTasks;
  // Tâches terminées pour la section dépliable
  const completedTasksList = sortedTasks.filter(t => isCompletedTask(t));

  // Composant pour l'en-tête de colonne triable
  const SortableTableHead = ({ column, children }: { column: string; children: React.ReactNode }) => (
    <TableHead 
      className="cursor-pointer hover:bg-muted/50 select-none"
      onClick={() => handleSort(column)}
    >
      <div className="flex items-center gap-1">
        {children}
        {sortColumn === column ? (
          sortDirection === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
        ) : (
          <ArrowUpDown className="w-3 h-3 opacity-30" />
        )}
      </div>
    </TableHead>
  );

  // Récupérer les membres d'équipe
  const { data: teamMembers = [] } = useQuery({
    queryKey: ["/api/team/users"],
    queryFn: async () => {
      const response = await fetch('/api/team/users');
      if (!response.ok) {
        throw new Error('Failed to fetch team members');
      }
      return response.json();
    },
  });

  // Récupérer les clients
  const { data: clients = [] } = useQuery({
    queryKey: ["/api/clients"],
    queryFn: async () => {
      const response = await fetch('/api/clients');
      if (!response.ok) {
        throw new Error('Failed to fetch clients');
      }
      return response.json();
    },
  });

  // Utiliser availableStatuses (filtrés par projet) au lieu de customStatuses
  const getStatusColor = (status: string) => {
    // Chercher d'abord dans les statuts disponibles (filtrés par projet)
    const statusObj = availableStatuses.find((s: any) => s.name === status);
    if (statusObj) {
      return undefined; // Pas de classe Tailwind, on utilise des styles inline
    }

    // Sinon utiliser la configuration par défaut
    switch (status) {
      case "todo":
        return "bg-gray-500";
      case "in_progress":
        return "bg-blue-500";
      case "done":
        return "bg-green-500";
      default:
        return "bg-gray-500";
    }
  };

  const getStatusLabel = (status: string) => {
    // Chercher d'abord dans les statuts disponibles (filtrés par projet)
    const statusObj = availableStatuses.find((s: any) => s.name === status);
    if (statusObj) {
      return statusObj.name;
    }

    // Sinon utiliser la configuration par défaut
    switch (status) {
      case "todo":
        return "À faire";
      case "in_progress":
        return "En cours";
      case "done":
        return "Terminé";
      default:
        return status;
    }
  };

  const getStatusStyle = (status: string) => {
    const statusObj = availableStatuses.find((s: any) => s.name === status);
    if (statusObj) {
      return {
        backgroundColor: hexToRgba(statusObj.color, 0.1),
        color: statusObj.color,
        borderColor: statusObj.color
      };
    }
    return undefined;
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "bg-red-500";
      case "medium":
        return "bg-orange-500";
      case "low":
        return "bg-green-500";
      default:
        return "bg-gray-500";
    }
  };

  const getPriorityLabel = (priority: string) => {
    switch (priority) {
      case "high":
        return "Haute";
      case "medium":
        return "Moyenne";
      case "low":
        return "Basse";
      default:
        return priority;
    }
  };

  const isOverdue = (dueDate: string) => {
    const now = new Date();
    const due = new Date(dueDate);
    return due < now;
  };

  const getDueDateStyle = (dueDate: string) => {
    return isOverdue(dueDate) ? 'text-red-500 font-medium' : 'text-muted-foreground';
  };

  const updateTaskStatus = async (taskId: number, newStatus: string) => {
    console.log("🔄 updateTaskStatus called:", { taskId, newStatus });
    
    // Mise à jour optimiste du cache - modifier la tâche directement sans recharger
    const updateTaskInCache = (oldData: TaskWithDetails[] | undefined) => {
      if (!oldData) return oldData;
      return oldData.map(task => 
        task.id === taskId ? { ...task, status: newStatus } : task
      );
    };
    
    // Sauvegarder l'état précédent pour rollback
    const previousTasks = queryClient.getQueryData<TaskWithDetails[]>(["/api/projects", projectId, "tasks"]);
    
    // Appliquer la mise à jour optimiste immédiatement
    queryClient.setQueryData(["/api/projects", projectId, "tasks"], updateTaskInCache);
    
    try {
      // Statuts considérés comme "terminés" — marquer completed=true automatiquement
      const TERMINAL_STATUSES = ['done', 'Terminé', 'Compléter', 'Complété', 'Clos', 'Fermé', 'Résolu', 'Archived'];
      const isTerminal = TERMINAL_STATUSES.includes(newStatus);
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus, ...(isTerminal ? { completed: true } : {}) }),
      });

      if (!response.ok) {
        throw new Error('Failed to update task status');
      }

      const result = await response.json();
      console.log("✅ Task status updated successfully", result);
      
      toast({
        title: "Succès",
        description: `Statut mis à jour : ${getStatusLabel(newStatus)}`,
      });

      // Afficher notification pour l'envoi d'email SAV si applicable
      if (result.emailNotification) {
        if (result.emailNotification.sent) {
          toast({
            title: "📧 Email SAV envoyé",
            description: `Notification "${result.emailNotification.type === 'task_taken' ? 'Prise en charge' : 'Clôture'}" envoyée au client`,
          });
        } else if (result.emailNotification.error) {
          // Afficher une notification informative pour les cas normaux
          const errorMessages: Record<string, string> = {
            'Task has no source email or config': 'Tâche non créée depuis un email',
            'Task has no assignee': 'Aucun assigné - email non envoyé',
            'No matching notification type': 'Pas de notification prévue pour ce changement',
            'Notification already sent': 'Email déjà envoyé précédemment',
            'No active template': 'Aucun template email actif configuré',
          };
          
          // Trouver le message correspondant
          let displayMessage = result.emailNotification.error;
          let isInfoMessage = false;
          
          for (const [key, message] of Object.entries(errorMessages)) {
            if (result.emailNotification.error?.includes(key)) {
              displayMessage = message;
              isInfoMessage = true;
              break;
            }
          }
          
          // Afficher notification informative ou d'erreur selon le cas
          if (isInfoMessage) {
            toast({
              title: "ℹ️ Email SAV",
              description: displayMessage,
            });
          } else {
            toast({
              title: "📧 Email SAV non envoyé",
              description: displayMessage,
              variant: "destructive",
            });
          }
        }
      }
    } catch (error) {
      console.error('❌ Error updating task status:', error);
      // Rollback en cas d'erreur
      queryClient.setQueryData(["/api/projects", projectId, "tasks"], previousTasks);
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour le statut",
        variant: "destructive",
      });
    }
  };

  const deleteTask = async (taskId: number, taskTitle: string) => {
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'DELETE',
      });
      
      if (!response.ok) {
        throw new Error('Failed to delete task');
      }
      
      // Invalider les queries pour rafraîchir l'interface
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      
      toast({
        title: "Succès",
        description: `"${taskTitle}" supprimée`,
      });
    } catch (error) {
      console.error('Error deleting task:', error);
      toast({
        title: "Erreur",
        description: "Impossible de supprimer la tâche",
        variant: "destructive",
      });
    }
  };

  const StatusDropdown = ({ task }: { task: TaskWithDetails }) => {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button 
            variant="outline" 
            size="sm" 
            className="h-7 text-xs gap-1 hover:bg-primary/10 hover:border-primary/20 transition-all duration-200 cursor-pointer relative z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`w-2 h-2 rounded-full mr-1 ${getStatusColor(task.status)}`} />
            {getStatusLabel(task.status)}
            <ChevronDown className="w-3 h-3 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {availableStatuses.map((statusObj) => (
            <DropdownMenuItem 
              key={statusObj.name}
              onClick={(e) => {
                e.stopPropagation();
                updateTaskStatus(task.id, statusObj.name);
              }}
              className="cursor-pointer"
            >
              <div className="w-2 h-2 rounded-full mr-2" style={{ backgroundColor: statusObj.color }} />
              {statusObj.name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const handleTaskEdit = (task: TaskWithDetails) => {
    console.log("ProjectDetail - handleTaskEdit called, task:", task);
    setEditingTask(task);
    setIsTaskModalOpen(true);
  };

  const deleteProjectMutation = useMutation({
    mutationFn: (projectId: number) => apiRequest("DELETE", `/api/projects/${projectId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      setLocation("/");
    },
  });

  const handleDeleteProject = () => {
    if (!project || !projectId) return;
    if (confirm(`Êtes-vous sûr de vouloir supprimer le projet "${project.name}" ? Cette action est irréversible et supprimera toutes les tâches associées.`)) {
      deleteProjectMutation.mutate(projectId);
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over || active.id === over.id) return;

    const activeId = parseInt(active.id.toString());
    const overIdString = over.id.toString();
    
    // Check if we're dropping on a dropzone (for reparenting)
    const isDropzoneTarget = overIdString.startsWith('dropzone-');
    const overId = isDropzoneTarget 
      ? parseInt(overIdString.replace('dropzone-', ''))
      : parseInt(overIdString);
    
    // Find the tasks in the current organized tree
    const organizedTasks = organizeTasksAsTree(tasks);
    
    // Flatten all tasks to find active and over tasks
    const flattenTasks = (tasks: any[]): any[] => {
      let flattened: any[] = [];
      tasks.forEach(task => {
        flattened.push(task);
        if (task.subtasks && task.subtasks.length > 0) {
          flattened = flattened.concat(flattenTasks(task.subtasks));
        }
      });
      return flattened;
    };
    
    const allFlatTasks = flattenTasks(organizedTasks);
    const activeTask = allFlatTasks.find(t => t.id === activeId);
    const overTask = allFlatTasks.find(t => t.id === overId);
    
    if (!activeTask || !overTask) return;

    // Prevent a task from becoming its own child or descendant
    const isDescendant = (taskId: number, potentialAncestorId: number): boolean => {
      const task = allFlatTasks.find(t => t.id === taskId);
      if (!task || !task.parentTaskId) return false;
      if (task.parentTaskId === potentialAncestorId) return true;
      return isDescendant(task.parentTaskId, potentialAncestorId);
    };

    if (activeId === overId || isDescendant(overId, activeId)) {
      toast({
        title: "Action impossible",
        description: "Une tâche ne peut pas devenir sa propre sous-tâche ou celle d'un descendant",
        variant: "destructive",
      });
      return;
    }

    try {
      let updateData: any;
      
      if (isDropzoneTarget) {
        // Dropping ON a task = make it a subtask
        updateData = {
          parentTaskId: overId,
          position: 0 // First position in the new parent
        };
        
        toast({
          title: "Succès",
          description: `"${activeTask.title}" est maintenant une sous-tâche de "${overTask.title}"`,
        });
      } else {
        // Normal reordering at same level
        updateData = {
          position: overTask.position,
          parentTaskId: overTask.parentTaskId
        };
        
        toast({
          title: "Succès",
          description: "Tâche réorganisée",
        });
      }

      // Update task via API
      await fetch(`/api/tasks/${activeId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updateData),
      });

      // Refresh tasks
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "tasks"] });
      
    } catch (error) {
      console.error('Error reordering task:', error);
      toast({
        title: "Erreur",
        description: "Impossible de réorganiser la tâche",
        variant: "destructive",
      });
    }
  };

  if (projectLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg text-muted-foreground">Chargement du projet...</div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg text-muted-foreground">Projet non trouvé</div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* En-tête du projet */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Retour
            </Button>
          </Link>
          <div
            className="w-12 h-12 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: project.color }}
          >
            <CheckSquare className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{project.name}</h1>
            {project.description && (
              <p className="text-muted-foreground mt-1">{project.description}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Sélecteur de vue */}
          <div className="flex items-center bg-muted rounded-lg p-1">
            <button
              onClick={() => setViewMode("grid")}
              className={`p-2 rounded-md transition-colors ${
                viewMode === "grid" ? "bg-background shadow-sm" : "hover:bg-background/50"
              }`}
              title="Vue grille"
            >
              <Grid3X3 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`p-2 rounded-md transition-colors ${
                viewMode === "list" ? "bg-background shadow-sm" : "hover:bg-background/50"
              }`}
              title="Vue liste"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode("kanban")}
              className={`p-2 rounded-md transition-colors ${
                viewMode === "kanban" ? "bg-background shadow-sm" : "hover:bg-background/50"
              }`}
              title="Vue Kanban"
            >
              <Kanban className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode("table")}
              className={`p-2 rounded-md transition-colors ${
                viewMode === "table" ? "bg-background shadow-sm" : "hover:bg-background/50"
              }`}
              title="Vue Tableau"
              data-testid="view-table-button"
            >
              <LayoutList className="w-4 h-4" />
            </button>
          </div>
          
          <Button
            variant={hideCompleted ? "outline" : "secondary"}
            size="sm"
            onClick={() => setHideCompleted(!hideCompleted)}
            title={hideCompleted ? "Afficher les tâches terminées" : "Masquer les tâches terminées"}
            className="gap-1.5"
          >
            {hideCompleted ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span className="hidden sm:inline text-xs">
              {hideCompleted
                ? completedTasksList.length > 0
                  ? `${completedTasksList.length} terminée${completedTasksList.length > 1 ? "s" : ""}`
                  : "Terminées"
                : "Masquer terminées"}
            </span>
          </Button>

          <Button 
            variant="outline" 
            size="icon"
            onClick={() => setIsDisplayCustomizeModalOpen(true)}
            title="Personnaliser l'affichage"
            data-testid="customize-display-button"
          >
            <Settings2 className="w-4 h-4" />
          </Button>
          
          <Button onClick={() => setIsTaskModalOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Nouvelle tâche
          </Button>

          <Button 
            variant="outline" 
            onClick={() => setIsImportCSVModalOpen(true)}
            data-testid="import-csv-button"
          >
            <FileUp className="w-4 h-4 mr-2" />
            Importer CSV
          </Button>
          
          <Button 
            variant="outline" 
            onClick={() => setIsProjectModalOpen(true)}
            data-testid="edit-project-button"
          >
            <Settings className="w-4 h-4 mr-2" />
            Modifier
          </Button>
          
          <Button 
            variant="destructive" 
            onClick={handleDeleteProject}
            className="ml-2"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            Supprimer
          </Button>
        </div>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Tâches</CardTitle>
            <CheckSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{Array.isArray(tasks) ? tasks.length : 0}</div>
          </CardContent>
        </Card>

        {availableStatuses.length > 0 ? (
          availableStatuses.slice(0, 3).map((statusObj) => (
            <Card key={statusObj.name}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{statusObj.name}</CardTitle>
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: statusObj.color }} />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {Array.isArray(tasks) ? tasks.filter(t => t.status === statusObj.name).length : 0}
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">À faire</CardTitle>
                <BarChart3 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {Array.isArray(tasks) ? tasks.filter(t => t.status === "todo").length : 0}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">En cours</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {Array.isArray(tasks) ? tasks.filter(t => t.status === "in_progress").length : 0}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Terminées</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {Array.isArray(tasks) ? tasks.filter(t => t.status === "done").length : 0}
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Liste des tâches */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Tâches</h2>
        {tasksLoading ? (
          <div className="text-center py-8">
            <div className="text-muted-foreground">Chargement des tâches...</div>
          </div>
        ) : !Array.isArray(tasks) || tasks.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <CheckSquare className="w-12 h-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">Aucune tâche</h3>
              <p className="text-muted-foreground text-center mb-4">
                Ce projet ne contient aucune tâche. Créez votre première tâche pour commencer.
              </p>
              <Button onClick={() => setIsTaskModalOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Créer une tâche
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Vue Grille (par défaut) */}
            {viewMode === "grid" && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Array.isArray(displayedTasks) && displayedTasks.map((task) => (
                  <Card key={task.id} className="group hover:shadow-lg transition-all duration-200 border-l-4 relative" 
                        style={{ borderLeftColor: task.priority === 'high' ? '#ef4444' : task.priority === 'medium' ? '#f59e0b' : '#10b981' }}>
                    <CardContent className="p-4">
                      {/* Menu d'actions */}
                      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-all duration-200">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              className="hover:bg-gray-100 dark:hover:bg-gray-800 shadow-sm"
                              onClick={(e) => e.stopPropagation()}
                              title="Actions rapides"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {availableStatuses.map((statusObj) => (
                              <DropdownMenuItem 
                                key={statusObj.name}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateTaskStatus(task.id, statusObj.name);
                                }}
                                className="cursor-pointer"
                              >
                                <div className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: statusObj.color }} />
                                {statusObj.name}
                              </DropdownMenuItem>
                            ))}
                            <DropdownMenuItem onClick={(e) => {
                              e.stopPropagation();
                              handleTaskEdit(task);
                            }}>
                              Modifier
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteTask(task.id, task.title);
                              }}
                              className="text-red-600"
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Supprimer
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <h3 className="font-semibold text-sm mb-1 group-hover:text-primary transition-colors cursor-pointer" onClick={() => handleTaskEdit(task)}>
                            {task.title}
                          </h3>
                          {task.client && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2">
                              <Users className="w-3 h-3" />
                              {task.client.company || task.client.name}
                            </div>
                          )}
                        </div>
                        <div className={`w-2 h-2 rounded-full ${getStatusColor(task.status)}`} />
                      </div>
                      
                      {task.description && (
                        <p className="text-xs text-muted-foreground mb-3 line-clamp-2 cursor-pointer" onClick={() => handleTaskEdit(task)}>{task.description}</p>
                      )}
                      
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <StatusDropdown task={task} />
                          <span className="text-xs text-muted-foreground">Menu statut</span>
                        </div>
                        {task.dueDate && (
                          <div className={`flex items-center gap-1 text-xs ${task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'done' && task.status !== 'Terminé' ? 'text-red-500 font-medium' : 'text-muted-foreground'} cursor-pointer`} onClick={() => handleTaskEdit(task)}>
                            <Calendar className="w-3 h-3" />
                            {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'Pas de date'}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            {/* Vue Liste */}
            {viewMode === "list" && (
              <div className="space-y-2">
                <DndContext 
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <TaskTree 
                    tasks={Array.isArray(displayedTasks) ? organizeTasksAsTree(displayedTasks) : []}
                    onEdit={handleTaskEdit}
                    onDelete={deleteTask}
                    onStatusChange={updateTaskStatus}
                    onToggleComplete={toggleTaskComplete}
                    customStatuses={availableStatuses}
                    hexToRgba={hexToRgba}
                    visibleFields={visibleFields}
                  />
                </DndContext>
                {/* Section tâches terminées dépliable */}
                {hideCompleted && completedTasksList.length > 0 && (
                  <div className="mt-4 border-t pt-3">
                    <button
                      onClick={() => setShowCompletedSection(!showCompletedSection)}
                      className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors w-full text-left py-1"
                    >
                      <CheckCheck className="w-4 h-4 text-green-600" />
                      <span className="font-medium">{completedTasksList.length} tâche{completedTasksList.length > 1 ? "s" : ""} terminée{completedTasksList.length > 1 ? "s" : ""}</span>
                      <ChevronDown className={`w-4 h-4 ml-auto transition-transform ${showCompletedSection ? "rotate-180" : ""}`} />
                    </button>
                    {showCompletedSection && (
                      <div className="mt-2 opacity-70">
                        <TaskTree 
                          tasks={organizeTasksAsTree(completedTasksList)}
                          onEdit={handleTaskEdit}
                          onDelete={deleteTask}
                          onStatusChange={updateTaskStatus}
                          onToggleComplete={toggleTaskComplete}
                          customStatuses={availableStatuses}
                          hexToRgba={hexToRgba}
                          visibleFields={visibleFields}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Vue Kanban */}
            {viewMode === "kanban" && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {availableStatuses.map((statusObj) => {
                  const statusName = statusObj.name;
                  const customStyle = statusObj.isDefault ? undefined : {
                    backgroundColor: statusObj.color
                  };
                  
                  return (
                    <div key={statusName} className="space-y-3">
                      <div className="flex items-center gap-2 mb-4">
                        <div 
                          className={statusObj.isDefault ? `w-3 h-3 rounded-full ${getStatusColor(statusName)}` : 'w-3 h-3 rounded-full'}
                          style={customStyle}
                        />
                        <h3 className="font-semibold text-sm">{statusObj.name}</h3>
                        <Badge variant="secondary" className="text-xs">
                          {Array.isArray(displayedTasks) ? displayedTasks.filter(t => t.status === statusName).length : 0}
                        </Badge>
                      </div>
                      
                      <div className="space-y-3 min-h-[200px] bg-muted/30 rounded-lg p-3">
                        {Array.isArray(displayedTasks) && displayedTasks
                          .filter(task => task.status === statusName)
                          .map((task) => (
                            <Card key={task.id} className="group hover:shadow-md transition-all cursor-pointer bg-background relative" 
                                  onClick={() => handleTaskEdit(task)}>
                              {/* Menu d'actions */}
                              <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button 
                                      variant="ghost" 
                                      size="sm"
                                      className="h-6 w-6 p-0"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <MoreVertical className="w-3 h-3" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    {availableStatuses.map((status) => (
                                      <DropdownMenuItem 
                                        key={status.name}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          updateTaskStatus(task.id, status.name);
                                        }}
                                        style={status.isDefault ? undefined : { color: status.color }}
                                      >
                                        {!status.isDefault && (
                                          <div 
                                            className="w-3 h-3 rounded-full mr-2" 
                                            style={{ backgroundColor: status.color }}
                                          />
                                        )}
                                        {status.name}
                                      </DropdownMenuItem>
                                    ))}
                                    <DropdownMenuItem onClick={(e) => {
                                      e.stopPropagation();
                                      handleTaskEdit(task);
                                    }}>
                                      Modifier
                                    </DropdownMenuItem>
                                    <DropdownMenuItem 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        deleteTask(task.id, task.title);
                                      }}
                                      className="text-red-600"
                                    >
                                      <Trash2 className="w-4 h-4 mr-2" />
                                      Supprimer
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                              
                              <CardContent className="p-3">
                                <h4 className="font-medium text-sm mb-2 group-hover:text-primary transition-colors pr-6">
                                  {task.title}
                                </h4>
                                
                                {task.description && (
                                  <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
                                    {task.description}
                                  </p>
                                )}
                                
                                <div className="flex items-center justify-between">
                                  <Badge variant="outline" className={`${getPriorityColor(task.priority)} text-xs`}>
                                    {getPriorityLabel(task.priority)}
                                  </Badge>
                                  
                                  {task.client && (
                                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                      <Users className="w-3 h-3" />
                                      <span className="truncate max-w-20">{task.client.company || task.client.name}</span>
                                    </div>
                                  )}
                                </div>
                                
                                {task.dueDate && (
                                  <div className={`flex items-center gap-1 text-xs mt-2 ${task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'done' && task.status !== 'Terminé' ? 'text-red-500 font-medium' : 'text-muted-foreground'}`}>
                                    <Calendar className="w-3 h-3" />
                                    {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'Pas de date'}
                                  </div>
                                )}
                              </CardContent>
                            </Card>
                          ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Vue Tableau */}
            {viewMode === "table" && (
              <Card>
                {/* Barre d'actions groupées */}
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
                          {availableStatuses.map((statusObj) => (
                            <SelectItem key={statusObj.name} value={statusObj.name}>
                              {statusObj.name}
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
                
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-10">
                            <Checkbox
                              checked={displayedTasks && displayedTasks.length > 0 && selectedTasks.size === displayedTasks.length}
                              onCheckedChange={(checked) => toggleAllTasks(checked === true)}
                            />
                          </TableHead>
                          {visibleFields.includes('title') && <SortableTableHead column="title">Titre</SortableTableHead>}
                          {visibleFields.includes('description') && <SortableTableHead column="description">Description</SortableTableHead>}
                          {visibleFields.includes('project') && <TableHead>Projet</TableHead>}
                          {visibleFields.includes('status') && <SortableTableHead column="status">Statut</SortableTableHead>}
                          {visibleFields.includes('priority') && <SortableTableHead column="priority">Priorité</SortableTableHead>}
                          {visibleFields.includes('startDate') && <SortableTableHead column="startDate">Date de début</SortableTableHead>}
                          {visibleFields.includes('duration') && <SortableTableHead column="duration">Durée</SortableTableHead>}
                          {visibleFields.includes('dueDate') && <SortableTableHead column="dueDate">Date de fin</SortableTableHead>}
                          {visibleFields.includes('deadline') && <SortableTableHead column="deadline">Deadline</SortableTableHead>}
                          {visibleFields.includes('assignee') && <SortableTableHead column="assignee">Assigné à</SortableTableHead>}
                          {visibleFields.includes('client') && <SortableTableHead column="client">Client</SortableTableHead>}
                          {visibleFields.includes('parentTask') && <TableHead>Tâche parent</TableHead>}
                          {visibleFields.includes('labels') && <TableHead>Étiquettes</TableHead>}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {Array.isArray(displayedTasks) && displayedTasks.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={visibleFields.length + 2} className="text-center py-8 text-muted-foreground">
                              {completedTasksList.length > 0 ? `${completedTasksList.length} tâche(s) terminée(s) masquée(s)` : "Aucune tâche dans ce projet"}
                            </TableCell>
                          </TableRow>
                        ) : (
                          Array.isArray(displayedTasks) && displayedTasks.map((task) => {
                            const statusObj = availableStatuses.find((s: any) => s.name === task.status);
                            const customStatusStyle = statusObj && !statusObj.isDefault ? {
                              backgroundColor: hexToRgba(statusObj.color, 0.1),
                              color: statusObj.color,
                              borderColor: statusObj.color
                            } : undefined;

                            return (
                              <TableRow
                                key={task.id}
                                className={`cursor-pointer hover:bg-muted/50 ${selectedTasks.has(task.id) ? 'bg-blue-50 dark:bg-blue-900/20' : ''}`}
                                data-testid={`table-row-task-${task.id}`}
                              >
                                <TableCell className="w-10" onClick={(e) => e.stopPropagation()}>
                                  <Checkbox
                                    checked={selectedTasks.has(task.id)}
                                    onCheckedChange={() => toggleTaskSelection(task.id)}
                                  />
                                </TableCell>
                                {visibleFields.includes('title') && (
                                  <TableCell className="font-medium" onClick={() => handleTaskEdit(task)}>
                                    <span className="text-sm font-medium">{task.title}</span>
                                  </TableCell>
                                )}
                                {visibleFields.includes('description') && (
                                  <TableCell>
                                    <span className="text-xs text-muted-foreground truncate max-w-[200px]">
                                      {task.description || '-'}
                                    </span>
                                  </TableCell>
                                )}
                                {visibleFields.includes('project') && (
                                  <TableCell className="text-sm text-muted-foreground">
                                    {project?.name || '-'}
                                  </TableCell>
                                )}
                                {visibleFields.includes('status') && (
                                  <TableCell>
                                    <Badge 
                                      className={statusObj?.isDefault ? getStatusColor(task.status) : ''}
                                      style={customStatusStyle}
                                    >
                                      {getStatusLabel(task.status)}
                                    </Badge>
                                  </TableCell>
                                )}
                                {visibleFields.includes('priority') && (
                                  <TableCell>
                                    <Badge className={getPriorityColor(task.priority)}>
                                      {getPriorityLabel(task.priority)}
                                    </Badge>
                                  </TableCell>
                                )}
                                {visibleFields.includes('startDate') && (
                                  <TableCell>
                                    {task.startDate ? (
                                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                                        <Calendar className="w-3 h-3" />
                                        {format(new Date(task.startDate), "dd/MM/yyyy HH:mm", { locale: fr })}
                                      </div>
                                    ) : (
                                      <span className="text-sm text-muted-foreground">-</span>
                                    )}
                                  </TableCell>
                                )}
                                {visibleFields.includes('duration') && (
                                  <TableCell>
                                    {task.duration ? (
                                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                                        <Clock className="w-3 h-3" />
                                        {task.duration}h
                                      </div>
                                    ) : (
                                      <span className="text-sm text-muted-foreground">-</span>
                                    )}
                                  </TableCell>
                                )}
                                {visibleFields.includes('dueDate') && (
                                  <TableCell>
                                    {task.dueDate ? (
                                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                                        <Calendar className="w-3 h-3" />
                                        {format(new Date(task.dueDate), "dd/MM/yyyy HH:mm", { locale: fr })}
                                      </div>
                                    ) : (
                                      <span className="text-sm text-muted-foreground">-</span>
                                    )}
                                  </TableCell>
                                )}
                                {visibleFields.includes('deadline') && (
                                  <TableCell>
                                    {task.deadline ? (
                                      <div className={`flex items-center gap-1 text-sm ${task.deadline && new Date(task.deadline) < new Date() && task.status !== 'done' && task.status !== 'Terminé' ? 'text-red-500 font-medium' : 'text-muted-foreground'}`}>
                                        <Calendar className="w-3 h-3" />
                                        {format(new Date(task.deadline), "dd/MM/yyyy HH:mm", { locale: fr })}
                                      </div>
                                    ) : (
                                      <span className="text-sm text-muted-foreground">-</span>
                                    )}
                                  </TableCell>
                                )}
                                {visibleFields.includes('assignee') && (
                                  <TableCell className="text-sm text-muted-foreground">
                                    {task.assignee ? `${task.assignee.firstName} ${task.assignee.lastName}` : '-'}
                                  </TableCell>
                                )}
                                {visibleFields.includes('client') && (
                                  <TableCell className="text-sm text-muted-foreground">
                                    {task.client ? (task.client.company || task.client.name) : '-'}
                                  </TableCell>
                                )}
                                {visibleFields.includes('parentTask') && (
                                  <TableCell className="text-sm text-muted-foreground">
                                    {task.parentTaskId ? (
                                      tasks?.find((t: any) => t.id === task.parentTaskId)?.title || '-'
                                    ) : '-'}
                                  </TableCell>
                                )}
                                {visibleFields.includes('labels') && (
                                  <TableCell>
                                    {task.labels && task.labels.length > 0 ? (
                                      <div className="flex flex-wrap gap-1">
                                        {task.labels.map((label: any, idx: number) => (
                                          <Badge key={idx} variant="outline" className="text-xs">
                                            {label.name || label}
                                          </Badge>
                                        ))}
                                      </div>
                                    ) : (
                                      <span className="text-sm text-muted-foreground">-</span>
                                    )}
                                  </TableCell>
                                )}
                              </TableRow>
                            );
                          })
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>

      {/* Section Suggestions IA */}
      {projectId && (
        <div className="mt-8">
          <WorkflowSuggestions projectId={Number(projectId)} />
        </div>
      )}

      {/* Section commentaires du projet */}
      <div className="mt-8">
        <CommentSection
          entityType="project"
          entityId={Number(projectId!)}
          data-testid="comment-section-project"
        />
      </div>

      {/* Modal de création de tâche */}
      <TaskModal
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false);
          setEditingTask(null);
        }}
        projectId={projectId || undefined}
        spaceId={project?.spaceId || undefined}
        projects={Array.isArray(allProjects) ? allProjects.map(p => ({ id: p.id, name: p.name, description: p.description || '', status: p.status })) : []}
        users={teamMembers}
        task={editingTask}
        clients={clients}
        onTaskCreated={() => {
          setIsTaskModalOpen(false);
        }}
      />

      {/* Modal d'importation CSV */}
      {projectId && (
        <ImportCSVModal
          isOpen={isImportCSVModalOpen}
          onClose={() => setIsImportCSVModalOpen(false)}
          projectId={projectId}
          onImportComplete={() => {
            queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
            queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "tasks"] });
          }}
        />
      )}

      {/* Modal de modification du projet */}
      <ProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        project={project}
        onProjectCreated={() => {
          queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId] });
          queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
          setIsProjectModalOpen(false);
        }}
      />

      {/* Modal de personnalisation de l'affichage */}
      <TaskDisplayCustomizeModal
        isOpen={isDisplayCustomizeModalOpen}
        onClose={() => setIsDisplayCustomizeModalOpen(false)}
        projectId={projectId || undefined}
        viewType={viewMode}
      />
    </div>
  );
}