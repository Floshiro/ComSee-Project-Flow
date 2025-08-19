import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Plus, Settings, Palette, GripVertical, Trash2, Edit } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Types pour les statuts personnalisés
interface CustomStatus {
  id: number;
  name: string;
  color: string;
  position: number;
  isDefault: boolean;
  spaceId?: number;
  projectId?: number;
}

// Statuts par défaut du système
const DEFAULT_STATUSES = [
  { id: 'todo', name: 'À faire', color: '#6b7280' },
  { id: 'in_progress', name: 'En cours', color: '#3b82f6' },
  { id: 'done', name: 'Terminé', color: '#10b981' }
];

// Couleurs prédéfinies
const STATUS_COLORS = [
  '#6b7280', // Gris
  '#3b82f6', // Bleu
  '#10b981', // Vert
  '#f59e0b', // Orange
  '#ef4444', // Rouge
  '#8b5cf6', // Violet
  '#ec4899', // Rose
  '#14b8a6', // Teal
];

export default function StatusManager() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStatus, setEditingStatus] = useState<CustomStatus | null>(null);
  const [newStatus, setNewStatus] = useState({
    name: '',
    color: STATUS_COLORS[0],
    spaceId: undefined as number | undefined,
    projectId: undefined as number | undefined,
  });

  // Récupérer les espaces et projets
  const { data: spaces = [] } = useQuery<any[]>({
    queryKey: ["/api/spaces"],
  });

  const { data: projects = [] } = useQuery<any[]>({
    queryKey: ["/api/projects"],
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Récupérer les statuts personnalisés 
  const { data: customStatuses = [] } = useQuery<CustomStatus[]>({
    queryKey: ["/api/custom-statuses"],
    retry: false,
  });

  // Mutation pour créer un statut
  const createStatusMutation = useMutation({
    mutationFn: async (status: any) => {
      const response = await apiRequest("POST", "/api/custom-statuses", status);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-statuses"] });
      toast({
        title: "Statut créé",
        description: "Le nouveau statut a été ajouté avec succès.",
      });
      setIsModalOpen(false);
      setNewStatus({ name: '', color: STATUS_COLORS[0], spaceId: undefined, projectId: undefined });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Mutation pour supprimer un statut
  const deleteStatusMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/custom-statuses/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-statuses"] });
      toast({
        title: "Statut supprimé",
        description: "Le statut a été supprimé avec succès.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleCreateStatus = () => {
    if (!newStatus.name.trim()) {
      toast({
        title: "Erreur",
        description: "Veuillez saisir un nom pour le statut.",
        variant: "destructive",
      });
      return;
    }
    
    createStatusMutation.mutate(newStatus);
  };

  const handleDeleteStatus = (id: number, name: string) => {
    if (confirm(`Êtes-vous sûr de vouloir supprimer le statut "${name}" ?`)) {
      deleteStatusMutation.mutate(id);
    }
  };

  // Mutation pour modifier un statut
  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: Partial<CustomStatus> }) => {
      const response = await apiRequest("PUT", `/api/custom-statuses/${id}`, status);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-statuses"] });
      toast({
        title: "Statut modifié",
        description: "Le statut a été mis à jour avec succès.",
      });
      setEditingStatus(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const getContextLabel = (status: CustomStatus) => {
    if (status.spaceId) {
      const space = spaces.find((s: any) => s.id === status.spaceId);
      return `Espace: ${space?.name || 'Inconnu'}`;
    }
    if (status.projectId) {
      const project = projects.find((p: any) => p.id === status.projectId);
      return `Projet: ${project?.name || 'Inconnu'}`;
    }
    return 'Global';
  };

  const handleEditStatus = (status: CustomStatus) => {
    setEditingStatus(status);
    setNewStatus({
      name: status.name,
      color: status.color,
      spaceId: status.spaceId,
      projectId: status.projectId,
    });
    setIsModalOpen(true);
  };

  const handleUpdateStatus = () => {
    if (!editingStatus || !newStatus.name.trim()) {
      toast({
        title: "Erreur",
        description: "Veuillez saisir un nom pour le statut.",
        variant: "destructive",
      });
      return;
    }
    
    updateStatusMutation.mutate({
      id: editingStatus.id,
      status: newStatus
    });
  };

  return (
    <div className="p-6 space-y-6">
      {/* En-tête */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Settings className="w-6 h-6" />
            Gestion des Statuts
          </h1>
          <p className="text-muted-foreground mt-1">
            Personnalisez les statuts des tâches par espace ou projet
          </p>
        </div>
        
        <Dialog open={isModalOpen} onOpenChange={(open) => {
          setIsModalOpen(open);
          if (!open) {
            setEditingStatus(null);
            setNewStatus({ name: '', color: STATUS_COLORS[0], spaceId: undefined, projectId: undefined });
          }
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Nouveau Statut
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingStatus ? "Modifier le statut" : "Créer un nouveau statut"}
              </DialogTitle>
              <DialogDescription>
                {editingStatus 
                  ? "Modifiez les propriétés du statut personnalisé"
                  : "Ajoutez un statut personnalisé pour vos tâches"
                }
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4">
              <div>
                <Label htmlFor="status-name">Nom du statut</Label>
                <Input
                  id="status-name"
                  value={newStatus.name}
                  onChange={(e) => setNewStatus(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Ex: En attente client"
                />
              </div>

              <div>
                <Label>Couleur</Label>
                <div className="flex gap-2 mt-2">
                  {STATUS_COLORS.map((color) => (
                    <button
                      key={color}
                      className={`w-8 h-8 rounded-full border-2 ${
                        newStatus.color === color ? 'border-primary' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: color }}
                      onClick={() => setNewStatus(prev => ({ ...prev, color }))}
                    />
                  ))}
                </div>
              </div>

              <div>
                <Label>Contexte d'application</Label>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <div>
                    <Label htmlFor="space-select">Espace</Label>
                    <Select onValueChange={(value) => setNewStatus(prev => ({ 
                      ...prev, 
                      spaceId: value === "global" ? undefined : parseInt(value),
                      projectId: undefined // Reset project si espace sélectionné
                    }))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choisir un espace" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="global">Global</SelectItem>
                        {spaces.map((space: any) => (
                          <SelectItem key={space.id} value={space.id.toString()}>
                            {space.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label htmlFor="project-select">Projet</Label>
                    <Select 
                      disabled={!!newStatus.spaceId}
                      onValueChange={(value) => setNewStatus(prev => ({ 
                        ...prev, 
                        projectId: value === "global" ? undefined : parseInt(value)
                      }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choisir un projet" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="global">Global</SelectItem>
                        {projects.map((project: any) => (
                          <SelectItem key={project.id} value={project.id.toString()}>
                            {project.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Choisissez soit un espace (appliqué à tous ses projets) soit un projet spécifique
                </p>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsModalOpen(false)}>
                  Annuler
                </Button>
                <Button 
                  onClick={editingStatus ? handleUpdateStatus : handleCreateStatus} 
                  disabled={!newStatus.name || createStatusMutation.isPending || updateStatusMutation.isPending}
                >
                  {editingStatus 
                    ? (updateStatusMutation.isPending ? "Modification..." : "Modifier")
                    : (createStatusMutation.isPending ? "Création..." : "Créer")
                  }
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Statuts par défaut */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="w-5 h-5" />
            Statuts par défaut
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {DEFAULT_STATUSES.map((status) => (
              <div key={status.id} className="flex items-center gap-3 p-3 border rounded-lg bg-gray-50">
                <div 
                  className="w-4 h-4 rounded-full border border-gray-200" 
                  style={{ backgroundColor: status.color }} 
                />
                <span className="font-medium">{status.name}</span>
                <Badge variant="secondary" className="ml-auto text-xs">Système</Badge>
              </div>
            ))}
          </div>
          <p className="text-sm text-muted-foreground mt-3">
            Ces statuts sont disponibles dans tous les projets et ne peuvent pas être modifiés.
          </p>
        </CardContent>
      </Card>

      {/* Statuts personnalisés */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Statuts personnalisés
          </CardTitle>
        </CardHeader>
        <CardContent>
          {customStatuses.length === 0 ? (
            <div className="text-center py-8">
              <Settings className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">Aucun statut personnalisé</h3>
              <p className="text-muted-foreground mb-4">
                Créez des statuts adaptés à vos workflows spécifiques
              </p>
              <Button onClick={() => setIsModalOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Créer le premier statut
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {customStatuses.map((status, index) => (
                <div 
                  key={status.id} 
                  className="flex items-center gap-3 p-4 border rounded-lg hover:bg-muted/50 transition-colors group"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', status.id.toString());
                    e.currentTarget.style.opacity = '0.5';
                  }}
                  onDragEnd={(e) => {
                    e.currentTarget.style.opacity = '1';
                  }}
                >
                  <GripVertical className="w-4 h-4 text-muted-foreground cursor-move group-hover:text-foreground" />
                  <div 
                    className="w-4 h-4 rounded-full border border-gray-200" 
                    style={{ backgroundColor: status.color }} 
                  />
                  
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{status.name}</span>
                      <Badge variant="outline" className="text-xs bg-white">
                        {getContextLabel(status)}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        Position: {status.position}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 w-8 p-0"
                      onClick={() => handleEditStatus(status)}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                      onClick={() => handleDeleteStatus(status.id, status.name)}
                      disabled={deleteStatusMutation.isPending}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Guide d'utilisation */}
      <Card>
        <CardHeader>
          <CardTitle>Comment ça fonctionne ?</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-medium">1</div>
            <div>
              <h4 className="font-medium">Statuts par espace</h4>
              <p className="text-sm text-muted-foreground">
                Créez des statuts qui s'appliquent à tous les projets d'un espace spécifique
              </p>
            </div>
          </div>
          
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-medium">2</div>
            <div>
              <h4 className="font-medium">Statuts par projet</h4>
              <p className="text-sm text-muted-foreground">
                Créez des statuts spécifiques à un projet particulier
              </p>
            </div>
          </div>
          
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-medium">3</div>
            <div>
              <h4 className="font-medium">Ordre personnalisé</h4>
              <p className="text-sm text-muted-foreground">
                Réorganisez vos statuts dans l'ordre qui correspond à votre workflow
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}