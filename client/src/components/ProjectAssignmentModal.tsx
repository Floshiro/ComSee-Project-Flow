import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { X, Building2, User } from "lucide-react";
import type { Project, Client } from "@shared/schema";

interface ProjectAssignmentModalProps {
  project: Project;
  isOpen: boolean;
  onClose: () => void;
  clients: Client[];
  onAssignment?: (projectId: number, clientId: number | null) => void;
}

export function ProjectAssignmentModal({ 
  project, 
  isOpen, 
  onClose, 
  clients, 
  onAssignment 
}: ProjectAssignmentModalProps) {
  const { toast } = useToast();
  const [selectedClientId, setSelectedClientId] = useState<string>(
    project.clientId?.toString() || "unassigned"
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAssign = async () => {
    setIsSubmitting(true);
    
    try {
      const clientId = selectedClientId === "unassigned" ? null : parseInt(selectedClientId);
      
      // Appel à l'API pour assigner le projet au client
      onAssignment?.(project.id, clientId);
      
      toast({
        title: "Succès",
        description: clientId 
          ? `Projet assigné au client avec succès`
          : "Assignation client supprimée",
      });
      
      onClose();
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible d'assigner le projet au client",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentClient = clients.find(c => c.id === project.clientId);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]" aria-describedby="project-assignment-description">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="w-5 h-5" />
            Assigner le projet à un client
          </DialogTitle>
          <p id="project-assignment-description" className="text-sm text-muted-foreground">
            Gérer l'assignation du projet à un client spécifique
          </p>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Projet</Label>
            <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
              <div 
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: project.color }}
              />
              <span className="font-medium">{project.name}</span>
              <Badge variant="outline" className="ml-auto">
                {project.status === "active" ? "Actif" : 
                 project.status === "completed" ? "Terminé" : "Archivé"}
              </Badge>
            </div>
          </div>

          {currentClient && (
            <div className="space-y-2">
              <Label>Client actuel</Label>
              <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-lg">
                <User className="w-4 h-4 text-blue-600" />
                <span className="font-medium">{currentClient.name}</span>
                {currentClient.company && (
                  <span className="text-gray-500">({currentClient.company})</span>
                )}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="client">Nouveau client</Label>
            <Select value={selectedClientId} onValueChange={setSelectedClientId}>
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner un client..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unassigned">Aucun client</SelectItem>
                {clients.map((client) => (
                  <SelectItem key={client.id} value={client.id.toString()}>
                    <div className="flex items-center gap-2">
                      <span>{client.name}</span>
                      {client.company && (
                        <span className="text-gray-500">({client.company})</span>
                      )}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedClientId !== "unassigned" && (
            <div className="p-3 bg-green-50 rounded-lg">
              <p className="text-sm text-green-800">
                Le projet sera assigné au client sélectionné et toutes les tâches 
                pourront être liées à ce client.
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button 
            onClick={handleAssign} 
            disabled={isSubmitting}
          >
            {isSubmitting ? "Assignation..." : "Assigner"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}