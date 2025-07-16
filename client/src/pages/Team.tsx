import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "@/hooks/use-toast";
import { 
  Users, 
  UserPlus, 
  Mail, 
  Settings, 
  Shield, 
  Clock, 
  CheckCircle, 
  XCircle,
  Copy,
  Trash2,
  AlertTriangle
} from "lucide-react";

// Types de démonstration pour l'équipe
interface TeamMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: 'admin' | 'collaborator' | 'client';
  profileImageUrl?: string;
  projectPermissions: number[];
  spacePermissions: number[];
  joinedAt: string;
}

interface TeamInvitation {
  id: number;
  email: string;
  role: 'admin' | 'collaborator' | 'client';
  status: 'pending' | 'accepted' | 'expired';
  invitedBy: string;
  createdAt: string;
  expiresAt: string;
}

interface InvitationData {
  email: string;
  role: 'admin' | 'collaborator' | 'client';
  allowedProjects: number[];
  allowedSpaces: number[];
}

export default function Team() {
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<TeamMember | null>(null);
  const [invitationData, setInvitationData] = useState<InvitationData>({
    email: '',
    role: 'collaborator',
    allowedProjects: [],
    allowedSpaces: []
  });

  // Données de démonstration initiales
  const initialTeamMembers: TeamMember[] = [
    {
      id: "demo-admin",
      firstName: "Admin",
      lastName: "Système",
      email: "admin@com-see.com",
      role: "admin",
      projectPermissions: [1, 2],
      spacePermissions: [1, 2],
      joinedAt: "2025-01-01"
    },
    {
      id: "demo-collaborator",
      firstName: "Marie",
      lastName: "Dupont",
      email: "marie.dupont@com-see.com",
      role: "collaborator",
      projectPermissions: [1],
      spacePermissions: [1],
      joinedAt: "2025-01-15"
    },
    {
      id: "demo-client",
      firstName: "Jean",
      lastName: "Martin",
      email: "jean.martin@client.com",
      role: "client",
      projectPermissions: [1],
      spacePermissions: [1],
      joinedAt: "2025-02-01"
    }
  ];

  // État local pour gérer les membres supprimés
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(initialTeamMembers);
  const [pendingInvitations, setPendingInvitations] = useState<TeamInvitation[]>([
    {
      id: 1,
      email: "nouveau@collaborateur.com",
      role: "collaborator",
      status: "pending",
      invitedBy: "admin@com-see.com",
      createdAt: "2025-07-15",
      expiresAt: "2025-07-22"
    },
    {
      id: 2,
      email: "client@entreprise.com",
      role: "client",
      status: "pending",
      invitedBy: "admin@com-see.com",
      createdAt: "2025-07-14",
      expiresAt: "2025-07-21"
    }
  ]);

  const projects = [
    { id: 1, name: "Projet Test" },
    { id: 2, name: "SAV" }
  ];

  const spaces = [
    { id: 1, name: "Espace Test" },
    { id: 2, name: "Service Client" }
  ];

  const handleSendInvitation = () => {
    if (!invitationData.email) {
      toast({
        title: "Email requis",
        description: "Veuillez saisir une adresse email",
        variant: "destructive",
      });
      return;
    }

    // Ajouter l'invitation à la liste des invitations en attente
    const newInvitation: TeamInvitation = {
      id: Date.now(), // ID temporaire
      email: invitationData.email,
      role: invitationData.role,
      status: 'pending',
      invitedBy: 'admin@com-see.com',
      createdAt: new Date().toISOString().split('T')[0],
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] // 7 jours
    };
    
    setPendingInvitations(prev => [...prev, newInvitation]);
    
    toast({
      title: "Invitation envoyée",
      description: `Invitation envoyée à ${invitationData.email}`,
    });
    
    setIsInviteModalOpen(false);
    setInvitationData({
      email: '',
      role: 'collaborator',
      allowedProjects: [],
      allowedSpaces: []
    });
  };

  const handleProjectPermissionChange = (projectId: number, checked: boolean) => {
    setInvitationData(prev => ({
      ...prev,
      allowedProjects: checked 
        ? [...prev.allowedProjects, projectId]
        : prev.allowedProjects.filter(id => id !== projectId)
    }));
  };

  const handleSpacePermissionChange = (spaceId: number, checked: boolean) => {
    setInvitationData(prev => ({
      ...prev,
      allowedSpaces: checked 
        ? [...prev.allowedSpaces, spaceId]
        : prev.allowedSpaces.filter(id => id !== spaceId)
    }));
  };

  const copyInvitationLink = (invitationId: number) => {
    const link = `${window.location.origin}/invite/${invitationId}`;
    navigator.clipboard.writeText(link);
    toast({
      title: "Lien copié",
      description: "Le lien d'invitation a été copié dans le presse-papiers",
    });
  };

  const cancelInvitation = (invitationId: number) => {
    // Supprimer l'invitation de la liste
    setPendingInvitations(prevInvitations => 
      prevInvitations.filter(invitation => invitation.id !== invitationId)
    );
    
    toast({
      title: "Invitation annulée",
      description: "L'invitation a été annulée avec succès",
    });
  };

  const confirmRemoveMember = (member: TeamMember) => {
    if (member.id === "demo-admin") {
      toast({
        title: "Action non autorisée",
        description: "Impossible de supprimer l'administrateur principal",
        variant: "destructive",
      });
      return;
    }
    setMemberToRemove(member);
  };

  const removeMember = () => {
    if (memberToRemove) {
      // Supprimer le membre de la liste
      setTeamMembers(prevMembers => 
        prevMembers.filter(member => member.id !== memberToRemove.id)
      );
      
      toast({
        title: "Membre supprimé",
        description: `${memberToRemove.firstName} ${memberToRemove.lastName} a été retiré de l'équipe`,
      });
      setMemberToRemove(null);
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-red-100 text-red-800';
      case 'collaborator': return 'bg-blue-100 text-blue-800';
      case 'client': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'accepted': return 'bg-green-100 text-green-800';
      case 'expired': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName[0] || ""}${lastName[0] || ""}`.toUpperCase();
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('fr-FR');
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="w-6 h-6 text-blue-600" />
          <h1 className="text-2xl font-bold">Gestion d'équipe</h1>
        </div>
        
        <Dialog open={isInviteModalOpen} onOpenChange={setIsInviteModalOpen}>
          <DialogTrigger asChild>
            <Button className="flex items-center gap-2">
              <UserPlus className="w-4 h-4" />
              Inviter un membre
            </Button>
          </DialogTrigger>
          
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Inviter un nouveau membre</DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4">
              <div>
                <Label htmlFor="email">Adresse email</Label>
                <Input
                  id="email"
                  type="email"
                  value={invitationData.email}
                  onChange={(e) => setInvitationData(prev => ({ ...prev, email: e.target.value }))}
                  placeholder="exemple@email.com"
                />
              </div>
              
              <div>
                <Label htmlFor="role">Rôle</Label>
                <Select
                  value={invitationData.role}
                  onValueChange={(value: 'admin' | 'collaborator' | 'client') => 
                    setInvitationData(prev => ({ ...prev, role: value }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Administrateur</SelectItem>
                    <SelectItem value="collaborator">Collaborateur</SelectItem>
                    <SelectItem value="client">Client</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label>Accès aux espaces</Label>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {spaces.map(space => (
                    <div key={space.id} className="flex items-center space-x-2">
                      <Checkbox
                        id={`space-${space.id}`}
                        checked={invitationData.allowedSpaces.includes(space.id)}
                        onCheckedChange={(checked) => 
                          handleSpacePermissionChange(space.id, checked as boolean)
                        }
                      />
                      <Label htmlFor={`space-${space.id}`} className="text-sm">
                        {space.name}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
              
              <div>
                <Label>Accès aux projets</Label>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {projects.map(project => (
                    <div key={project.id} className="flex items-center space-x-2">
                      <Checkbox
                        id={`project-${project.id}`}
                        checked={invitationData.allowedProjects.includes(project.id)}
                        onCheckedChange={(checked) => 
                          handleProjectPermissionChange(project.id, checked as boolean)
                        }
                      />
                      <Label htmlFor={`project-${project.id}`} className="text-sm">
                        {project.name}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="bg-blue-50 p-3 rounded-lg">
                <p className="text-sm text-blue-800">
                  <strong>Note :</strong> Les permissions définissent les projets et espaces auxquels l'utilisateur aura accès. 
                  Si aucune permission n'est sélectionnée, l'utilisateur aura accès à tous les projets selon son rôle.
                </p>
              </div>
              
              <div className="flex gap-2 pt-4">
                <Button
                  onClick={handleSendInvitation}
                  className="flex-1"
                >
                  Envoyer l'invitation
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setIsInviteModalOpen(false)}
                  className="flex-1"
                >
                  Annuler
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Membres de l'équipe */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              Membres de l'équipe ({teamMembers.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {teamMembers.map(member => (
                <div key={member.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                  <div className="flex items-center gap-3">
                    <Avatar>
                      <AvatarImage src={member.profileImageUrl || ""} alt={member.firstName} />
                      <AvatarFallback>
                        {getInitials(member.firstName, member.lastName)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium">
                        {member.firstName} {member.lastName}
                      </p>
                      <p className="text-sm text-gray-600">{member.email}</p>
                      <p className="text-xs text-gray-500">
                        Membre depuis le {formatDate(member.joinedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={getRoleColor(member.role)}>
                      {member.role === 'admin' ? 'Administrateur' : 
                       member.role === 'collaborator' ? 'Collaborateur' : 'Client'}
                    </Badge>
                    <div className="text-xs text-gray-500">
                      <p>Projets: {member.projectPermissions.length}</p>
                      <p>Espaces: {member.spacePermissions.length}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => confirmRemoveMember(member)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      disabled={member.id === "demo-admin"}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Invitations en attente */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="w-5 h-5" />
              Invitations en attente ({pendingInvitations.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {pendingInvitations.map(invitation => (
                <div key={invitation.id} className="p-4 border rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <p className="font-medium">{invitation.email}</p>
                      <p className="text-sm text-gray-600">
                        Envoyée par {invitation.invitedBy}
                      </p>
                      <p className="text-xs text-gray-500">
                        Expire le {formatDate(invitation.expiresAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={getStatusColor(invitation.status)}>
                        {invitation.status === 'pending' ? 'En attente' : 
                         invitation.status === 'accepted' ? 'Acceptée' : 'Expirée'}
                      </Badge>
                      <Badge className={getRoleColor(invitation.role)}>
                        {invitation.role === 'admin' ? 'Administrateur' : 
                         invitation.role === 'collaborator' ? 'Collaborateur' : 'Client'}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyInvitationLink(invitation.id)}
                      className="flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      Copier le lien
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => cancelInvitation(invitation.id)}
                      className="flex items-center gap-1 text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-3 h-3" />
                      Annuler
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Informations sur les permissions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Système de permissions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-red-50 rounded-lg">
              <h3 className="font-medium text-red-800 mb-2">Administrateur</h3>
              <ul className="text-sm text-red-700 space-y-1">
                <li>• Accès complet à tous les projets</li>
                <li>• Gestion des utilisateurs</li>
                <li>• Configuration du système</li>
                <li>• Intégration email</li>
              </ul>
            </div>
            <div className="p-4 bg-blue-50 rounded-lg">
              <h3 className="font-medium text-blue-800 mb-2">Collaborateur</h3>
              <ul className="text-sm text-blue-700 space-y-1">
                <li>• Accès aux projets assignés</li>
                <li>• Création et modification de tâches</li>
                <li>• Commentaires et fichiers</li>
                <li>• Calendrier et activités</li>
              </ul>
            </div>
            <div className="p-4 bg-green-50 rounded-lg">
              <h3 className="font-medium text-green-800 mb-2">Client</h3>
              <ul className="text-sm text-green-700 space-y-1">
                <li>• Accès aux projets clients</li>
                <li>• Consultation des tâches</li>
                <li>• Ajout de commentaires</li>
                <li>• Suivi des activités</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Dialogue de confirmation de suppression */}
      <AlertDialog open={!!memberToRemove} onOpenChange={() => setMemberToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-500" />
              Confirmer la suppression
            </AlertDialogTitle>
            <AlertDialogDescription>
              {memberToRemove && (
                <>
                  Êtes-vous sûr de vouloir supprimer <strong>{memberToRemove.firstName} {memberToRemove.lastName}</strong> de l'équipe ?
                  <br /><br />
                  Cette action est irréversible et le membre perdra l'accès à tous ses projets et espaces assignés.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setMemberToRemove(null)}>
              Annuler
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={removeMember}
              className="bg-red-600 hover:bg-red-700"
            >
              Supprimer le membre
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}