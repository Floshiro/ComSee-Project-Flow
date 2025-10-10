import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Lock, Plus, Eye, EyeOff, Copy, Trash2, Edit, Globe, Wrench, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

type Client = {
  id: number;
  name: string;
  company?: string;
};

type Credential = {
  id: number;
  name: string;
  category: "client_website" | "tool";
  clientId: number | null;
  url: string | null;
  username: string | null;
  notes: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  client?: Client;
};

export default function SecureVault() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [isPinDialogOpen, setIsPinDialogOpen] = useState(true);
  const [hasVaultAccess, setHasVaultAccess] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [isPinVerifying, setIsPinVerifying] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingCredential, setEditingCredential] = useState<Credential | null>(null);
  const [revealedPasswords, setRevealedPasswords] = useState<{ [key: number]: string }>({});
  const [loadingPasswords, setLoadingPasswords] = useState<{ [key: number]: boolean }>({});
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  
  // Form state
  const [formData, setFormData] = useState({
    name: "",
    category: "client_website" as "client_website" | "tool",
    clientId: null as number | null,
    url: "",
    username: "",
    password: "",
    notes: "",
  });

  // Verify PIN function
  const verifyPin = async () => {
    if (!pinInput.trim()) {
      toast({
        title: "Erreur",
        description: "Veuillez entrer le code PIN",
        variant: "destructive",
      });
      return;
    }

    setIsPinVerifying(true);
    try {
      const response = await apiRequest("POST", "/api/vault/verify-pin", { pin: pinInput });
      const data = await response.json();
      
      if (response.ok && data.success) {
        setHasVaultAccess(true);
        setIsPinDialogOpen(false);
        setPinInput("");
        toast({
          title: "Accès autorisé",
          description: "Vous avez maintenant accès au coffre-fort sécurisé",
        });
      } else {
        toast({
          title: "Code PIN incorrect",
          description: "Le code PIN que vous avez saisi est incorrect",
          variant: "destructive",
        });
        setPinInput("");
      }
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de vérifier le code PIN",
        variant: "destructive",
      });
    } finally {
      setIsPinVerifying(false);
    }
  };

  // Fetch credentials (only when vault access is granted)
  const { data: credentials = [], isLoading } = useQuery<Credential[]>({
    queryKey: ["/api/credentials"],
    enabled: hasVaultAccess, // Only fetch when access is granted
  });

  // Fetch clients for dropdown
  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await apiRequest("POST", "/api/credentials", data);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/credentials"] });
      toast({
        title: "Succès",
        description: "Identifiants enregistrés avec succès",
      });
      setIsCreateModalOpen(false);
      resetForm();
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible d'enregistrer les identifiants",
        variant: "destructive",
      });
    },
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<typeof formData> }) => {
      const response = await apiRequest("PUT", `/api/credentials/${id}`, data);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/credentials"] });
      toast({
        title: "Succès",
        description: "Identifiants mis à jour avec succès",
      });
      setIsEditModalOpen(false);
      setEditingCredential(null);
      resetForm();
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour les identifiants",
        variant: "destructive",
      });
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/credentials/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/credentials"] });
      toast({
        title: "Succès",
        description: "Identifiants supprimés avec succès",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de supprimer les identifiants",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      category: "client_website",
      clientId: null,
      url: "",
      username: "",
      password: "",
      notes: "",
    });
  };

  const handleCreate = () => {
    createMutation.mutate(formData);
  };

  const handleEdit = async (credential: Credential) => {
    setEditingCredential(credential);
    
    // Fetch the password when editing
    try {
      setLoadingPasswords(prev => ({ ...prev, [credential.id]: true }));
      const response = await apiRequest("GET", `/api/credentials/${credential.id}/password`);
      const data = await response.json();
      
      setFormData({
        name: credential.name,
        category: credential.category,
        clientId: credential.clientId,
        url: credential.url || "",
        username: credential.username || "",
        password: data.password,
        notes: credential.notes || "",
      });
      setIsEditModalOpen(true);
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de récupérer le mot de passe",
        variant: "destructive",
      });
    } finally {
      setLoadingPasswords(prev => ({ ...prev, [credential.id]: false }));
    }
  };

  const handleUpdate = () => {
    if (!editingCredential) return;
    updateMutation.mutate({ id: editingCredential.id, data: formData });
  };

  const handleDelete = (id: number) => {
    if (confirm("Êtes-vous sûr de vouloir supprimer ces identifiants ?")) {
      deleteMutation.mutate(id);
    }
  };

  const togglePasswordVisibility = async (id: number) => {
    // If already revealed, just hide it
    if (revealedPasswords[id]) {
      setRevealedPasswords(prev => {
        const newState = { ...prev };
        delete newState[id];
        return newState;
      });
      return;
    }
    
    // Otherwise, fetch the password from the API
    try {
      setLoadingPasswords(prev => ({ ...prev, [id]: true }));
      const response = await apiRequest("GET", `/api/credentials/${id}/password`);
      const data = await response.json();
      
      setRevealedPasswords(prev => ({ ...prev, [id]: data.password }));
      
      toast({
        title: "Mot de passe révélé",
        description: "Le mot de passe a été déchiffré avec succès",
      });
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de déchiffrer le mot de passe",
        variant: "destructive",
      });
    } finally {
      setLoadingPasswords(prev => ({ ...prev, [id]: false }));
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copié",
      description: `${label} copié dans le presse-papiers`,
    });
  };

  // Filter credentials
  const filteredCredentials = credentials.filter(cred => {
    const matchesCategory = selectedCategory === "all" || cred.category === selectedCategory;
    const matchesSearch = 
      cred.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cred.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cred.url?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cred.notes?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const categoryConfig = {
    client_website: { label: "Site Web Client", icon: Globe, color: "bg-blue-100 text-blue-800" },
    tool: { label: "Outil", icon: Wrench, color: "bg-purple-100 text-purple-800" },
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <Lock className="h-12 w-12 mx-auto mb-4 text-gray-400 animate-pulse" />
          <p className="text-gray-500">Chargement du coffre-fort...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-7xl">
      {/* PIN Verification Dialog */}
      <Dialog open={isPinDialogOpen} onOpenChange={setIsPinDialogOpen}>
        <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" />
              Accès Sécurisé au Coffre-fort
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-gray-600">
              Pour accéder au coffre-fort sécurisé, veuillez entrer votre code PIN.
            </p>
            <div className="space-y-2">
              <Label htmlFor="pin">Code PIN</Label>
              <Input
                id="pin"
                type="password"
                placeholder="Entrez votre code PIN"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && verifyPin()}
                disabled={isPinVerifying}
                autoFocus
                data-testid="input-vault-pin"
              />
              <p className="text-xs text-gray-500">
                Code PIN par défaut en mode développement : 1234
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button 
              onClick={verifyPin} 
              disabled={isPinVerifying}
              className="w-full"
              data-testid="button-verify-pin"
            >
              {isPinVerifying ? "Vérification..." : "Accéder au Coffre-fort"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <Lock className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold">Coffre-fort Sécurisé</h1>
        </div>
        <p className="text-gray-600">
          Gérez vos identifiants et mots de passe de manière sécurisée avec chiffrement AES-256
        </p>
        
        {/* Security Warning */}
        <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
          <div className="flex-1">
            <h3 className="font-semibold text-amber-900 mb-1">Sécurité et Mode Démo</h3>
            <p className="text-sm text-amber-800">
              Tous les mots de passe sont chiffrés avec AES-256-GCM avant d'être stockés. 
              <strong> Note importante :</strong> Cette application fonctionne actuellement en mode démo sans authentification réelle. 
              Pour une sécurité complète en production, activez l'authentification Replit (désactiver l'auto-login et activer setupAuth dans server/routes.ts).
            </p>
          </div>
        </div>
      </div>

      {/* Filters and Actions */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <Input
          placeholder="Rechercher par nom, URL, utilisateur..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-1"
          data-testid="input-search"
        />
        <Select value={selectedCategory} onValueChange={setSelectedCategory}>
          <SelectTrigger className="w-full sm:w-[200px]" data-testid="select-category">
            <SelectValue placeholder="Catégorie" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les catégories</SelectItem>
            <SelectItem value="client_website">Sites Web Clients</SelectItem>
            <SelectItem value="tool">Outils</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={() => setIsCreateModalOpen(true)} data-testid="button-add-credential">
          <Plus className="h-4 w-4 mr-2" />
          Ajouter
        </Button>
      </div>

      {/* Credentials Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCredentials.map((cred) => {
          const CategoryIcon = categoryConfig[cred.category].icon;
          const isPasswordRevealed = !!revealedPasswords[cred.id];
          const isLoadingPassword = loadingPasswords[cred.id];
          
          return (
            <Card key={cred.id} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <CategoryIcon className="h-5 w-5" />
                      {cred.name}
                    </CardTitle>
                    <CardDescription className="mt-1">
                      <Badge className={categoryConfig[cred.category].color}>
                        {categoryConfig[cred.category].label}
                      </Badge>
                    </CardDescription>
                  </div>
                  <div className="flex gap-1">
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => handleEdit(cred)}
                      data-testid={`button-edit-${cred.id}`}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => handleDelete(cred.id)}
                      data-testid={`button-delete-${cred.id}`}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {cred.url && (
                  <div>
                    <Label className="text-xs text-gray-500">URL</Label>
                    <div className="flex items-center gap-2 mt-1">
                      <a 
                        href={cred.url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-sm text-blue-600 hover:underline truncate flex-1"
                        data-testid={`link-url-${cred.id}`}
                      >
                        {cred.url}
                      </a>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(cred.url!, "URL")}
                        data-testid={`button-copy-url-${cred.id}`}
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                )}
                
                {cred.username && (
                  <div>
                    <Label className="text-xs text-gray-500">Identifiant</Label>
                    <div className="flex items-center gap-2 mt-1">
                      <p className="text-sm font-mono flex-1 truncate" data-testid={`text-username-${cred.id}`}>
                        {cred.username}
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(cred.username!, "Identifiant")}
                        data-testid={`button-copy-username-${cred.id}`}
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                )}
                
                <div>
                  <Label className="text-xs text-gray-500">Mot de passe</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <p className="text-sm font-mono flex-1 truncate" data-testid={`text-password-${cred.id}`}>
                      {isPasswordRevealed ? revealedPasswords[cred.id] : "••••••••••••"}
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => togglePasswordVisibility(cred.id)}
                      disabled={isLoadingPassword}
                      data-testid={`button-toggle-password-${cred.id}`}
                    >
                      {isLoadingPassword ? (
                        <div className="h-3 w-3 border-2 border-gray-300 border-t-gray-600 rounded-full animate-spin" />
                      ) : isPasswordRevealed ? (
                        <EyeOff className="h-3 w-3" />
                      ) : (
                        <Eye className="h-3 w-3" />
                      )}
                    </Button>
                    {isPasswordRevealed && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(revealedPasswords[cred.id], "Mot de passe")}
                        data-testid={`button-copy-password-${cred.id}`}
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>
                
                {cred.notes && (
                  <div>
                    <Label className="text-xs text-gray-500">Notes</Label>
                    <p className="text-sm text-gray-600 mt-1" data-testid={`text-notes-${cred.id}`}>
                      {cred.notes}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {filteredCredentials.length === 0 && (
        <div className="text-center py-12">
          <Lock className="h-16 w-16 mx-auto mb-4 text-gray-300" />
          <h3 className="text-lg font-semibold text-gray-600 mb-2">Aucun identifiant trouvé</h3>
          <p className="text-gray-500 mb-4">
            {searchTerm || selectedCategory !== "all" 
              ? "Essayez de modifier vos filtres de recherche" 
              : "Commencez par ajouter vos premiers identifiants"}
          </p>
          {!searchTerm && selectedCategory === "all" && (
            <Button onClick={() => setIsCreateModalOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Ajouter un identifiant
            </Button>
          )}
        </div>
      )}

      {/* Create/Edit Modal */}
      <Dialog open={isCreateModalOpen || isEditModalOpen} onOpenChange={(open) => {
        if (!open) {
          setIsCreateModalOpen(false);
          setIsEditModalOpen(false);
          setEditingCredential(null);
          resetForm();
        }
      }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {isEditModalOpen ? "Modifier les identifiants" : "Ajouter des identifiants"}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label>Nom du service *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ex: Site WordPress Client X"
                  data-testid="input-credential-name"
                />
              </div>
              
              <div>
                <Label>Catégorie *</Label>
                <Select 
                  value={formData.category} 
                  onValueChange={(value: "client_website" | "tool") => 
                    setFormData({ ...formData, category: value })
                  }
                >
                  <SelectTrigger data-testid="select-credential-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="client_website">Site Web Client</SelectItem>
                    <SelectItem value="tool">Outil</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              {formData.category === "client_website" && (
                <div>
                  <Label>Client</Label>
                  <Select 
                    value={formData.clientId?.toString() || ""} 
                    onValueChange={(value) => 
                      setFormData({ ...formData, clientId: value ? parseInt(value) : null })
                    }
                  >
                    <SelectTrigger data-testid="select-credential-client">
                      <SelectValue placeholder="Sélectionner un client" />
                    </SelectTrigger>
                    <SelectContent>
                      {clients.map(client => (
                        <SelectItem key={client.id} value={client.id.toString()}>
                          {client.name} {client.company && `(${client.company})`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              
              <div className="col-span-2">
                <Label>URL</Label>
                <Input
                  value={formData.url}
                  onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                  placeholder="https://exemple.com"
                  data-testid="input-credential-url"
                />
              </div>
              
              <div>
                <Label>Identifiant</Label>
                <Input
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder="username"
                  data-testid="input-credential-username"
                />
              </div>
              
              <div>
                <Label>Mot de passe *</Label>
                <Input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="••••••••"
                  data-testid="input-credential-password"
                />
              </div>
              
              <div className="col-span-2">
                <Label>Notes</Label>
                <Textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Notes additionnelles..."
                  rows={3}
                  data-testid="textarea-credential-notes"
                />
              </div>
            </div>
          </div>
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsCreateModalOpen(false);
                setIsEditModalOpen(false);
                setEditingCredential(null);
                resetForm();
              }}
              data-testid="button-cancel"
            >
              Annuler
            </Button>
            <Button 
              onClick={isEditModalOpen ? handleUpdate : handleCreate}
              disabled={!formData.name || !formData.password}
              data-testid="button-save"
            >
              {isEditModalOpen ? "Mettre à jour" : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
