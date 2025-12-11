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
import { X, Plus } from "lucide-react";
import type { Project, InsertProject, Space, User } from "@shared/schema";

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
  
  // Initialiser formData avec des valeurs vides - le useEffect le remplira correctement
  const [formData, setFormData] = useState({
    id: project?.id,  // Stocker l'ID pour le mode édition
    name: "",
    description: "",
    status: "active",
    color: "#3B82F6",
    spaceId: "",
    clientId: "",
    templateId: "",
    projectManagerId: ""
  });

  const [selectedTemplate, setSelectedTemplate] = useState<any>(null);
  const [showNewClientForm, setShowNewClientForm] = useState(false);
  const [newClientData, setNewClientData] = useState({
    name: "",
    email: "",
    company: "",
  });

  // Récupérer les espaces pour la sélection
  const { data: spaces = [] } = useQuery<Space[]>({
    queryKey: ["/api/spaces"],
  });

  // Récupérer les clients pour la sélection
  const { data: clients = [], isLoading: clientsLoading } = useQuery<Array<{ id: number; name: string; company: string }>>({
    queryKey: ["/api/clients"],
  });

  // Récupérer les modèles de projets pour la sélection (seulement lors de la création)
  const { data: templates = [] } = useQuery<Array<{ id: number; name: string; description: string; color: string }>>({
    queryKey: ["/api/project-templates"],
    enabled: !project, // Seulement lors de la création, pas de l'édition
  });

  // Récupérer les membres de l'équipe pour la sélection du chef de projet
  const { data: teamMembers = [] } = useQuery<User[]>({
    queryKey: ["/api/team/users"],
  });

  // Mise à jour du formulaire quand le modal s'ouvre ou que le projet change
  useEffect(() => {
    if (isOpen) {
      if (project) {
        // Mode édition - pré-remplir avec les données du projet
        setFormData({
          id: project.id,  // Inclure l'ID pour le mode édition
          name: project.name || "",
          description: project.description || "",
          status: project.status || "active",
          color: project.color || "#3B82F6",
          spaceId: project.spaceId?.toString() || "",
          clientId: project.clientId?.toString() || "",
          templateId: "",
          projectManagerId: project.projectManagerId || ""
        });
      } else if (spaceId) {
        // Mode création avec spaceId pré-sélectionné
        setFormData({
          id: undefined,  // Pas d'ID en mode création
          name: "",
          description: "",
          status: "active",
          color: "#3B82F6",
          spaceId: spaceId.toString(),
          clientId: "",
          templateId: "",
          projectManagerId: ""
        });
      } else {
        // Mode création sans pré-sélection
        setFormData({
          id: undefined,  // Pas d'ID en mode création
          name: "",
          description: "",
          status: "active",
          color: "#3B82F6",
          spaceId: "",
          clientId: "",
          templateId: "",
          projectManagerId: ""
        });
      }
    }
  }, [project, isOpen, spaceId]);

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
    const template = templateId === "none" ? null : templates.find((t) => t.id.toString() === templateId);
    setSelectedTemplate(template || null);
    setFormData(prev => ({
      ...prev,
      templateId: templateId
    }));
  };

  // Mutation pour créer un nouveau client
  const createClientMutation = useMutation({
    mutationFn: async (clientData: { name: string; email: string; company: string }) => {
      const response = await apiRequest("POST", "/api/clients", {
        ...clientData,
        status: "active",
        ownerId: "admin-user",
      });
      return await response.json();
    },
    onSuccess: (newClient) => {
      // Mise à jour optimiste de la liste des clients dans le cache
      queryClient.setQueryData<Array<{ id: number; name: string; company: string }>>(
        ["/api/clients"], 
        (oldClients = []) => [...oldClients, { id: newClient.id, name: newClient.name, company: newClient.company }]
      );
      
      // Sélectionner automatiquement le nouveau client
      setFormData(prev => ({
        ...prev,
        clientId: newClient.id.toString()
      }));
      
      // Fermer le formulaire de création
      setShowNewClientForm(false);
      setNewClientData({ name: "", email: "", company: "" });
      
      toast({
        title: "Succès",
        description: "Client créé avec succès",
      });
      
      // Invalider pour rafraîchir avec les données complètes du serveur
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
    },
    onError: (error) => {
      console.error("Error creating client:", error);
      toast({
        title: "Erreur",
        description: "Erreur lors de la création du client",
        variant: "destructive",
      });
    },
  });

  const createProjectMutation = useMutation({
    mutationFn: async (data: InsertProject) => {
      const response = await apiRequest("POST", "/api/projects", data);
      return await response.json();
    },
    onSuccess: (newProject: Project) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      onProjectCreated?.(newProject);
      setFormData({
        id: undefined,
        name: "",
        description: "",
        status: "active",
        color: "#3B82F6",
        spaceId: spaceId?.toString() || "",
        clientId: "",
        templateId: "",
        projectManagerId: ""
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
    mutationFn: async (data: { id: number; projectData: InsertProject }) => {
      const response = await apiRequest("PUT", `/api/projects/${data.id}`, data.projectData);
      return await response.json();
    },
    onSuccess: (updatedProject: Project) => {
      // Invalider toutes les clés de cache liées aux projets
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", updatedProject.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", updatedProject.id, "tasks"] });
      
      // Appeler le callback fourni par le parent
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
        startDate: new Date().toISOString().split('T')[0], // Date du jour par défaut
      });
      return await response.json();
    },
    onSuccess: (newProject: Project) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      onProjectCreated?.(newProject);
      setFormData({
        id: undefined,
        name: "",
        description: "",
        status: "active",
        color: "#3B82F6",
        spaceId: spaceId?.toString() || "",
        clientId: "",
        templateId: "",
        projectManagerId: ""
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

    if (formData.id) {
      // Mode édition - utiliser la mutation classique
      const projectData: InsertProject = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        status: formData.status as "active" | "completed" | "archived",
        color: formData.color,
        spaceId: Number(formData.spaceId),
        clientId: formData.clientId ? Number(formData.clientId) : undefined,
        projectManagerId: formData.projectManagerId || undefined,
        ownerId: "demo-user",
      };
      updateProjectMutation.mutate({ id: formData.id, projectData });
    } else if (formData.templateId && selectedTemplate) {
      // Mode création avec modèle - utiliser la mutation de déploiement
      deployFromTemplateMutation.mutate({
        templateId: Number(formData.templateId),
        name: formData.name.trim(),
        spaceId: Number(formData.spaceId),
        clientId: formData.clientId ? Number(formData.clientId) : undefined,
      });
    } else {
      // Mode création normale - utiliser la mutation classique
      const projectData: InsertProject = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        status: formData.status as "active" | "completed" | "archived",
        color: formData.color,
        spaceId: Number(formData.spaceId),
        clientId: formData.clientId ? Number(formData.clientId) : undefined,
        projectManagerId: formData.projectManagerId || undefined,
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
      <DialogContent className="sm:max-w-[500px]" key={project?.id || 'new'}>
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
              data-testid="input-project-name"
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
              data-testid="textarea-project-description"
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
                  <SelectItem value="none">Aucun modèle (projet vide)</SelectItem>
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

          <div className="space-y-2">
            <Label htmlFor="client">Client (optionnel)</Label>
            {!showNewClientForm ? (
              <>
                <Select 
                  value={formData.clientId} 
                  onValueChange={(value) => {
                    if (value === "new") {
                      setShowNewClientForm(true);
                    } else if (value === "none") {
                      handleChange("clientId", "");
                    } else {
                      handleChange("clientId", value);
                    }
                  }}
                  disabled={clientsLoading}
                >
                  <SelectTrigger data-testid="select-client">
                    <SelectValue placeholder={clientsLoading ? "Chargement..." : "Sélectionnez un client ou créez-en un nouveau"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucun client</SelectItem>
                    {clients.map((client) => (
                      <SelectItem key={client.id} value={client.id.toString()}>
                        <div className="flex flex-col">
                          <span className="font-medium">{client.name}</span>
                          {client.company && (
                            <span className="text-xs text-muted-foreground">{client.company}</span>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                    <SelectItem value="new">
                      <div className="flex items-center gap-2 text-primary font-medium">
                        <Plus className="w-4 h-4" />
                        Créer un nouveau client
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
                {formData.clientId && formData.clientId !== "none" && (
                  <p className="text-sm text-muted-foreground mt-1">
                    Client sélectionné : {clients.find(c => c.id.toString() === formData.clientId)?.name || "Chargement..."}
                  </p>
                )}
              </>
            ) : (
              <div className="space-y-3 p-4 border rounded-lg bg-muted/50">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-medium">Nouveau client</h4>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setShowNewClientForm(false);
                      setNewClientData({ name: "", email: "", company: "" });
                    }}
                    data-testid="cancel-new-client"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="clientName">Nom *</Label>
                  <Input
                    id="clientName"
                    value={newClientData.name}
                    onChange={(e) => setNewClientData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Nom du client"
                    data-testid="input-client-name"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="clientEmail">Email *</Label>
                  <Input
                    id="clientEmail"
                    type="email"
                    value={newClientData.email}
                    onChange={(e) => setNewClientData(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="email@exemple.com"
                    data-testid="input-client-email"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="clientCompany">Entreprise</Label>
                  <Input
                    id="clientCompany"
                    value={newClientData.company}
                    onChange={(e) => setNewClientData(prev => ({ ...prev, company: e.target.value }))}
                    placeholder="Nom de l'entreprise"
                    data-testid="input-client-company"
                  />
                </div>

                <Button
                  type="button"
                  onClick={() => {
                    if (!newClientData.name.trim() || !newClientData.email.trim()) {
                      toast({
                        title: "Erreur",
                        description: "Le nom et l'email du client sont requis",
                        variant: "destructive",
                      });
                      return;
                    }
                    createClientMutation.mutate(newClientData);
                  }}
                  disabled={createClientMutation.isPending}
                  className="w-full"
                  data-testid="button-create-client"
                >
                  {createClientMutation.isPending ? "Création..." : "Créer le client"}
                </Button>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="projectManager">Chef de projet</Label>
            <Select 
              value={formData.projectManagerId} 
              onValueChange={(value) => handleChange("projectManagerId", value === "none" ? "" : value)}
            >
              <SelectTrigger data-testid="select-project-manager">
                <SelectValue placeholder="Sélectionnez un chef de projet" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Aucun chef de projet</SelectItem>
                {teamMembers.map((member) => (
                  <SelectItem key={member.id} value={member.id} data-testid={`option-manager-${member.id}`}>
                    {member.firstName && member.lastName
                      ? `${member.firstName} ${member.lastName}`
                      : member.username || member.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              Le chef de projet sera responsable de la gestion du projet
            </p>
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