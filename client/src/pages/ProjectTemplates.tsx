import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Plus, Settings, Play, Edit, Trash2, Clock, Users } from "lucide-react";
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

// Types et schémas
const projectTemplateSchema = z.object({
  name: z.string().min(1, "Le nom est requis"),
  description: z.string().optional(),
  color: z.string().default("#3B82F6"),
  category: z.string().optional(),
  isPublic: z.boolean().default(false),
});

type ProjectTemplateForm = z.infer<typeof projectTemplateSchema>;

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
  createdAt: string;
  updatedAt: string;
}

export default function ProjectTemplates() {
  const [selectedTemplate, setSelectedTemplate] = useState<ProjectTemplate | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ProjectTemplate | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Query pour récupérer les modèles
  const { data: templates = [], isLoading } = useQuery({
    queryKey: ["/api/project-templates"],
    queryFn: () => apiRequest("/api/project-templates"),
  });

  // Query pour récupérer un modèle avec ses tâches
  const { data: templateWithTasks } = useQuery({
    queryKey: ["/api/project-templates", selectedTemplate?.id],
    queryFn: () => apiRequest(`/api/project-templates/${selectedTemplate?.id}`),
    enabled: !!selectedTemplate,
  });

  // Mutation pour créer un modèle
  const createTemplateMutation = useMutation({
    mutationFn: (data: ProjectTemplateForm) => 
      apiRequest("/api/project-templates", "POST", data),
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
    mutationFn: ({ id, ...data }: { id: number } & Partial<ProjectTemplateForm>) =>
      apiRequest(`/api/project-templates/${id}`, "PUT", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/project-templates"] });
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
    mutationFn: (id: number) => apiRequest(`/api/project-templates/${id}`, "DELETE"),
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

  // Form pour créer/modifier un modèle
  const form = useForm<ProjectTemplateForm>({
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
    form.reset({
      name: template.name,
      description: template.description || "",
      color: template.color,
      category: template.category || "",
      isPublic: template.isPublic,
    });
    setIsEditModalOpen(true);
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
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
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
                    control={form.control}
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
                    control={form.control}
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
                    control={form.control}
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Liste des modèles */}
          <div className="lg:col-span-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {templates.map((template: ProjectTemplate) => (
                <Card 
                  key={template.id} 
                  className={`cursor-pointer transition-all hover:shadow-lg ${
                    selectedTemplate?.id === template.id ? "ring-2 ring-blue-500" : ""
                  }`}
                  onClick={() => setSelectedTemplate(template)}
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
          </div>

          {/* Détails du modèle sélectionné */}
          <div className="lg:col-span-1">
            {selectedTemplate ? (
              <Card className="sticky top-6">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <div 
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: selectedTemplate.color }}
                      />
                      {selectedTemplate.name}
                    </CardTitle>
                    <Settings size={20} className="text-gray-400" />
                  </div>
                  {selectedTemplate.category && (
                    <Badge className={getCategoryColor(selectedTemplate.category)}>
                      {selectedTemplate.category}
                    </Badge>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-gray-600">
                    {selectedTemplate.description || "Aucune description"}
                  </p>
                  
                  <Separator />
                  
                  {templateWithTasks?.tasks && (
                    <>
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium flex items-center gap-2">
                          <Clock size={16} />
                          Tâches ({templateWithTasks.tasks.length})
                        </h4>
                        <span className="text-sm text-gray-500">
                          {calculateTotalDuration(templateWithTasks.tasks)}h total
                        </span>
                      </div>
                      
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {templateWithTasks.tasks.map((task: TemplateTask) => (
                          <div key={task.id} className="p-2 bg-gray-50 rounded-lg">
                            <div className="flex justify-between items-start">
                              <h5 className="font-medium text-sm">{task.title}</h5>
                              <Badge variant="outline" className="text-xs">
                                {task.priority}
                              </Badge>
                            </div>
                            <p className="text-xs text-gray-600 mt-1">
                              {task.description}
                            </p>
                            <div className="flex justify-between items-center mt-2 text-xs text-gray-500">
                              <span>J+{task.daysFromStart}</span>
                              {task.duration && <span>{task.duration}h</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                  
                  <Separator />
                  
                  <div className="space-y-2">
                    <Button 
                      className="w-full flex items-center gap-2"
                      onClick={() => {
                        // TODO: Implémenter le déploiement
                        toast({ title: "Déploiement bientôt disponible !" });
                      }}
                    >
                      <Play size={16} />
                      Déployer ce modèle
                    </Button>
                    <Button 
                      variant="outline" 
                      className="w-full flex items-center gap-2"
                      onClick={() => handleEdit(selectedTemplate)}
                    >
                      <Edit size={16} />
                      Modifier
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="text-center p-8">
                  <Users className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                    Sélectionnez un modèle
                  </h3>
                  <p className="text-gray-500">
                    Cliquez sur un modèle pour voir ses détails et tâches
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {/* Modal d'édition */}
        <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Modifier le modèle</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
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
                  control={form.control}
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
                  control={form.control}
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
                  control={form.control}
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
      </div>
    </div>
  );
}