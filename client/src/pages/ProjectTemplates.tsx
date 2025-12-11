import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Plus, Settings, Play, Edit, Trash2, Clock, Users, List, ChevronRight, Upload } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { ImportTemplateCSVModal } from "@/components/ImportTemplateCSVModal";

// Component for displaying tasks in a tree structure with subtasks
const TaskTree = ({ tasks, onEdit, onDelete, onCreateSubtask, level = 0 }: {
  tasks: any[];
  onEdit: (task: any) => void;
  onDelete: (task: any) => void;
  onCreateSubtask: (task: any) => void;
  level?: number;
}) => {
  return (
    <>
      {tasks.map((task) => (
        <div key={task.id} className={`${level > 0 ? 'ml-4 border-l-2 border-gray-200 pl-2' : ''}`}>
          <div className="p-2 bg-gray-50 rounded-lg group hover:bg-gray-100 transition-colors">
            <div className="flex justify-between items-start">
              <h5 className="font-medium text-sm">{task.title}</h5>
              <div className="flex items-center gap-1">
                <Badge variant="outline" className="text-xs">
                  {task.priority}
                </Badge>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onCreateSubtask(task)}
                  className="opacity-0 group-hover:opacity-100 h-6 w-6 p-0"
                  title="Ajouter une sous-tâche"
                >
                  <Plus size={12} />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onEdit(task)}
                  className="opacity-0 group-hover:opacity-100 h-6 w-6 p-0"
                >
                  <Edit size={12} />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onDelete(task)}
                  className="opacity-0 group-hover:opacity-100 h-6 w-6 p-0 text-red-600 hover:text-red-800"
                >
                  <Trash2 size={12} />
                </Button>
              </div>
            </div>
            {task.description && (
              <p className="text-xs text-gray-600 mt-1">{task.description}</p>
            )}
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="outline" className="text-xs">
                {task.status}
              </Badge>
              {task.duration && (
                <span className={`text-xs ${task.subtasks && task.subtasks.length > 0 ? 'text-orange-600 font-medium' : 'text-gray-500'}`}>
                  {task.duration}h
                  {task.subtasks && task.subtasks.length > 0 && (
                    <span className="ml-1" title="Durée calculée automatiquement">📊</span>
                  )}
                </span>
              )}
            </div>
          </div>
          {task.subtasks && task.subtasks.length > 0 && (
            <div className="mt-2 space-y-2">
              <TaskTree 
                tasks={task.subtasks} 
                onEdit={onEdit} 
                onDelete={onDelete} 
                onCreateSubtask={onCreateSubtask}
                level={level + 1}
              />
            </div>
          )}
        </div>
      ))}
    </>
  );
};

// Types et schémas
const projectTemplateSchema = z.object({
  name: z.string().min(1, "Le nom est requis"),
  description: z.string().optional(),
  color: z.string().default("#3B82F6"),
  category: z.string().optional(),
  isPublic: z.boolean().default(false),
});

const templateTaskSchema = z.object({
  title: z.string().min(1, "Le titre est requis"),
  description: z.string().optional(),
  status: z.string().default("todo"),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  duration: z.number().min(0).optional(),
  assigneeRole: z.string().optional(),
  daysFromStart: z.number().min(0).default(0),
  position: z.number().min(0).default(0),
  parentId: z.number().optional(),
});

const deployProjectSchema = z.object({
  name: z.string().min(1, "Le nom du projet est requis"),
  spaceId: z.string().min(1, "L'espace est requis"),
  clientId: z.string().optional(),
  startDate: z.string().min(1, "La date de début est requise"),
});

type ProjectTemplateForm = z.infer<typeof projectTemplateSchema>;
type TemplateTaskForm = z.infer<typeof templateTaskSchema>;
type DeployProjectForm = z.infer<typeof deployProjectSchema>;

interface ProjectTemplate {
  id: number;
  name: string;
  description?: string;
  color: string;
  category?: string;
  ownerId: string;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  tasks?: TemplateTask[];
}

interface TemplateTask {
  id: number;
  templateId: number;
  title: string;
  description?: string;
  status: string;
  priority: string;
  position: number;
  duration?: number;
  assigneeRole?: string;
  daysFromStart: number;
  parentId?: number;
  createdAt: string;
  updatedAt: string;
}

// Fonction pour organiser les tâches en arborescence
const organizeTasksAsTree = (tasks: TemplateTask[]) => {
  const taskMap = new Map();
  const rootTasks: any[] = [];

  // Première passe : créer la map des tâches
  tasks.forEach(task => {
    taskMap.set(task.id, { ...task, subtasks: [] });
  });

  // Deuxième passe : construire la hiérarchie
  tasks.forEach(task => {
    const taskWithSubtasks = taskMap.get(task.id);
    if (task.parentId) {
      const parent = taskMap.get(task.parentId);
      if (parent) {
        parent.subtasks.push(taskWithSubtasks);
      }
    } else {
      rootTasks.push(taskWithSubtasks);
    }
  });

  return rootTasks;
};

export default function ProjectTemplates() {
  const [selectedTemplate, setSelectedTemplate] = useState<ProjectTemplate | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ProjectTemplate | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TemplateTask | null>(null);
  const [showTasksManager, setShowTasksManager] = useState(false);
  const [isDeployModalOpen, setIsDeployModalOpen] = useState(false);
  const [parentTaskForSubtask, setParentTaskForSubtask] = useState<TemplateTask | null>(null);
  const [isTemplateDetailModalOpen, setIsTemplateDetailModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isImportCSVModalOpen, setIsImportCSVModalOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Query pour récupérer les modèles
  const { data: templates = [], isLoading } = useQuery<ProjectTemplate[]>({
    queryKey: ["/api/project-templates"],
  });

  const { data: spaces } = useQuery({
    queryKey: ['/api/spaces'],
  });

  const { data: clients } = useQuery({
    queryKey: ['/api/clients'],
  });

  // Query pour récupérer un modèle avec ses tâches
  const { data: templateWithTasks } = useQuery({
    queryKey: ["/api/project-templates", selectedTemplate?.id],
    queryFn: () => selectedTemplate ? fetch(`/api/project-templates/${selectedTemplate.id}`, { credentials: 'include' }).then(res => res.json()) : null,
    enabled: !!selectedTemplate,
  });

  // Query pour récupérer les tâches d'un modèle
  const { data: templateTasks = [] } = useQuery({
    queryKey: ["/api/project-templates", selectedTemplate?.id, "tasks"],
    queryFn: () => selectedTemplate ? fetch(`/api/project-templates/${selectedTemplate.id}/tasks`, { credentials: 'include' }).then(res => res.json()) : [],
    enabled: !!selectedTemplate && showTasksManager,
  });

  // Mutation pour créer un modèle
  const createTemplateMutation = useMutation({
    mutationFn: (data: ProjectTemplateForm) => 
      apiRequest("POST", "/api/project-templates", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/project-templates"] });
      setIsCreateModalOpen(false);
      toast({ title: "Modèle créé avec succès" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la création du modèle", variant: "destructive" });
    },
  });

  // Mutation pour modifier un modèle
  const updateTemplateMutation = useMutation({
    mutationFn: async ({ id, ...data }: { id: number } & Partial<ProjectTemplateForm>) => {
      const response = await apiRequest("PUT", `/api/project-templates/${id}`, data);
      return response.json();
    },
    onSuccess: (updatedTemplate) => {
      queryClient.invalidateQueries({ queryKey: ["/api/project-templates"] });
      // Mettre à jour le selectedTemplate si c'est le même
      if (selectedTemplate && selectedTemplate.id === updatedTemplate.id) {
        setSelectedTemplate(updatedTemplate);
      }
      setIsEditModalOpen(false);
      setEditingTemplate(null);
      toast({ title: "Modèle modifié avec succès" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la modification du modèle", variant: "destructive" });
    },
  });

  // Mutation pour supprimer un modèle
  const deleteTemplateMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/project-templates/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/project-templates"] });
      if (selectedTemplate) {
        setSelectedTemplate(null);
      }
      toast({ title: "Modèle supprimé avec succès" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la suppression du modèle", variant: "destructive" });
    },
  });

  // Mutations pour les tâches de modèle
  const createTaskMutation = useMutation({
    mutationFn: (data: TemplateTaskForm & { templateId: number }) => 
      apiRequest("POST", `/api/project-templates/${data.templateId}/tasks`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/project-templates"] });
      queryClient.invalidateQueries({ queryKey: ["/api/project-templates", selectedTemplate?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/project-templates", selectedTemplate?.id, "tasks"] });
      setIsTaskModalOpen(false);
      setEditingTask(null);
      resetTaskForm();
      toast({ title: "Tâche créée avec succès" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la création de la tâche", variant: "destructive" });
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: ({ id, ...data }: { id: number } & Partial<TemplateTaskForm>) =>
      apiRequest("PUT", `/api/template-tasks/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/project-templates"] });
      queryClient.invalidateQueries({ queryKey: ["/api/project-templates", selectedTemplate?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/project-templates", selectedTemplate?.id, "tasks"] });
      setIsTaskModalOpen(false);
      setEditingTask(null);
      resetTaskForm();
      toast({ title: "Tâche modifiée avec succès" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la modification de la tâche", variant: "destructive" });
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/template-tasks/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/project-templates"] });
      queryClient.invalidateQueries({ queryKey: ["/api/project-templates", selectedTemplate?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/project-templates", selectedTemplate?.id, "tasks"] });
      toast({ title: "Tâche supprimée avec succès" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la suppression de la tâche", variant: "destructive" });
    },
  });

  const deployMutation = useMutation({
    mutationFn: (data: { templateId: number; projectData: DeployProjectForm }) => 
      apiRequest("POST", `/api/project-templates/${data.templateId}/deploy`, {
        name: data.projectData.name,
        spaceId: data.projectData.spaceId,
        clientId: data.projectData.clientId === "none" ? undefined : data.projectData.clientId,
        startDate: data.projectData.startDate,
      }),
    onSuccess: (project: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      setIsDeployModalOpen(false);
      deployForm.reset();
      toast({
        title: "Projet déployé",
        description: `Le projet "${project.name}" a été créé avec succès à partir du modèle`,
      });
    },
    onError: (error: any) => {
      console.error("Erreur lors du déploiement :", error);
      toast({
        title: "Erreur",
        description: "Impossible de déployer le modèle",
        variant: "destructive",
      });
    },
  });

  // Form pour créer/modifier une tâche
  const taskForm = useForm<TemplateTaskForm>({
    resolver: zodResolver(templateTaskSchema),
    defaultValues: {
      title: "",
      description: "",
      status: "todo",
      priority: "medium",
      duration: 0,
      assigneeRole: "",
      daysFromStart: 0,
      position: 0,
    },
  });

  const deployForm = useForm<DeployProjectForm>({
    resolver: zodResolver(deployProjectSchema),
    defaultValues: {
      name: "",
      spaceId: "",
      clientId: "",
      startDate: new Date().toISOString().split('T')[0], // Date du jour par défaut
    },
  });

  // Form pour les modèles (renommé pour éviter la confusion)
  const templateForm = useForm<ProjectTemplateForm>({
    resolver: zodResolver(projectTemplateSchema),
    defaultValues: {
      name: "",
      description: "",
      color: "#3B82F6",
      category: "",
      isPublic: false,
    },
  });

  const onSubmit = (data: ProjectTemplateForm) => {
    if (editingTemplate) {
      updateTemplateMutation.mutate({ id: editingTemplate.id, ...data });
    } else {
      createTemplateMutation.mutate(data);
    }
  };

  const handleEdit = (template: ProjectTemplate) => {
    setEditingTemplate(template);
    templateForm.reset({
      name: template.name,
      description: template.description || "",
      color: template.color,
      category: template.category || "",
      isPublic: template.isPublic,
    });
    setIsEditModalOpen(true);
  };

  const handleEditTask = (task: TemplateTask) => {
    setEditingTask(task);
    taskForm.reset({
      title: task.title,
      description: task.description || "",
      status: task.status,
      priority: task.priority as "low" | "medium" | "high",
      duration: task.duration || 0,
      assigneeRole: task.assigneeRole || "",
      daysFromStart: task.daysFromStart,
      position: task.position,
    });
    setIsTaskModalOpen(true);
  };

  const onDeploySubmit = async (data: DeployProjectForm) => {
    if (!selectedTemplate) return;

    try {
      await deployMutation.mutateAsync({
        templateId: selectedTemplate.id,
        projectData: data,
      });
    } catch (error) {
      console.error("Erreur lors du déploiement:", error);
    }
  };

  const handleCreateTask = (parentTask?: TemplateTask) => {
    setEditingTask(null);
    setParentTaskForSubtask(parentTask || null);
    taskForm.reset({
      title: "",
      description: "",
      status: "todo",
      priority: "medium",
      duration: 0,
      assigneeRole: "",
      daysFromStart: 0,
      position: templateTasks.length,
      parentId: parentTask?.id,
    });
    setIsTaskModalOpen(true);
  };

  const onTaskSubmit = (data: TemplateTaskForm) => {
    if (editingTask) {
      updateTaskMutation.mutate({ id: editingTask.id, ...data });
    } else if (selectedTemplate) {
      createTaskMutation.mutate({ ...data, templateId: selectedTemplate.id });
    }
  };

  const resetForm = () => {
    templateForm.reset({
      name: "",
      description: "",
      color: "#3B82F6",
      category: "",
      isPublic: false,
    });
    setEditingTemplate(null);
  };

  const resetTaskForm = () => {
    taskForm.reset({
      title: "",
      description: "",
      status: "todo",
      priority: "medium",
      duration: 0,
      assigneeRole: "",
      daysFromStart: 0,
      position: 0,
    });
    setEditingTask(null);
  };

  const handleDelete = (template: ProjectTemplate) => {
    if (confirm(`Êtes-vous sûr de vouloir supprimer le modèle "${template.name}" ?`)) {
      deleteTemplateMutation.mutate(template.id);
    }
  };

  const calculateTotalDuration = (tasks: TemplateTask[]) => {
    return tasks.reduce((total, task) => total + (task.duration || 0), 0);
  };

  const getCategoryColor = (category?: string) => {
    switch (category?.toLowerCase()) {
      case "développement web":
        return "bg-blue-100 text-blue-800";
      case "design & ux":
        return "bg-orange-100 text-orange-800";
      case "développement mobile":
        return "bg-green-100 text-green-800";
      case "marketing digital":
        return "bg-purple-100 text-purple-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  // Extraire les catégories uniques des templates
  const uniqueCategories = Array.from(
    new Set(templates.map((t: ProjectTemplate) => t.category).filter(Boolean))
  ).sort();

  // Filtrer les templates selon la catégorie sélectionnée
  const filteredTemplates = selectedCategory
    ? templates.filter((t: ProjectTemplate) => t.category === selectedCategory)
    : templates;

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-48 bg-gray-200 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="p-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
              Modèles de Projets
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mt-2">
              Créez et gérez des modèles réutilisables pour standardiser vos processus de projet
            </p>
          </div>
          
          <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
            <DialogTrigger asChild>
              <Button className="flex items-center gap-2">
                <Plus size={20} />
                Nouveau Modèle
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Créer un nouveau modèle</DialogTitle>
              </DialogHeader>
              <Form {...templateForm}>
                <form onSubmit={templateForm.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={templateForm.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nom du modèle</FormLabel>
                        <FormControl>
                          <Input placeholder="Ex: Création Site Web" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={templateForm.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Décrivez ce modèle de projet..." 
                            {...field} 
                            value={field.value || ""} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={templateForm.control}
                    name="category"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Catégorie</FormLabel>
                        <FormControl>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <SelectTrigger>
                              <SelectValue placeholder="Sélectionner une catégorie" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Développement Web">Développement Web</SelectItem>
                              <SelectItem value="Design & UX">Design & UX</SelectItem>
                              <SelectItem value="Développement Mobile">Développement Mobile</SelectItem>
                              <SelectItem value="Marketing Digital">Marketing Digital</SelectItem>
                              <SelectItem value="Consulting">Consulting</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={templateForm.control}
                    name="color"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Couleur</FormLabel>
                        <FormControl>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              {...field}
                              className="w-12 h-8 rounded border"
                            />
                            <Input {...field} placeholder="#3B82F6" />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <div className="flex justify-end gap-3 pt-4">
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={() => setIsCreateModalOpen(false)}
                    >
                      Annuler
                    </Button>
                    <Button 
                      type="submit" 
                      disabled={createTemplateMutation.isPending}
                    >
                      {createTemplateMutation.isPending ? "Création..." : "Créer"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Filtres par catégorie */}
        {uniqueCategories.length > 0 && (
          <div className="mb-6">
            <div className="flex flex-wrap gap-2">
              <Button
                variant={selectedCategory === null ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedCategory(null)}
                data-testid="filter-all"
              >
                Tous ({templates.length})
              </Button>
              {uniqueCategories.map((category) => (
                <Button
                  key={category}
                  variant={selectedCategory === category ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedCategory(category as string)}
                  data-testid={`filter-${category}`}
                >
                  {category} ({templates.filter((t: ProjectTemplate) => t.category === category).length})
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* Liste des modèles */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {(filteredTemplates as ProjectTemplate[]).map((template: ProjectTemplate) => (
            <Card 
              key={template.id} 
              className="cursor-pointer transition-all hover:shadow-lg"
              onClick={() => {
                setSelectedTemplate(template);
                setIsTemplateDetailModalOpen(true);
              }}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div 
                      className="w-4 h-4 rounded-full flex-shrink-0"
                      style={{ backgroundColor: template.color }}
                    />
                    <CardTitle className="text-lg">{template.name}</CardTitle>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEdit(template);
                      }}
                    >
                      <Edit size={16} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(template);
                      }}
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </div>
                {template.category && (
                  <Badge className={getCategoryColor(template.category)}>
                    {template.category}
                  </Badge>
                )}
              </CardHeader>
              <CardContent>
                <CardDescription className="text-sm mb-3">
                  {template.description || "Aucune description"}
                </CardDescription>
                <div className="flex items-center justify-between text-sm text-gray-500">
                  <span>{template.isPublic ? "Public" : "Privé"}</span>
                  <span>ID: {template.id}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Modale des détails du modèle */}
        <Dialog open={isTemplateDetailModalOpen} onOpenChange={setIsTemplateDetailModalOpen}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {selectedTemplate && (
                  <>
                    <div 
                      className="w-4 h-4 rounded-full"
                      style={{ backgroundColor: selectedTemplate.color }}
                    />
                    {selectedTemplate.name}
                  </>
                )}
              </DialogTitle>
            </DialogHeader>
            
            {selectedTemplate && (
              <div className="space-y-6">
                {/* Informations du modèle */}
                <div className="space-y-4">
                  {selectedTemplate.category && (
                    <Badge className={getCategoryColor(selectedTemplate.category)}>
                      {selectedTemplate.category}
                    </Badge>
                  )}
                  <p className="text-sm text-gray-600">
                    {selectedTemplate.description || "Aucune description"}
                  </p>
                </div>
                
                <Separator />
                
                {/* Section des tâches */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium flex items-center gap-2">
                      <Clock size={16} />
                      Tâches ({templateWithTasks?.tasks?.length || 0})
                    </h4>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="default"
                        onClick={() => setIsDeployModalOpen(true)}
                        className="text-xs h-7 bg-green-600 hover:bg-green-700"
                      >
                        <Play size={12} className="mr-1" />
                        Déployer
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleCreateTask()}
                        className="text-xs h-7"
                        data-testid="button-add-template-task"
                      >
                        <Plus size={12} className="mr-1" />
                        Ajouter
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setIsImportCSVModalOpen(true)}
                        className="text-xs h-7"
                        data-testid="button-import-csv"
                      >
                        <Upload size={12} className="mr-1" />
                        Importer CSV
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setShowTasksManager(!showTasksManager)}
                        className="text-xs h-7"
                      >
                        <List size={12} className="mr-1" />
                        {showTasksManager ? "Aperçu" : "Gérer"}
                      </Button>
                    </div>
                  </div>

                  {!showTasksManager ? (
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {templateWithTasks?.tasks?.length > 0 ? (
                        <TaskTree 
                          tasks={organizeTasksAsTree(templateWithTasks.tasks)} 
                          onEdit={handleEditTask} 
                          onDelete={(task) => {
                            deleteTaskMutation.mutate(task.id);
                          }} 
                          onCreateSubtask={handleCreateTask} 
                        />
                      ) : (
                        <p className="text-sm text-gray-500 text-center py-8">
                          Aucune tâche dans ce modèle
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      <div className="text-xs text-gray-500 mb-2 font-medium">
                        Total : {calculateTotalDuration(templateWithTasks?.tasks || [])}h
                      </div>
                      {(templateTasks && templateTasks.length > 0 ? templateTasks : templateWithTasks?.tasks || []).length > 0 ? (
                        <TaskTree 
                          tasks={organizeTasksAsTree(templateTasks && templateTasks.length > 0 ? templateTasks : templateWithTasks?.tasks || [])} 
                          onEdit={handleEditTask} 
                          onDelete={(task) => {
                            deleteTaskMutation.mutate(task.id);
                          }} 
                          onCreateSubtask={handleCreateTask} 
                        />
                      ) : (
                        <p className="text-sm text-gray-500 text-center py-8">
                          Aucune tâche dans ce modèle
                        </p>
                      )}
                    </div>
                  )}
                </div>
                
                <Separator />
                
                {/* Actions */}
                <div className="flex items-center gap-3">
                  <Button 
                    className="flex items-center gap-2"
                    onClick={() => setIsDeployModalOpen(true)}
                  >
                    <Play size={16} />
                    Déployer ce modèle
                  </Button>
                  <Button 
                    variant="outline" 
                    className="flex items-center gap-2"
                    onClick={() => handleEdit(selectedTemplate)}
                  >
                    <Edit size={16} />
                    Modifier
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Modal d'édition */}
        <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Modifier le modèle</DialogTitle>
            </DialogHeader>
            <Form {...templateForm}>
              <form onSubmit={templateForm.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={templateForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom du modèle</FormLabel>
                      <FormControl>
                        <Input placeholder="Ex: Création Site Web" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={templateForm.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Décrivez ce modèle de projet..." 
                          {...field} 
                          value={field.value || ""} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={templateForm.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Catégorie</FormLabel>
                      <FormControl>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner une catégorie" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Développement Web">Développement Web</SelectItem>
                            <SelectItem value="Design & UX">Design & UX</SelectItem>
                            <SelectItem value="Développement Mobile">Développement Mobile</SelectItem>
                            <SelectItem value="Marketing Digital">Marketing Digital</SelectItem>
                            <SelectItem value="Consulting">Consulting</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={templateForm.control}
                  name="color"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Couleur</FormLabel>
                      <FormControl>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            {...field}
                            className="w-12 h-8 rounded border"
                          />
                          <Input {...field} placeholder="#3B82F6" />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="flex justify-end gap-3 pt-4">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => {
                      setIsEditModalOpen(false);
                      setEditingTemplate(null);
                    }}
                  >
                    Annuler
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={updateTemplateMutation.isPending}
                  >
                    {updateTemplateMutation.isPending ? "Modification..." : "Modifier"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        {/* Modal de gestion des tâches */}
        <Dialog open={isTaskModalOpen} onOpenChange={setIsTaskModalOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {editingTask ? "Modifier la tâche" : parentTaskForSubtask ? `Créer une sous-tâche de "${parentTaskForSubtask.title}"` : "Créer une tâche"}
              </DialogTitle>
            </DialogHeader>
            <Form {...taskForm}>
              <form onSubmit={taskForm.handleSubmit(onTaskSubmit)} className="space-y-4">
                <FormField
                  control={taskForm.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Titre de la tâche</FormLabel>
                      <FormControl>
                        <Input placeholder="Ex: Analyse des besoins client" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={taskForm.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Décrivez cette tâche..." 
                          {...field} 
                          value={field.value || ""} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={taskForm.control}
                    name="priority"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Priorité</FormLabel>
                        <FormControl>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <SelectTrigger>
                              <SelectValue placeholder="Priorité" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="low">Basse</SelectItem>
                              <SelectItem value="medium">Moyenne</SelectItem>
                              <SelectItem value="high">Haute</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={taskForm.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Statut</FormLabel>
                        <FormControl>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <SelectTrigger>
                              <SelectValue placeholder="Statut" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="todo">À faire</SelectItem>
                              <SelectItem value="in_progress">En cours</SelectItem>
                              <SelectItem value="completed">Terminé</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={taskForm.control}
                    name="duration"
                    render={({ field }) => {
                      // Vérifie si la tâche en cours d'édition a des sous-tâches
                      const hasSubtasks = editingTask && templateWithTasks?.tasks?.some((task: any) => task.parentId === editingTask.id);
                      
                      return (
                        <FormItem>
                          <FormLabel>
                            Durée (heures)
                            {hasSubtasks && (
                              <span className="text-xs text-orange-600 ml-2">
                                (Calculée automatiquement)
                              </span>
                            )}
                          </FormLabel>
                          <FormControl>
                            <Input 
                              type="number" 
                              placeholder="0" 
                              {...field} 
                              onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                              value={field.value || ""} 
                              disabled={hasSubtasks}
                              className={hasSubtasks ? "bg-gray-100 cursor-not-allowed" : ""}
                            />
                          </FormControl>
                          {hasSubtasks && (
                            <p className="text-xs text-gray-500">
                              La durée est calculée automatiquement en fonction des sous-tâches
                            </p>
                          )}
                          <FormMessage />
                        </FormItem>
                      );
                    }}
                  />

                  <FormField
                    control={taskForm.control}
                    name="daysFromStart"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Jour de début (J+)</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            placeholder="0" 
                            {...field} 
                            onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                            value={field.value || ""} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={taskForm.control}
                  name="assigneeRole"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Rôle assigné</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="Ex: Développeur, Designer, Chef de projet" 
                          {...field} 
                          value={field.value || ""} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={taskForm.control}
                  name="parentId"
                  render={({ field }) => {
                    // Filtrer les tâches disponibles comme parent (exclure la tâche en cours d'édition et ses enfants)
                    const availableParentTasks = templateTasks.filter((task: TemplateTask) => {
                      if (editingTask && task.id === editingTask.id) return false;
                      if (editingTask && task.parentId === editingTask.id) return false;
                      return true;
                    });

                    return (
                      <FormItem>
                        <FormLabel>Tâche parente (optionnel)</FormLabel>
                        <FormControl>
                          <Select 
                            onValueChange={(value) => field.onChange(value === "none" ? undefined : parseInt(value))} 
                            value={field.value?.toString() || "none"}
                            disabled={!!parentTaskForSubtask}
                          >
                            <SelectTrigger data-testid="parent-task-select">
                              <SelectValue placeholder="Aucune (tâche racine)" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">Aucune (tâche racine)</SelectItem>
                              {availableParentTasks.map((task: TemplateTask) => (
                                <SelectItem key={task.id} value={task.id.toString()}>
                                  {task.title}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormControl>
                        {parentTaskForSubtask && (
                          <p className="text-xs text-gray-500">
                            Cette tâche sera une sous-tâche de "{parentTaskForSubtask.title}"
                          </p>
                        )}
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />
                
                <div className="flex justify-end gap-3 pt-4">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => {
                      setIsTaskModalOpen(false);
                      setEditingTask(null);
                      resetTaskForm();
                    }}
                  >
                    Annuler
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={createTaskMutation.isPending || updateTaskMutation.isPending}
                  >
                    {(createTaskMutation.isPending || updateTaskMutation.isPending) 
                      ? (editingTask ? "Modification..." : "Création...") 
                      : (editingTask ? "Modifier" : "Créer")}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        {/* Modal de déploiement */}
        <Dialog open={isDeployModalOpen} onOpenChange={setIsDeployModalOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                Déployer le modèle "{selectedTemplate?.name}"
              </DialogTitle>
            </DialogHeader>
            <Form {...deployForm}>
              <form onSubmit={deployForm.handleSubmit(onDeploySubmit)} className="space-y-4">
                <FormField
                  control={deployForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom du projet</FormLabel>
                      <FormControl>
                        <Input placeholder="Mon nouveau projet" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={deployForm.control}
                  name="spaceId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Espace</FormLabel>
                      <FormControl>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner un espace" />
                          </SelectTrigger>
                          <SelectContent>
                            {(spaces as any[] || []).map((space: any) => (
                              <SelectItem key={space.id} value={space.id.toString()}>
                                {space.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={deployForm.control}
                  name="clientId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Client (optionnel)</FormLabel>
                      <FormControl>
                        <Select onValueChange={field.onChange} value={field.value || "none"}>
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner un client" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Aucun client</SelectItem>
                            {(clients as any[] || []).map((client: any) => (
                              <SelectItem key={client.id} value={client.id.toString()}>
                                {client.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={deployForm.control}
                  name="startDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date de début du projet</FormLabel>
                      <FormControl>
                        <Input 
                          type="date" 
                          {...field}
                          className="w-full"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsDeployModalOpen(false);
                      deployForm.reset();
                    }}
                  >
                    Annuler
                  </Button>
                  <Button
                    type="submit"
                    disabled={deployMutation.isPending}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    {deployMutation.isPending ? "Déploiement..." : "Déployer"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        {/* Import CSV Modal */}
        {selectedTemplate && (
          <ImportTemplateCSVModal
            isOpen={isImportCSVModalOpen}
            onClose={() => setIsImportCSVModalOpen(false)}
            templateId={selectedTemplate.id}
            onImportComplete={() => {
              queryClient.invalidateQueries({ queryKey: ["/api/project-templates", selectedTemplate.id] });
              queryClient.invalidateQueries({ queryKey: ["/api/project-templates", selectedTemplate.id, "tasks"] });
            }}
          />
        )}
      </div>
    </div>
  );
}