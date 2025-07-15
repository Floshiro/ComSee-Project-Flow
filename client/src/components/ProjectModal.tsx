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
    spaceId: project?.spaceId?.toString() || spaceId?.toString() || ""
  });

  // Récupérer les espaces pour la sélection
  const { data: spaces = [] } = useQuery<Space[]>({
    queryKey: ["/api/spaces"],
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

    const projectData: InsertProject = {
      name: formData.name.trim(),
      description: formData.description.trim(),
      status: formData.status as "active" | "completed" | "archived",
      color: formData.color,
      spaceId: Number(formData.spaceId),
      ownerId: "demo-user",
    };

    if (project) {
      updateProjectMutation.mutate(projectData);
    } else {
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