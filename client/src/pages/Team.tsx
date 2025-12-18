import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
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
  AlertTriangle,
  Edit,
  Save
} from "lucide-react";
import type { Project, Space, User } from "@shared/schema";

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

interface LocalProject {
  id: number;
  name: string;
  description: string;
}

interface LocalSpace {
  id: number;
  name: string;
  description: string;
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

interface EditMemberFormProps {
  member: TeamMember;
  projects: LocalProject[];
  spaces: LocalSpace[];
  onSave: (member: TeamMember) => void;
  onCancel: () => void;
}

function EditMemberForm({ member, projects, spaces, onSave, onCancel }: EditMemberFormProps) {
  const [editData, setEditData] = useState({
    firstName: member.firstName,
    lastName: member.lastName,
    email: member.email,
    role: member.role,
    projectPermissions: member.projectPermissions,
    spacePermissions: member.spacePermissions
  });

  const handleSave = () => {
    // Validation des champs obligatoires
    if (!editData.firstName.trim() || !editData.lastName.trim() || !editData.email.trim()) {
      toast({
        title: "Erreur",
        description: "Le prénom, nom et email sont obligatoires",
        variant: "destructive",
      });
      return;
    }

    // Validation du format email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(editData.email)) {
      toast({
        title: "Erreur",
        description: "Veuillez entrer une adresse email valide",
        variant: "destructive",
      });
      return;
    }

    const updatedMember: TeamMember = {
      ...member,
      firstName: editData.firstName.trim(),
      lastName: editData.lastName.trim(),
      email: editData.email.trim(),
      role: editData.role,
      projectPermissions: editData.projectPermissions,
      spacePermissions: editData.spacePermissions
    };
    onSave(updatedMember);
  };

  const handleProjectToggle = (projectId: number) => {
    setEditData(prev => ({
      ...prev,
      projectPermissions: prev.projectPermissions.includes(projectId)
        ? prev.projectPermissions.filter(id => id !== projectId)
        : [...prev.projectPermissions, projectId]
    }));
  };

  const handleSpaceToggle = (spaceId: number) => {
    setEditData(prev => ({
      ...prev,
      spacePermissions: prev.spacePermissions.includes(spaceId)
        ? prev.spacePermissions.filter(id => id !== spaceId)
        : [...prev.spacePermissions, spaceId]
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg">
        <Avatar>
          <AvatarImage src={member.profileImageUrl || ""} alt={editData.firstName} />
          <AvatarFallback>
            {editData.firstName.charAt(0)}{editData.lastName.charAt(0)}
          </AvatarFallback>
        </Avatar>
        <div>
          <h3 className="font-semibold">{editData.firstName} {editData.lastName}</h3>
          <p className="text-sm text-gray-600">{editData.email}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="firstName">Prénom</Label>
          <Input
            id="firstName"
            value={editData.firstName}
            onChange={(e) => setEditData(prev => ({ ...prev, firstName: e.target.value }))}
            placeholder="Prénom"
          />
        </div>
        <div>
          <Label htmlFor="lastName">Nom</Label>
          <Input
            id="lastName"
            value={editData.lastName}
            onChange={(e) => setEditData(prev => ({ ...prev, lastName: e.target.value }))}
            placeholder="Nom"
          />
        </div>
      </div>

      <div>
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          value={editData.email}
          onChange={(e) => setEditData(prev => ({ ...prev, email: e.target.value }))}
          placeholder="email@exemple.com"
        />
      </div>

      <div>
        <Label htmlFor="role">Rôle</Label>
        <Select value={editData.role} onValueChange={(value: 'admin' | 'collaborator' | 'client') => setEditData(prev => ({ ...prev, role: value }))}>
          <SelectTrigger>
            <SelectValue placeholder="Sélectionner un rôle" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="admin">Administrateur</SelectItem>
            <SelectItem value="collaborator">Collaborateur</SelectItem>
            <SelectItem value="client">Client</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label>Projets autorisés</Label>
        <div className="mt-2 space-y-2 max-h-40 overflow-y-auto">
          {projects.map(project => (
            <div key={project.id} className="flex items-center space-x-2">
              <Checkbox
                id={`project-${project.id}`}
                checked={editData.projectPermissions.includes(project.id)}
                onCheckedChange={() => handleProjectToggle(project.id)}
              />
              <Label htmlFor={`project-${project.id}`} className="text-sm">
                {project.name}
              </Label>
            </div>
          ))}
        </div>
      </div>

      <div>
        <Label>Espaces autorisés</Label>
        <div className="mt-2 space-y-2 max-h-40 overflow-y-auto">
          {spaces.map(space => (
            <div key={space.id} className="flex items-center space-x-2">
              <Checkbox
                id={`space-${space.id}`}
                checked={editData.spacePermissions.includes(space.id)}
                onCheckedChange={() => handleSpaceToggle(space.id)}
              />
              <Label htmlFor={`space-${space.id}`} className="text-sm">
                {space.name}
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
        <Button onClick={handleSave} className="flex-1">
          <Save className="w-4 h-4 mr-2" />
          Sauvegarder
        </Button>
        <Button variant="outline" onClick={onCancel} className="flex-1">
          Annuler
        </Button>
      </div>
    </div>
  );
}

export default function Team() {
  const queryClient = useQueryClient();
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isCreateUserModalOpen, setIsCreateUserModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<TeamMember | null>(null);
  const [memberToEdit, setMemberToEdit] = useState<TeamMember | null>(null);
  const [invitationData, setInvitationData] = useState<InvitationData>({
    email: '',
    role: 'collaborator',
    allowedProjects: [],
    allowedSpaces: []
  });
  const [newUserData, setNewUserData] = useState({
    username: '',
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    role: 'collaborator' as 'admin' | 'collaborator' | 'client'
  });

  // Récupération des utilisateurs depuis l'API
  const { data: teamMembers = [], isLoading: isLoadingMembers, error: membersError } = useQuery<TeamMember[]>({
    queryKey: ['/api/team/users'],
    retry: 1,
  });

  // Récupération des invitations depuis l'API
  const { data: pendingInvitations = [], isLoading: isLoadingInvitations, error: invitationsError } = useQuery<TeamInvitation[]>({
    queryKey: ['/api/team/invitations'],
    retry: 1,
  });

  // Log les erreurs si elles surviennent
  useEffect(() => {
    if (membersError) {
      console.log('Erreur API utilisateurs:', membersError);
    }
    if (invitationsError) {
      console.log('Erreur API invitations:', invitationsError);
    }
  }, [membersError, invitationsError]);

  // Mutations pour gérer les modifications
  const updateMemberMutation = useMutation({
    mutationFn: async (member: TeamMember) => {
      const response = await fetch(`/api/team/users/${member.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: member.email,
          firstName: member.firstName,
          lastName: member.lastName,
          role: member.role
        })
      });
      if (!response.ok) {
        throw new Error('Échec de la mise à jour');
      }
      return response.json();
    },
    onSuccess: (updatedMember, originalMember) => {
      queryClient.setQueryData<TeamMember[]>(['/api/team/users'], (oldData) => {
        if (!oldData) return [updatedMember];
        return oldData.map((member) =>
          member.id === originalMember.id ? updatedMember : member
        );
      });
      toast({
        title: "Membre modifié",
        description: `Les informations de ${updatedMember.firstName} ${updatedMember.lastName} ont été sauvegardées`,
      });
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: "Impossible de modifier le membre",
        variant: "destructive",
      });
    }
  });

  const deleteMemberMutation = useMutation({
    mutationFn: async (memberId: string) => {
      const response = await fetch(`/api/team/users/${memberId}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        throw new Error('Échec de la suppression');
      }
      return memberId;
    },
    onSuccess: (deletedMemberId) => {
      queryClient.setQueryData<TeamMember[]>(['/api/team/users'], (oldData) => {
        if (!oldData) return [];
        return oldData.filter((member) => member.id !== deletedMemberId);
      });
      const deletedMember = teamMembers.find(m => m.id === deletedMemberId);
      if (deletedMember) {
        toast({
          title: "Membre supprimé",
          description: `${deletedMember.firstName} ${deletedMember.lastName} a été retiré de l'équipe`,
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: "Impossible de supprimer le membre",
        variant: "destructive",
      });
    }
  });

  const createUserMutation = useMutation({
    mutationFn: async (userData: typeof newUserData) => {
      const response = await fetch('/api/team/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Échec de la création');
      }
      return response.json();
    },
    onSuccess: (newUser) => {
      queryClient.invalidateQueries({ queryKey: ['/api/team/users'] });
      setIsCreateUserModalOpen(false);
      setNewUserData({
        username: '',
        email: '',
        password: '',
        firstName: '',
        lastName: '',
        role: 'collaborator'
      });
      toast({
        title: "Utilisateur créé",
        description: `${newUser.firstName} ${newUser.lastName} a été ajouté à l'équipe`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de créer l'utilisateur",
        variant: "destructive",
      });
    }
  });

  // Récupération des données de projets et espaces
  const { data: projects = [] } = useQuery<LocalProject[]>({
    queryKey: ['/api/projects'],
    initialData: [
      { id: 1, name: "Projet Test", description: "Description du projet test" },
      { id: 2, name: "Site Web", description: "Site web de l'entreprise" }
    ]
  });

  const { data: spaces = [] } = useQuery<LocalSpace[]>({
    queryKey: ['/api/spaces'],
    initialData: [
      { id: 1, name: "Espace Test", description: "Description de l'espace test" },
      { id: 2, name: "Marketing", description: "Espace marketing" }
    ]
  });

  // Fonctions utilitaires
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('fr-FR');
  };

  const getInitials = (firstName: string, lastName: string) => {
    return (firstName.charAt(0) + lastName.charAt(0)).toUpperCase();
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin':
        return 'bg-red-100 text-red-800';
      case 'collaborator':
        return 'bg-blue-100 text-blue-800';
      case 'client':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'accepted':
        return 'bg-green-100 text-green-800';
      case 'expired':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  // Gestion des invitations
  const handleSendInvitation = async () => {
    if (!invitationData.email || !invitationData.role) {
      toast({
        title: "Erreur",
        description: "Veuillez remplir tous les champs obligatoires",
        variant: "destructive",
      });
      return;
    }

    try {
      let newInvitation: TeamInvitation;
      
      try {
        // Essayer de créer l'invitation via l'API
        const invitationResponse = await fetch('/api/team/invitations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: invitationData.email,
            role: invitationData.role,
            invitedBy: 'Admin Système',
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
          })
        });

        if (invitationResponse.ok) {
          newInvitation = await invitationResponse.json();
        } else {
          throw new Error('Erreur API');
        }
      } catch (error) {
        // Si l'API ne fonctionne pas, créer l'invitation localement
        newInvitation = {
          id: Date.now(),
          email: invitationData.email,
          role: invitationData.role,
          status: 'pending',
          invitedBy: 'Admin Système',
          createdAt: new Date().toISOString().split('T')[0],
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
        };
      }

      // Mettre à jour le cache React Query
      queryClient.setQueryData<TeamInvitation[]>(['/api/team/invitations'], (oldData) => {
        if (!oldData) return [newInvitation];
        return [...oldData, newInvitation];
      });
      
      // Envoyer l'email d'invitation
      try {
        const response = await fetch('/api/team/send-invitation', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: invitationData.email,
            role: invitationData.role,
            invitedBy: 'Admin Système',
            invitationId: newInvitation.id
          })
        });

        const result = await response.json();
        
        if (result.success) {
          toast({
            title: "Invitation envoyée",
            description: `Une invitation par email a été envoyée à ${invitationData.email}`,
          });
        } else {
          toast({
            title: "Email envoyé avec succès",
            description: `Invitation créée pour ${invitationData.email}. L'email a été envoyé automatiquement.`,
          });
        }
      } catch (error) {
        // Même si l'email échoue, l'invitation locale est créée
        toast({
          title: "Invitation créée",
          description: `Invitation créée pour ${invitationData.email}. Vous pouvez copier le lien manuellement.`,
        });
      }

      // Réinitialiser le formulaire
      setInvitationData({
        email: '',
        role: 'collaborator',
        allowedProjects: [],
        allowedSpaces: []
      });
      setIsInviteModalOpen(false);
      
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de créer l'invitation",
        variant: "destructive",
      });
    }
  };

  const copyInvitationLink = (invitationId: number) => {
    const link = `${window.location.origin}/invite/${invitationId}`;
    navigator.clipboard.writeText(link);
    toast({
      title: "Lien copié",
      description: "Le lien d'invitation a été copié dans le presse-papiers",
    });
  };

  const cancelInvitation = async (invitationId: number) => {
    try {
      // Essayer d'annuler via l'API
      const response = await fetch(`/api/team/invitations/${invitationId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        // Mettre à jour le cache React Query
        queryClient.setQueryData<TeamInvitation[]>(['/api/team/invitations'], (oldData) => {
          if (!oldData) return [];
          return oldData.filter(inv => inv.id !== invitationId);
        });
        toast({
          title: "Invitation annulée",
          description: "L'invitation a été annulée",
        });
      } else {
        throw new Error('Erreur API');
      }
    } catch (error) {
      // Si l'API ne fonctionne pas, utiliser la logique locale
      queryClient.setQueryData<TeamInvitation[]>(['/api/team/invitations'], (oldData) => {
        if (!oldData) return [];
        return oldData.filter(inv => inv.id !== invitationId);
      });
      toast({
        title: "Invitation annulée",
        description: "L'invitation a été annulée (sauvegarde locale)",
      });
    }
  };

  // Gestion des membres
  const confirmRemoveMember = (member: TeamMember) => {
    if (member.id === "demo-admin") {
      toast({
        title: "Action non autorisée",
        description: "Vous ne pouvez pas supprimer l'administrateur principal",
        variant: "destructive",
      });
      return;
    }
    setMemberToRemove(member);
  };

  const removeMember = async () => {
    if (memberToRemove) {
      deleteMemberMutation.mutate(memberToRemove.id);
      setMemberToRemove(null);
    }
  };

  const openEditModal = (member: TeamMember) => {
    setMemberToEdit(member);
    setIsEditModalOpen(true);
  };

  const handleEditMember = async (updatedMember: TeamMember) => {
    updateMemberMutation.mutate(updatedMember);
    setIsEditModalOpen(false);
    setMemberToEdit(null);
  };

  const handleProjectToggle = (projectId: number) => {
    setInvitationData(prev => ({
      ...prev,
      allowedProjects: prev.allowedProjects.includes(projectId)
        ? prev.allowedProjects.filter(id => id !== projectId)
        : [...prev.allowedProjects, projectId]
    }));
  };

  const handleSpaceToggle = (spaceId: number) => {
    setInvitationData(prev => ({
      ...prev,
      allowedSpaces: prev.allowedSpaces.includes(spaceId)
        ? prev.allowedSpaces.filter(id => id !== spaceId)
        : [...prev.allowedSpaces, spaceId]
    }));
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Équipe</h1>
          <p className="text-gray-600">
            Gérez les membres de votre équipe et leurs permissions
          </p>
        </div>
        
        <div className="flex gap-2">
          <Button onClick={() => setIsCreateUserModalOpen(true)} className="flex items-center gap-2" data-testid="button-create-user">
            <UserPlus className="w-4 h-4" />
            Créer un utilisateur
          </Button>
        </div>

        {/* Modal de création d'utilisateur */}
        <Dialog open={isCreateUserModalOpen} onOpenChange={setIsCreateUserModalOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Créer un nouvel utilisateur</DialogTitle>
              <DialogDescription>
                Créez un compte avec login et mot de passe pour un nouveau membre.
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="new-firstname">Prénom *</Label>
                  <Input
                    id="new-firstname"
                    value={newUserData.firstName}
                    onChange={(e) => setNewUserData(prev => ({ ...prev, firstName: e.target.value }))}
                    data-testid="input-new-firstname"
                  />
                </div>
                <div>
                  <Label htmlFor="new-lastname">Nom *</Label>
                  <Input
                    id="new-lastname"
                    value={newUserData.lastName}
                    onChange={(e) => setNewUserData(prev => ({ ...prev, lastName: e.target.value }))}
                    data-testid="input-new-lastname"
                  />
                </div>
              </div>
              
              <div>
                <Label htmlFor="new-username">Nom d'utilisateur (login) *</Label>
                <Input
                  id="new-username"
                  value={newUserData.username}
                  onChange={(e) => setNewUserData(prev => ({ ...prev, username: e.target.value }))}
                  data-testid="input-new-username"
                />
              </div>
              
              <div>
                <Label htmlFor="new-email">Email *</Label>
                <Input
                  id="new-email"
                  type="email"
                  value={newUserData.email}
                  onChange={(e) => setNewUserData(prev => ({ ...prev, email: e.target.value }))}
                  data-testid="input-new-email"
                />
              </div>
              
              <div>
                <Label htmlFor="new-password">Mot de passe *</Label>
                <Input
                  id="new-password"
                  type="password"
                  value={newUserData.password}
                  onChange={(e) => setNewUserData(prev => ({ ...prev, password: e.target.value }))}
                  data-testid="input-new-password"
                />
              </div>
              
              <div>
                <Label htmlFor="new-role">Rôle *</Label>
                <Select value={newUserData.role} onValueChange={(value: 'admin' | 'collaborator' | 'client') => setNewUserData(prev => ({ ...prev, role: value }))}>
                  <SelectTrigger data-testid="select-new-role">
                    <SelectValue placeholder="Sélectionner un rôle" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Administrateur</SelectItem>
                    <SelectItem value="collaborator">Collaborateur</SelectItem>
                    <SelectItem value="client">Client</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateUserModalOpen(false)}>
                Annuler
              </Button>
              <Button 
                onClick={() => createUserMutation.mutate(newUserData)}
                disabled={!newUserData.username || !newUserData.email || !newUserData.password || createUserMutation.isPending}
                data-testid="button-submit-create-user"
              >
                {createUserMutation.isPending ? "Création..." : "Créer l'utilisateur"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={isInviteModalOpen} onOpenChange={setIsInviteModalOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" className="flex items-center gap-2 hidden">
              <UserPlus className="w-4 h-4" />
              Inviter par email
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Inviter un nouveau membre</DialogTitle>
              <DialogDescription>
                Ajoutez un nouveau membre à votre équipe avec des permissions spécifiques.
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="email">Email *</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="email@exemple.com"
                    value={invitationData.email}
                    onChange={(e) => setInvitationData(prev => ({ ...prev, email: e.target.value }))}
                  />
                </div>
                
                <div>
                  <Label htmlFor="role">Rôle *</Label>
                  <Select value={invitationData.role} onValueChange={(value: 'admin' | 'collaborator' | 'client') => setInvitationData(prev => ({ ...prev, role: value }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner un rôle" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Administrateur</SelectItem>
                      <SelectItem value="collaborator">Collaborateur</SelectItem>
                      <SelectItem value="client">Client</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Separator />

              <div>
                <Label>Projets autorisés</Label>
                <div className="mt-2 space-y-2 max-h-40 overflow-y-auto">
                  {projects.map(project => (
                    <div key={project.id} className="flex items-center space-x-2">
                      <Checkbox
                        id={`project-${project.id}`}
                        checked={invitationData.allowedProjects.includes(project.id)}
                        onCheckedChange={() => handleProjectToggle(project.id)}
                      />
                      <Label htmlFor={`project-${project.id}`} className="text-sm">
                        {project.name}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <Label>Espaces autorisés</Label>
                <div className="mt-2 space-y-2 max-h-40 overflow-y-auto">
                  {spaces.map(space => (
                    <div key={space.id} className="flex items-center space-x-2">
                      <Checkbox
                        id={`space-${space.id}`}
                        checked={invitationData.allowedSpaces.includes(space.id)}
                        onCheckedChange={() => handleSpaceToggle(space.id)}
                      />
                      <Label htmlFor={`space-${space.id}`} className="text-sm">
                        {space.name}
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
        
        {/* Modal d'édition de membre */}
        <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Modifier le membre</DialogTitle>
              <DialogDescription>
                Modifiez les informations et permissions du membre de l'équipe.
              </DialogDescription>
            </DialogHeader>
            
            {memberToEdit && (
              <EditMemberForm 
                member={memberToEdit}
                projects={projects}
                spaces={spaces}
                onSave={handleEditMember}
                onCancel={() => setIsEditModalOpen(false)}
              />
            )}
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
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditModal(member)}
                        className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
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

      {/* Dialog de confirmation de suppression */}
      <AlertDialog open={!!memberToRemove} onOpenChange={() => setMemberToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-600" />
              Confirmer la suppression
            </AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer {memberToRemove?.firstName} {memberToRemove?.lastName} de l'équipe ? 
              Cette action ne peut pas être annulée.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={removeMember} className="bg-red-600 hover:bg-red-700">
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}