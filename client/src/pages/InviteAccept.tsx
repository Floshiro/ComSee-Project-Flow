import { useEffect, useState } from 'react';
import { useParams } from 'wouter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, Clock, UserPlus } from 'lucide-react';

interface InvitationData {
  id: number;
  email: string;
  role: 'admin' | 'collaborator' | 'client';
  status: 'pending' | 'accepted' | 'expired';
  invitedBy: string;
  createdAt: string;
  expiresAt: string;
}

export default function InviteAccept() {
  const { invitationId } = useParams<{ invitationId: string }>();
  const [invitation, setInvitation] = useState<InvitationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (invitationId) {
      fetchInvitation();
    }
  }, [invitationId]);

  const fetchInvitation = async () => {
    try {
      const response = await fetch(`/api/team/invitations/${invitationId}`);
      if (!response.ok) {
        if (response.status === 404) {
          setError('Cette invitation n\'existe pas ou a été supprimée');
        } else {
          setError('Erreur lors de la récupération de l\'invitation');
        }
        setLoading(false);
        return;
      }
      
      const data = await response.json();
      setInvitation(data);
      setLoading(false);
    } catch (err) {
      setError('Erreur lors de la récupération de l\'invitation');
      setLoading(false);
    }
  };

  const handleAcceptInvitation = async () => {
    if (!invitation) return;

    setAccepting(true);
    try {
      const response = await fetch(`/api/team/invitations/${invitation.id}/accept`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          firstName: '',
          lastName: '',
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        setError(errorData.message || 'Erreur lors de l\'acceptation de l\'invitation');
        setAccepting(false);
        return;
      }
      
      setInvitation(prev => prev ? { ...prev, status: 'accepted' } : null);
      setAccepting(false);
    } catch (err) {
      setError('Erreur lors de l\'acceptation de l\'invitation');
      setAccepting(false);
    }
  };

  const getRoleText = (role: string) => {
    switch (role) {
      case 'admin': return 'Administrateur';
      case 'collaborator': return 'Collaborateur';
      case 'client': return 'Client';
      default: return role;
    }
  };

  const getRoleDescription = (role: string) => {
    switch (role) {
      case 'admin': return 'Accès complet à tous les projets et gestion des utilisateurs';
      case 'collaborator': return 'Accès aux projets assignés et gestion des tâches';
      case 'client': return 'Accès en lecture aux projets clients';
      default: return '';
    }
  };

  const isExpired = (expiresAt: string) => {
    return new Date(expiresAt) < new Date();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Clock className="w-8 h-8 mx-auto mb-4 text-blue-600 animate-spin" />
          <p className="text-gray-600">Chargement de l'invitation...</p>
        </div>
      </div>
    );
  }

  if (error || !invitation) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <XCircle className="w-12 h-12 mx-auto mb-4 text-red-500" />
            <CardTitle className="text-red-600">Invitation introuvable</CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-gray-600 mb-4">
              {error || 'Cette invitation n\'existe pas ou a expiré.'}
            </p>
            <Button onClick={() => window.location.href = '/'}>
              Retour à l'accueil
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (invitation.status === 'accepted') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CheckCircle className="w-12 h-12 mx-auto mb-4 text-green-500" />
            <CardTitle className="text-green-600">Invitation acceptée</CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-gray-600 mb-4">
              Félicitations ! Vous avez rejoint l'équipe ProjectFlow.
            </p>
            <Button onClick={() => window.location.href = '/'}>
              Accéder à l'application
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isExpired(invitation.expiresAt)) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <XCircle className="w-12 h-12 mx-auto mb-4 text-red-500" />
            <CardTitle className="text-red-600">Invitation expirée</CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-gray-600 mb-4">
              Cette invitation a expiré le {new Date(invitation.expiresAt).toLocaleDateString('fr-FR')}.
            </p>
            <p className="text-sm text-gray-500">
              Contactez {invitation.invitedBy} pour recevoir une nouvelle invitation.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <UserPlus className="w-12 h-12 mx-auto mb-4 text-blue-600" />
          <CardTitle>Invitation à rejoindre ProjectFlow</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="text-center">
            <p className="text-gray-600 mb-2">
              <strong>{invitation.invitedBy}</strong> vous invite à rejoindre l'équipe
            </p>
            <p className="text-sm text-gray-500">
              {invitation.email}
            </p>
          </div>

          <div className="bg-blue-50 p-4 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-blue-900">Votre rôle</span>
              <Badge variant="outline" className="text-blue-600 border-blue-600">
                {getRoleText(invitation.role)}
              </Badge>
            </div>
            <p className="text-sm text-blue-800">
              {getRoleDescription(invitation.role)}
            </p>
          </div>

          <div className="text-center">
            <p className="text-xs text-gray-500 mb-4">
              Cette invitation expire le {new Date(invitation.expiresAt).toLocaleDateString('fr-FR')}
            </p>

            <Button 
              onClick={handleAcceptInvitation}
              disabled={accepting}
              className="w-full"
            >
              {accepting ? 'Acceptation en cours...' : 'Accepter l\'invitation'}
            </Button>
          </div>

          <div className="text-center">
            <p className="text-xs text-gray-400">
              En acceptant cette invitation, vous acceptez les conditions d'utilisation de ProjectFlow
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}