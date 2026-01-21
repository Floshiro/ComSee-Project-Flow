import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Search, Mail, Phone, Building2, MapPin, Edit, MoreHorizontal, Package, Users, FolderOpen, Trash2, User, Upload, LayoutGrid, List } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertClientSchema, type Client, type InsertClient } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { ProductAssignmentModal } from "@/components/ProductAssignmentModal";
import { ClientContactsModal } from "@/components/ClientContactsModal";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";

export default function Clients() {
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  
  // Récupérer les clients depuis l'API
  const { data: clients = [], isLoading } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
    queryFn: async () => {
      const response = await fetch('/api/clients');
      if (!response.ok) {
        throw new Error('Failed to fetch clients');
      }
      return response.json();
    },
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState<"cards" | "list">("cards");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [productAssignmentClient, setProductAssignmentClient] = useState<Client | null>(null);
  const [contactsClient, setContactsClient] = useState<Client | null>(null);
  const { toast } = useToast();

  // Mutation pour créer un nouveau client
  const createClientMutation = useMutation({
    mutationFn: async (clientData: InsertClient) => {
      const response = await fetch('/api/clients', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...clientData,
          ownerId: "admin-user",
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create client');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      setIsCreateModalOpen(false);
      form.reset();
      toast({
        title: "Succès",
        description: "Client créé avec succès !",
      });
    },
    onError: (error) => {
      console.error('Error creating client:', error);
      toast({
        title: "Erreur",
        description: "Échec de la création du client. Veuillez réessayer.",
        variant: "destructive",
      });
    },
  });

  // Mutation pour modifier un client existant
  const updateClientMutation = useMutation({
    mutationFn: async ({ id, clientData }: { id: number; clientData: InsertClient }) => {
      const response = await fetch(`/api/clients/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(clientData),
      });

      if (!response.ok) {
        throw new Error('Failed to update client');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      setIsEditModalOpen(false);
      setEditingClient(null);
      editForm.reset();
      toast({
        title: "Succès",
        description: "Client modifié avec succès !",
      });
    },
    onError: (error) => {
      console.error('Error updating client:', error);
      toast({
        title: "Erreur",
        description: "Échec de la modification du client. Veuillez réessayer.",
        variant: "destructive",
      });
    },
  });

  // Mutation pour supprimer un client
  const deleteClientMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/clients/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete client');
      }

      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      toast({
        title: "Succès",
        description: "Client supprimé avec succès !",
      });
    },
    onError: (error) => {
      console.error('Error deleting client:', error);
      toast({
        title: "Erreur",
        description: "Échec de la suppression du client. Veuillez réessayer.",
        variant: "destructive",
      });
    },
  });

  // Mutation pour importer des clients depuis CSV
  const importCsvMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/clients/import-csv', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to import CSV');
      }

      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      setIsImportModalOpen(false);
      setImportFile(null);
      toast({
        title: "Import réussi",
        description: `${data.clientsCreated} clients créés, ${data.assignmentsCreated} produits assignés`,
      });
    },
    onError: (error: any) => {
      console.error('Error importing CSV:', error);
      toast({
        title: "Erreur",
        description: error.message || "Échec de l'import du CSV. Veuillez réessayer.",
        variant: "destructive",
      });
    },
  });

  const handleImportCsv = () => {
    if (!importFile) {
      toast({
        title: "Erreur",
        description: "Veuillez sélectionner un fichier CSV",
        variant: "destructive",
      });
      return;
    }
    importCsvMutation.mutate(importFile);
  };

  const form = useForm<InsertClient>({
    resolver: zodResolver(insertClientSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      company: "",
      address: "",
      status: "active",
      notes: "",
      ownerId: "admin-user",
    },
  });

  const editForm = useForm<InsertClient>({
    resolver: zodResolver(insertClientSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      company: "",
      address: "",
      status: "active",
      notes: "",
      ownerId: "admin-user",
    },
  });

  const filteredClients = clients
    .filter(client =>
      client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.company?.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => {
      const nameA = (a.company || a.name).toLowerCase();
      const nameB = (b.company || b.name).toLowerCase();
      return nameA.localeCompare(nameB, 'fr');
    });

  const getInitials = (name: string) => {
    return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-green-500";
      case "inactive":
        return "bg-gray-500";
      default:
        return "bg-blue-500";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "active":
        return "Actif";
      case "inactive":
        return "Inactif";
      default:
        return "Actif";
    }
  };

  const onSubmit = (data: InsertClient) => {
    // Utiliser le nom de l'entreprise comme nom si pas défini
    const clientData = {
      ...data,
      name: data.name || data.company || "Client"
    };
    createClientMutation.mutate(clientData);
  };

  const onEditSubmit = (data: InsertClient) => {
    console.log("=== Edit Form Submitted ===");
    console.log("Form data:", data);
    console.log("Form errors:", editForm.formState.errors);
    console.log("Editing client:", editingClient);
    
    if (editingClient) {
      // Utiliser le nom de l'entreprise comme nom si pas défini
      const clientData = {
        ...data,
        name: data.name || data.company || editingClient.name
      };
      console.log("Sending to server:", clientData);
      updateClientMutation.mutate({ id: editingClient.id, clientData });
    }
  };
  
  // Log validation errors
  if (Object.keys(editForm.formState.errors).length > 0) {
    console.log("Edit form validation errors:", editForm.formState.errors);
  }

  const handleEditClient = (client: Client) => {
    setEditingClient(client);
    editForm.reset({
      name: client.name,
      email: client.email ?? "",
      phone: client.phone ?? "",
      company: client.company ?? "",
      address: client.address ?? "",
      status: client.status,
      notes: client.notes ?? "",
      ownerId: client.ownerId,
    });
    setIsEditModalOpen(true);
  };

  const handleDeleteClient = (client: Client) => {
    if (confirm(`Êtes-vous sûr de vouloir supprimer le client "${client.company || client.name}" ? Cette action est irréversible.`)) {
      deleteClientMutation.mutate(client.id);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Clients</h1>
            <p className="text-muted-foreground">Gérez vos clients et prospects</p>
          </div>
        
          <div className="flex gap-2">
            <Dialog open={isImportModalOpen} onOpenChange={setIsImportModalOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" data-testid="button-import-csv">
                  <Upload className="h-4 w-4 mr-2" />
                  Importer CSV
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Importer clients depuis CSV</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="border-2 border-dashed rounded-lg p-6 text-center">
                    <Input
                      type="file"
                      accept=".csv"
                      onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                      data-testid="input-csv-file"
                    />
                    {importFile && (
                      <p className="mt-2 text-sm text-muted-foreground" data-testid="text-selected-file">
                        Fichier sélectionné: {importFile.name}
                      </p>
                    )}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    <p className="font-semibold mb-2">Format attendu du CSV :</p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>Séparateur : point-virgule (;)</li>
                      <li>Colonne "Task Name" : nom du client</li>
                      <li>Colonnes produits : Site, Abonnement, Community, Social Ads, Google Ads, Pack Wedoor, Pack Réputation, SEO, Pack Print</li>
                    </ul>
                  </div>
                  <div className="flex justify-end space-x-2">
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={() => {
                        setIsImportModalOpen(false);
                        setImportFile(null);
                      }}
                      data-testid="button-cancel-import"
                    >
                      Annuler
                    </Button>
                    <Button 
                      onClick={handleImportCsv}
                      disabled={!importFile || importCsvMutation.isPending}
                      data-testid="button-confirm-import"
                    >
                      {importCsvMutation.isPending ? "Import en cours..." : "Importer"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Nouveau Client
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Nouveau Client</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="company"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom de l'entreprise *</FormLabel>
                      <FormControl>
                        <Input placeholder="TechCorp SAS" {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Adresse</FormLabel>
                      <FormControl>
                        <Textarea placeholder="123 rue de la Paix, 75001 Paris" {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Statut</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="active">Actif</SelectItem>
                            <SelectItem value="inactive">Inactif</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Informations supplémentaires..." {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="flex justify-end space-x-2">
                  <Button type="button" variant="outline" onClick={() => setIsCreateModalOpen(false)}>
                    Annuler
                  </Button>
                  <Button type="submit" disabled={createClientMutation.isPending}>
                    {createClientMutation.isPending ? "Création..." : "Créer Client"}
                  </Button>
                </div>
              </form>
            </Form>
              </DialogContent>
            </Dialog>
          </div>
          
          {/* Modal d'édition de client */}
          <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Modifier Client</DialogTitle>
            </DialogHeader>
            <Form {...editForm}>
              <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
                {/* Hidden field for ownerId */}
                <input type="hidden" {...editForm.register("ownerId")} />
                
                <FormField
                  control={editForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom du client</FormLabel>
                      <FormControl>
                        <Input placeholder="Nom du client" {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={editForm.control}
                  name="company"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Entreprise</FormLabel>
                      <FormControl>
                        <Input placeholder="TechCorp" {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={editForm.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Adresse</FormLabel>
                      <FormControl>
                        <Textarea placeholder="123 rue de la Paix, 75001 Paris" {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={editForm.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Statut</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="active">Actif</SelectItem>
                            <SelectItem value="inactive">Inactif</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <FormField
                  control={editForm.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Informations supplémentaires..." {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="flex justify-end space-x-2">
                  <Button type="button" variant="outline" onClick={() => setIsEditModalOpen(false)}>
                    Annuler
                  </Button>
                  <Button type="submit" disabled={updateClientMutation.isPending}>
                    {updateClientMutation.isPending ? "Modification..." : "Modifier Client"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
          </Dialog>
        </div>

        <div className="flex items-center space-x-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher des clients..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
              data-testid="input-search-clients"
            />
          </div>
          
          <div className="flex items-center space-x-2">
            <Badge variant="outline">{filteredClients.length} clients</Badge>
            
            <div className="flex border rounded-md">
              <Button
                variant={viewMode === "cards" ? "default" : "ghost"}
                size="sm"
                onClick={() => setViewMode("cards")}
                className="rounded-r-none"
                data-testid="button-view-cards"
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === "list" ? "default" : "ghost"}
                size="sm"
                onClick={() => setViewMode("list")}
                className="rounded-l-none"
                data-testid="button-view-list"
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Vue Cartes */}
        {viewMode === "cards" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredClients.map((client) => (
              <Card key={client.id} className="hover:shadow-md transition-shadow" data-testid={`card-client-${client.id}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <Avatar>
                        <AvatarImage src="" alt={client.name} />
                        <AvatarFallback>{getInitials(client.company || client.name)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <CardTitle className="text-lg">{client.company || client.name}</CardTitle>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <Badge 
                        variant={client.status === "active" ? "default" : "secondary"}
                        className={`${getStatusColor(client.status)} text-white`}
                      >
                        {getStatusLabel(client.status)}
                      </Badge>
                      <Button variant="ghost" size="sm">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                
                <CardContent className="pt-0">
                  <div className="space-y-2">
                    {client.address && (
                      <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                        <MapPin className="h-4 w-4" />
                        <span className="truncate">{client.address}</span>
                      </div>
                    )}
                    
                    {client.notes && (
                      <div className="mt-3 p-2 bg-muted rounded-sm">
                        <p className="text-sm text-muted-foreground">{client.notes}</p>
                      </div>
                    )}
                  </div>
                  
                  <div className="mt-4 space-y-3">
                    <p className="text-xs text-muted-foreground">
                      Client depuis {client.createdAt ? new Date(client.createdAt).toLocaleDateString('fr-FR', { 
                        year: 'numeric', 
                        month: 'short' 
                      }) : 'Date inconnue'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button 
                        variant="default" 
                        size="sm"
                        onClick={() => setLocation(`/clients/${client.id}`)}
                        data-testid={`button-view-client-${client.id}`}
                      >
                        <User className="h-4 w-4 mr-1" />
                        Fiche d'identité
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => setLocation(`/client-documents?clientId=${client.id}`)}
                      >
                        <FolderOpen className="h-4 w-4 mr-1" />
                        Dossier
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleEditClient(client)}
                      >
                        <Edit className="h-4 w-4 mr-1" />
                        Modifier
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => setContactsClient(client)}
                      >
                        <Users className="h-4 w-4 mr-1" />
                        Contacts
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => setProductAssignmentClient(client)}
                      >
                        <Package className="h-4 w-4 mr-1" />
                        Produits
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleDeleteClient(client)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Supprimer
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Vue Liste */}
        {viewMode === "list" && (
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[300px]">Entreprise</TableHead>
                  <TableHead>Adresse</TableHead>
                  <TableHead className="w-[100px]">Statut</TableHead>
                  <TableHead className="w-[120px]">Client depuis</TableHead>
                  <TableHead className="text-right w-[200px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredClients.map((client) => (
                  <TableRow key={client.id} data-testid={`row-client-${client.id}`}>
                    <TableCell>
                      <div className="flex items-center space-x-3">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src="" alt={client.name} />
                          <AvatarFallback className="text-xs">{getInitials(client.company || client.name)}</AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">{client.company || client.name}</p>
                          {client.notes && (
                            <p className="text-xs text-muted-foreground truncate max-w-[200px]">{client.notes}</p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {client.address && (
                        <span className="text-sm text-muted-foreground truncate block max-w-[250px]">
                          {client.address}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant={client.status === "active" ? "default" : "secondary"}
                        className={`${getStatusColor(client.status)} text-white`}
                      >
                        {getStatusLabel(client.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {client.createdAt ? new Date(client.createdAt).toLocaleDateString('fr-FR', { 
                        year: 'numeric', 
                        month: 'short' 
                      }) : '-'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => setLocation(`/clients/${client.id}`)}
                          title="Fiche d'identité"
                        >
                          <User className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => setLocation(`/client-documents?clientId=${client.id}`)}
                          title="Dossier"
                        >
                          <FolderOpen className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleEditClient(client)}
                          title="Modifier"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => setContactsClient(client)}
                          title="Contacts"
                        >
                          <Users className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => setProductAssignmentClient(client)}
                          title="Produits"
                        >
                          <Package className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleDeleteClient(client)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          title="Supprimer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {filteredClients.length === 0 && (
          <div className="text-center py-12">
          <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">Aucun client trouvé</h3>
          <p className="text-muted-foreground mb-4">
            {searchTerm ? "Aucun client ne correspond à votre recherche" : "Commencez par ajouter votre premier client"}
          </p>
          {!searchTerm && (
            <Button onClick={() => setIsCreateModalOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Ajouter un client
            </Button>
          )}
          </div>
        )}

        {/* Product Assignment Modal */}
        {productAssignmentClient && (
          <ProductAssignmentModal
            client={productAssignmentClient}
            isOpen={true}
            onClose={() => setProductAssignmentClient(null)}
          />
        )}
        
        {/* Contacts Modal */}
        {contactsClient && (
          <ClientContactsModal
            client={contactsClient}
            isOpen={true}
            onClose={() => setContactsClient(null)}
          />
        )}
      </div>
    </div>
  );
}