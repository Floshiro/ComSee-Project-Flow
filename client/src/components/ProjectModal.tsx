import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { X } from "lucide-react";
import type { Project, InsertProject, Space } from "@shared/schema";

interface ProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProjectCreated?: (project: Project) => void;
  project?: Project; // Pour l'édition
  spaceId?: number; // Espace pré-sélectionné
}

export function ProjectModal({ isOpen, onClose, onProjectCreated, project, spaceId }: ProjectModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  console.log("ProjectModal - spaceId:", spaceId, "isOpen:", isOpen, "project:", project);
  
  const [formData, setFormData] = useState({
    name: project?.name || "",
    description: project?.description || "",
    status: project?.status || "active",
    color: project?.color || "#3B82F6",
    spaceId: project?.spaceId?.toString() || spaceId?.toString() || "",
    templateId: ""
  });

  const [selectedTemplate, setSelectedTemplate] = useState<any>(null);

  // Récupérer les espaces pour la sélection
  const { data: spaces = [] } = useQuery<Space[]>({
    queryKey: ["/api/spaces"],
  });

  // Récupérer les modèles de projets pour la sélection (seulement lors de la création)
  const { data: templates = [] } = useQuery({
    queryKey: ["/api/project-templates"],
    enabled: !project, // Seulement lors de la création, pas de l'édition
  });

  // Mise à jour automatique du spaceId si fourni
  useEffect(() => {
    if (spaceId && !project && isOpen) {
      console.log("Setting spaceId automatically:", spaceId);
      setFormData(prev => ({
        ...prev,
        spaceId: spaceId.toString()
      }));
    }
  }, [spaceId, project, isOpen]);

  // Mise à jour automatique des champs selon le modèle sélectionné
  useEffect(() => {
    if (selectedTemplate && !project) {
      setFormData(prev => ({
        ...prev,
        description: selectedTemplate.description || "",
        color: selectedTemplate.color || "#3B82F6",
      }));
    }
  }, [selectedTemplate, project]);

  const handleTemplateChange = (templateId: string) => {
    const template = templates.find((t: any) => t.id.toString() === templateId);
    setSelectedTemplate(template || null);
    setFormData(prev => ({
      ...prev,
      templateId: templateId
    }));
  };

  const createProjectMutation = useMutation({
    mutationFn: async (data: InsertProject) => {
      const response = await apiRequest("POST", "/api/projects", data);
      return await response.json();
    },
    onSuccess: (newProject: Project) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      onProjectCreated?.(newProject);
      setFormData({
        name: "",
        description: "",
        status: "active",
        color: "#3B82F6",
        spaceId: spaceId?.toString() || ""
      });
      onClose();
      toast({
        title: "Succès",
        description: "Nouveau projet créé avec succès",
      });
    },
    onError: (error) => {
      console.error("Error creating project:", error);
      toast({
        title: "Erreur",
        description: "Erreur lors de la création du projet",
        variant: "destructive",
      });
    },
  });

  const updateProjectMutation = useMutation({
    mutationFn: async (data: InsertProject) => {
      const response = await apiRequest("PUT", `/api/projects/${project!.id}`, data);
      return await response.json();
    },
    onSuccess: (updatedProject: Project) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      onProjectCreated?.(updatedProject);
      onClose();
      toast({
        title: "Succès",
        description: "Projet modifié avec succès",
      });
    },
    onError: (error) => {
      console.error("Error updating project:", error);
      toast({
        title: "Erreur",
        description: "Erreur lors de la modification du projet",
        variant: "destructive",
      });
    },
  });

  // Mutation pour déployer un projet à partir d'un modèle
  const deployFromTemplateMutation = useMutation({
    mutationFn: async (data: { templateId: number; name: string; spaceId: number; clientId?: number }) => {
      const response = await apiRequest("POST", `/api/project-templates/${data.templateId}/deploy`, {
        name: data.name,
        spaceId: data.spaceId,
        clientId: data.clientId,
      });
      return await response.json();
    },
    onSuccess: (newProject: Project) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      onProjectCreated?.(newProject);
      setFormData({
        name: "",
        description: "",
        status: "active",
        color: "#3B82F6",
        spaceId: spaceId?.toString() || "",
        templateId: ""
      });
      setSelectedTemplate(null);
      onClose();
      toast({
        title: "Succès",
        description: `Projet créé avec succès à partir du modèle "${selectedTemplate?.name}". Toutes les tâches ont été automatiquement ajoutées.`,
        duration: 5000,
      });
    },
    onError: (error) => {
      console.error("Error deploying project from template:", error);
      toast({
        title: "Erreur",
        description: "Erreur lors de la création du projet à partir du modèle",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!formData.name.trim()) {
      toast({
        title: "Erreur",
        description: "Le nom du projet est requis",
        variant: "destructive",
      });
      return;
    }

    if (!formData.spaceId) {
      toast({
        title: "Erreur",
        description: "Veuillez sélectionner un espace",
        variant: "destructive",
      });
      return;
    }

    // Fonction pour obtenir la date formatée
    const getFormattedDate = () => {
      const today = new Date();
      const day = today.getDate().toString().padStart(2, '0');
      const month = (today.getMonth() + 1).toString().padStart(2, '0');
      const year = today.getFullYear();
      return `${day}/${month}/${year}`;
    };

    // Ajouter la date au nom du projet pour les nouveaux projets
    const projectName = project 
      ? formData.name.trim() // Mode édition : garder le nom tel quel
      : `${getFormattedDate()} - ${formData.name.trim()}`; // Mode création : ajouter la date

    if (project) {
      // Mode édition - utiliser la mutation classique
      const projectData: InsertProject = {
        name: projectName,
        description: formData.description.trim(),
        status: formData.status as "active" | "completed" | "archived",
        color: formData.color,
        spaceId: Number(formData.spaceId),
        ownerId: "demo-user",
      };
      updateProjectMutation.mutate(projectData);
    } else if (formData.templateId && selectedTemplate) {
      // Mode création avec modèle - utiliser la mutation de déploiement
      deployFromTemplateMutation.mutate({
        templateId: Number(formData.templateId),
        name: projectName,
        spaceId: Number(formData.spaceId),
      });
    } else {
      // Mode création normale - utiliser la mutation classique
      const projectData: InsertProject = {
        name: projectName,
        description: formData.description.trim(),
        status: formData.status as "active" | "completed" | "archived",
        color: formData.color,
        spaceId: Number(formData.spaceId),
        ownerId: "demo-user",
      };
      createProjectMutation.mutate(projectData);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const colors = [
    { value: "#3B82F6", label: "Bleu" },
    { value: "#10B981", label: "Vert" },
    { value: "#F59E0B", label: "Jaune" },
    { value: "#EF4444", label: "Rouge" },
    { value: "#8B5CF6", label: "Violet" },
    { value: "#06B6D4", label: "Cyan" },
    { value: "#F97316", label: "Orange" },
    { value: "#84CC16", label: "Lime" },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            {project ? "Modifier le projet" : "Créer un nouveau projet"}
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nom du projet *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => handleChange("name", e.target.value)}
              placeholder="Entrez le nom du projet"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => handleChange("description", e.target.value)}
              placeholder="Décrivez le projet en quelques mots"
              rows={3}
            />
          </div>

          {!project && (
            <div className="space-y-2">
              <Label htmlFor="template">Modèle de projet (optionnel)</Label>
              <Select 
                value={formData.templateId} 
                onValueChange={handleTemplateChange}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Créer à partir d'un modèle..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Aucun modèle (projet vide)</SelectItem>
                  {templates.map((template: any) => (
                    <SelectItem key={template.id} value={template.id.toString()}>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: template.color }}
                        />
                        <div>
                          <div className="font-medium">{template.name}</div>
                          {template.category && (
                            <div className="text-xs text-muted-foreground">{template.category}</div>
                          )}
                        </div>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedTemplate && (
                <div className="mt-2 p-3 bg-blue-50 dark:bg-blue-950 rounded-lg">
                  <p className="text-sm text-blue-800 dark:text-blue-200">
                    <strong>Ce modèle inclut :</strong>
                  </p>
                  <p className="text-xs text-blue-600 dark:text-blue-300 mt-1">
                    {selectedTemplate.description || "Aucune description"}
                  </p>
                  {selectedTemplate.tasks && (
                    <p className="text-xs text-blue-600 dark:text-blue-300 mt-1">
                      • {selectedTemplate.tasks.length} tâches préconfigurées seront automatiquement créées
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="space">Espace *</Label>
            <Select 
              value={formData.spaceId} 
              onValueChange={(value) => handleChange("spaceId", value)}
              disabled={!!spaceId}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionnez un espace" />
              </SelectTrigger>
              <SelectContent>
                {spaces.map((space) => (
                  <SelectItem key={space.id} value={space.id.toString()}>
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: space.color }}
                      />
                      {space.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {spaceId && (
              <p className="text-sm text-muted-foreground mt-1">
                Espace automatiquement sélectionné
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="status">Statut</Label>
              <Select value={formData.status} onValueChange={(value) => handleChange("status", value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionnez un statut" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Actif</SelectItem>
                  <SelectItem value="completed">Terminé</SelectItem>
                  <SelectItem value="archived">Archivé</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="color">Couleur</Label>
              <Select value={formData.color} onValueChange={(value) => handleChange("color", value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionnez une couleur" />
                </SelectTrigger>
                <SelectContent>
                  {colors.map((color) => (
                    <SelectItem key={color.value} value={color.value}>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: color.value }}
                        />
                        {color.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" disabled={createProjectMutation.isPending || updateProjectMutation.isPending}>
              {createProjectMutation.isPending || updateProjectMutation.isPending ? "Traitement..." : project ? "Modifier" : "Créer le projet"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}