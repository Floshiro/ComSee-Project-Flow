import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  ArrowLeft, 
  Mail, 
  Phone, 
  Building2, 
  MapPin, 
  Edit, 
  User,
  FolderOpen,
  CheckSquare,
  Package,
  Users,
  FileText,
  Info,
  Smartphone,
  Star
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertClientSchema, type Client, type InsertClient, type Project, type Task, type ClientContact, type ClientLifecycle } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect, useRef } from "react";
import { queryClient } from "@/lib/queryClient";
import { ProductAssignmentModal } from "@/components/ProductAssignmentModal";
import { ClientContactsModal } from "@/components/ClientContactsModal";

export default function ClientDetail() {
  const [, params] = useRoute("/clients/:id");
  const [, setLocation] = useLocation();
  const clientId = params?.id ? parseInt(params.id) : null;
  const { toast } = useToast();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [productAssignmentOpen, setProductAssignmentOpen] = useState(false);
  const [contactsModalOpen, setContactsModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);
  const lastInitializedClientId = useRef<number | null>(null);

  // Récupérer les détails du client
  const { data: client, isLoading: clientLoading } = useQuery<Client>({
    queryKey: ["/api/clients", clientId],
    queryFn: async () => {
      const response = await fetch(`/api/clients/${clientId}`);
      if (!response.ok) throw new Error("Failed to fetch client");
      return response.json();
    },
    enabled: !!clientId,
  });

  // Récupérer les projets du client
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
    queryFn: async () => {
      const response = await fetch("/api/projects");
      if (!response.ok) throw new Error("Failed to fetch projects");
      return response.json();
    },
  });

  // Récupérer les tâches du client
  const { data: tasks = [] } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
    queryFn: async () => {
      const response = await fetch("/api/tasks");
      if (!response.ok) throw new Error("Failed to fetch tasks");
      return response.json();
    },
  });

  // Récupérer les contacts du client
  const { data: contacts = [] } = useQuery<ClientContact[]>({
    queryKey: [`/api/client-contacts/${clientId}`],
    queryFn: async () => {
      const response = await fetch(`/api/client-contacts/${clientId}`);
      if (!response.ok) throw new Error("Failed to fetch contacts");
      return response.json();
    },
    enabled: !!clientId,
  });

  // Récupérer les documents du cycle de vie client
  const { data: lifecycleDocuments = [] } = useQuery<ClientLifecycle[]>({
    queryKey: ["/api/client-lifecycle"],
    queryFn: async () => {
      const response = await fetch("/api/client-lifecycle");
      if (!response.ok) throw new Error("Failed to fetch lifecycle documents");
      return response.json();
    },
  });

  // Filtrer les projets et tâches du client
  const clientProjects = projects.filter((p) => p.clientId === clientId);
  const clientTasks = tasks.filter((t) => t.clientId === clientId);
  
  // Filtrer les documents du cycle de vie pour ce client
  const clientLifecycleDocs = lifecycleDocuments.filter((doc) => doc.clientId === clientId);

  // Formulaire d'édition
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
      seoContext: "",
      reportContent: "",
      additionalInfo: "",
    },
  });

  // Mettre à jour les valeurs par défaut quand le client est chargé
  useEffect(() => {
    if (client && client.id !== lastInitializedClientId.current) {
      lastInitializedClientId.current = client.id;
      editForm.reset({
        name: client.name,
        email: client.email ?? "",
        phone: client.phone ?? "",
        company: client.company ?? "",
        address: client.address ?? "",
        status: client.status,
        notes: client.notes ?? "",
        seoContext: client.seoContext ?? "",
        reportContent: client.reportContent ?? "",
        additionalInfo: client.additionalInfo ?? "",
      });
    }
  }, [client]);

  // Mutation pour modifier le client
  const updateClientMutation = useMutation({
    mutationFn: async (clientData: InsertClient) => {
      const response = await fetch(`/api/clients/${clientId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(clientData),
      });
      if (!response.ok) throw new Error("Failed to update client");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", clientId] });
      setIsEditModalOpen(false);
      toast({
        title: "Succès",
        description: "Client modifié avec succès !",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Échec de la modification du client.",
        variant: "destructive",
      });
    },
  });

  const onEditSubmit = (data: InsertClient) => {
    updateClientMutation.mutate(data);
  };

  // Mutation pour le compte rendu
  const updateReportMutation = useMutation({
    mutationFn: async (reportContent: string) => {
      const response = await fetch(`/api/clients/${clientId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportContent }),
      });
      if (!response.ok) throw new Error("Failed to update report");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", clientId] });
      setIsReportModalOpen(false);
      toast({
        title: "Succès",
        description: "Compte rendu mis à jour avec succès !",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Échec de la mise à jour du compte rendu.",
        variant: "destructive",
      });
    },
  });

  // Mutation pour les infos complémentaires
  const updateInfoMutation = useMutation({
    mutationFn: async (additionalInfo: string) => {
      const response = await fetch(`/api/clients/${clientId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ additionalInfo }),
      });
      if (!response.ok) throw new Error("Failed to update info");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", clientId] });
      setIsInfoModalOpen(false);
      toast({
        title: "Succès",
        description: "Informations complémentaires mises à jour avec succès !",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Échec de la mise à jour des informations.",
        variant: "destructive",
      });
    },
  });

  if (!clientId) {
    return (
      <div className="container mx-auto p-6">
        <p className="text-red-500">ID client invalide</p>
      </div>
    );
  }

  if (clientLoading) {
    return (
      <div className="container mx-auto p-6">
        <p>Chargement...</p>
      </div>
    );
  }

  if (!client) {
    return (
      <div className="container mx-auto p-6">
        <p className="text-red-500">Client non trouvé</p>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-green-100 text-green-800";
      case "inactive":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "active":
        return "Actif";
      case "inactive":
        return "Inactif";
      default:
        return status;
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* En-tête */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLocation("/clients")}
            data-testid="button-back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Fiche d'identité</h1>
            <p className="text-gray-600">{client.name}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setIsEditModalOpen(true)}
            data-testid="button-edit-client"
          >
            <Edit className="h-4 w-4 mr-2" />
            Modifier
          </Button>
        </div>
      </div>

      {/* Fiche d'identité principale */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Informations générales
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <p className="text-sm font-medium text-gray-500">Nom</p>
              <p className="text-lg font-semibold text-gray-900">{client.name}</p>
            </div>
            
            <div>
              <p className="text-sm font-medium text-gray-500">Statut</p>
              <Badge className={getStatusColor(client.status)}>
                {getStatusLabel(client.status)}
              </Badge>
            </div>

            {client.email && (
              <div>
                <p className="text-sm font-medium text-gray-500 flex items-center gap-1">
                  <Mail className="h-4 w-4" />
                  Email
                </p>
                <p className="text-gray-900">{client.email}</p>
              </div>
            )}

            {client.phone && (
              <div>
                <p className="text-sm font-medium text-gray-500 flex items-center gap-1">
                  <Phone className="h-4 w-4" />
                  Téléphone
                </p>
                <p className="text-gray-900">{client.phone}</p>
              </div>
            )}

            {client.company && (
              <div>
                <p className="text-sm font-medium text-gray-500 flex items-center gap-1">
                  <Building2 className="h-4 w-4" />
                  Entreprise
                </p>
                <p className="text-gray-900">{client.company}</p>
              </div>
            )}

            {client.address && (
              <div>
                <p className="text-sm font-medium text-gray-500 flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  Adresse
                </p>
                <p className="text-gray-900">{client.address}</p>
              </div>
            )}
          </div>

          {client.notes && (
            <div className="mt-6 pt-6 border-t">
              <p className="text-sm font-medium text-gray-500 mb-2">Notes</p>
              <p className="text-gray-900 whitespace-pre-wrap">{client.notes}</p>
            </div>
          )}

          {client.seoContext && (
            <div className="mt-6 pt-6 border-t">
              <p className="text-sm font-medium text-gray-500 mb-2 flex items-center gap-1">
                <FileText className="h-4 w-4" />
                Contexte SEO
              </p>
              <p className="text-gray-900 whitespace-pre-wrap">{client.seoContext}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Onglets pour projets, tâches, produits, contacts */}
      <Tabs defaultValue="projects" className="w-full">
        <TabsList>
          <TabsTrigger value="projects">
            <FolderOpen className="h-4 w-4 mr-2" />
            Projets ({clientProjects.length})
          </TabsTrigger>
          <TabsTrigger value="tasks">
            <CheckSquare className="h-4 w-4 mr-2" />
            Tâches ({clientTasks.length})
          </TabsTrigger>
          <TabsTrigger value="products">
            <Package className="h-4 w-4 mr-2" />
            Produits
          </TabsTrigger>
          <TabsTrigger value="contacts">
            <Users className="h-4 w-4 mr-2" />
            Contacts
          </TabsTrigger>
          <TabsTrigger value="documents-projets">
            <FileText className="h-4 w-4 mr-2" />
            Documents projets
          </TabsTrigger>
          <TabsTrigger value="compte-rendu">
            <FileText className="h-4 w-4 mr-2" />
            Compte rendu
          </TabsTrigger>
          <TabsTrigger value="infos">
            <Info className="h-4 w-4 mr-2" />
            Infos
          </TabsTrigger>
        </TabsList>

        <TabsContent value="projects" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Projets assignés</h3>
          </div>
          {clientProjects.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-gray-500">
                Aucun projet assigné à ce client
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {clientProjects.map((project) => (
                <Card key={project.id} className="cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => setLocation(`/projects/${project.id}`)}
                  data-testid={`card-project-${project.id}`}
                >
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: project.color }}
                      />
                      {project.name}
                    </CardTitle>
                  </CardHeader>
                  {project.description && (
                    <CardContent>
                      <p className="text-sm text-gray-600">{project.description}</p>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="tasks" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Tâches assignées</h3>
          </div>
          {clientTasks.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-gray-500">
                Aucune tâche assignée à ce client
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {clientTasks.map((task) => (
                <Card key={task.id} data-testid={`card-task-${task.id}`}>
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">{task.title}</p>
                        {task.description && (
                          <p className="text-sm text-gray-600 mt-1">{task.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{task.status}</Badge>
                        <Badge variant="outline">{task.priority}</Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="products" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Produits assignés</h3>
            <Button
              onClick={() => setProductAssignmentOpen(true)}
              data-testid="button-assign-products"
            >
              <Package className="h-4 w-4 mr-2" />
              Gérer les produits
            </Button>
          </div>
          <Card>
            <CardContent className="py-8 text-center text-gray-500">
              Cliquez sur "Gérer les produits" pour assigner des produits à ce client
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contacts" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Contacts liés</h3>
            <Button
              onClick={() => setContactsModalOpen(true)}
              data-testid="button-manage-contacts"
            >
              <Users className="h-4 w-4 mr-2" />
              Gérer les contacts
            </Button>
          </div>
          
          {contacts.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-gray-500">
                <User className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Aucun contact pour ce client</p>
                <Button 
                  variant="outline" 
                  className="mt-4"
                  onClick={() => setContactsModalOpen(true)}
                  data-testid="button-add-first-contact"
                >
                  Ajouter le premier contact
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {contacts.map((contact) => (
                <Card key={contact.id} data-testid={`contact-card-${contact.id}`}>
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h4 className="font-semibold text-lg">
                            {contact.firstName} {contact.lastName}
                          </h4>
                          {contact.isPrimary && (
                            <Badge variant="default" className="bg-yellow-500">
                              <Star className="h-3 w-3 mr-1" />
                              Principal
                            </Badge>
                          )}
                          <Badge variant="outline">{contact.role}</Badge>
                          {!contact.isActive && (
                            <Badge variant="secondary">Inactif</Badge>
                          )}
                        </div>
                        
                        {contact.position && (
                          <p className="text-sm text-muted-foreground mb-2">{contact.position}</p>
                        )}
                        
                        <div className="flex flex-wrap gap-4 text-sm">
                          {contact.email && (
                            <div className="flex items-center gap-1 text-muted-foreground">
                              <Mail className="h-3 w-3" />
                              <a href={`mailto:${contact.email}`} className="hover:underline">
                                {contact.email}
                              </a>
                            </div>
                          )}
                          {contact.phone && (
                            <div className="flex items-center gap-1 text-muted-foreground">
                              <Phone className="h-3 w-3" />
                              <a href={`tel:${contact.phone}`} className="hover:underline">
                                {contact.phone}
                              </a>
                            </div>
                          )}
                          {contact.mobile && (
                            <div className="flex items-center gap-1 text-muted-foreground">
                              <Smartphone className="h-3 w-3" />
                              <a href={`tel:${contact.mobile}`} className="hover:underline">
                                {contact.mobile}
                              </a>
                            </div>
                          )}
                        </div>
                        
                        {contact.notes && (
                          <p className="text-sm text-muted-foreground mt-2 italic">{contact.notes}</p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="documents-projets" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Documents projets clients</h3>
          </div>
          
          {clientLifecycleDocs.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-gray-500">
                <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Aucun document pour ce client</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              {/* Découverte */}
              {clientLifecycleDocs.filter(doc => doc.stage === "discovery").length > 0 && (
                <div>
                  <h4 className="text-md font-semibold mb-3 flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Découverte
                  </h4>
                  <div className="grid gap-3">
                    {clientLifecycleDocs
                      .filter(doc => doc.stage === "discovery")
                      .map((doc) => (
                        <Card key={doc.id} data-testid={`doc-card-${doc.id}`}>
                          <CardContent className="p-4">
                            <div className="space-y-3">
                              <div className="flex items-center gap-2">
                                <h5 className="font-medium text-gray-900">{doc.title}</h5>
                                <Badge variant="outline">{doc.status}</Badge>
                                <Badge variant="outline">{doc.priority}</Badge>
                              </div>
                              
                              {doc.description && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Description : </span>
                                  <span className="text-sm text-gray-600">{doc.description}</span>
                                </div>
                              )}
                              
                              {doc.businessContext && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Contexte métier : </span>
                                  <span className="text-sm text-gray-600">{doc.businessContext}</span>
                                </div>
                              )}
                              
                              {doc.objectives && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Objectifs : </span>
                                  <span className="text-sm text-gray-600">{doc.objectives}</span>
                                </div>
                              )}
                              
                              {doc.budget && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Budget : </span>
                                  <span className="text-sm text-gray-600">{doc.budget}</span>
                                </div>
                              )}
                              
                              {doc.timeline && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Timeline : </span>
                                  <span className="text-sm text-gray-600">{doc.timeline}</span>
                                </div>
                              )}
                              
                              {doc.contactPerson && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Personne de contact : </span>
                                  <span className="text-sm text-gray-600">{doc.contactPerson}</span>
                                </div>
                              )}
                              
                              {doc.companyPresentation && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Présentation entreprise : </span>
                                  <span className="text-sm text-gray-600">{doc.companyPresentation}</span>
                                </div>
                              )}
                              
                              {doc.businessObjectives && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Objectifs business : </span>
                                  <span className="text-sm text-gray-600">{doc.businessObjectives}</span>
                                </div>
                              )}
                              
                              {doc.currentProblem && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Problème actuel : </span>
                                  <span className="text-sm text-gray-600">{doc.currentProblem}</span>
                                </div>
                              )}
                              
                              {doc.longTermVision && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Vision long terme : </span>
                                  <span className="text-sm text-gray-600">{doc.longTermVision}</span>
                                </div>
                              )}
                              
                              {doc.mainTargets && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Cibles principales : </span>
                                  <span className="text-sm text-gray-600">{doc.mainTargets}</span>
                                </div>
                              )}
                              
                              {doc.mainProductsServices && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Produits/Services principaux : </span>
                                  <span className="text-sm text-gray-600">{doc.mainProductsServices}</span>
                                </div>
                              )}
                              
                              {doc.uniqueDifferentiators && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Différenciateurs uniques : </span>
                                  <span className="text-sm text-gray-600">{doc.uniqueDifferentiators}</span>
                                </div>
                              )}
                              
                              {doc.existingBrandingAssets && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Assets de branding existants : </span>
                                  <span className="text-sm text-gray-600">{doc.existingBrandingAssets}</span>
                                </div>
                              )}
                              
                              {doc.currentWebState && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">État actuel du site web : </span>
                                  <span className="text-sm text-gray-600">{doc.currentWebState}</span>
                                </div>
                              )}
                              
                              {doc.expectedFeatures && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Fonctionnalités attendues : </span>
                                  <span className="text-sm text-gray-600">{doc.expectedFeatures}</span>
                                </div>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                  </div>
                </div>
              )}

              {/* Proposition */}
              {clientLifecycleDocs.filter(doc => doc.stage === "quote").length > 0 && (
                <div>
                  <h4 className="text-md font-semibold mb-3 flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Proposition
                  </h4>
                  <div className="grid gap-3">
                    {clientLifecycleDocs
                      .filter(doc => doc.stage === "quote")
                      .map((doc) => (
                        <Card key={doc.id} data-testid={`doc-card-${doc.id}`}>
                          <CardContent className="p-4">
                            <div className="space-y-3">
                              <div className="flex items-center gap-2">
                                <h5 className="font-medium text-gray-900">{doc.title}</h5>
                                <Badge variant="outline">{doc.status}</Badge>
                                <Badge variant="outline">{doc.priority}</Badge>
                              </div>
                              
                              {doc.description && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Description : </span>
                                  <span className="text-sm text-gray-600">{doc.description}</span>
                                </div>
                              )}
                              
                              {doc.businessContext && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Contexte métier : </span>
                                  <span className="text-sm text-gray-600">{doc.businessContext}</span>
                                </div>
                              )}
                              
                              {doc.objectives && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Objectifs : </span>
                                  <span className="text-sm text-gray-600">{doc.objectives}</span>
                                </div>
                              )}
                              
                              {doc.budget && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Budget : </span>
                                  <span className="text-sm text-gray-600">{doc.budget}</span>
                                </div>
                              )}
                              
                              {doc.timeline && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Timeline : </span>
                                  <span className="text-sm text-gray-600">{doc.timeline}</span>
                                </div>
                              )}
                              
                              {doc.contactPerson && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Personne de contact : </span>
                                  <span className="text-sm text-gray-600">{doc.contactPerson}</span>
                                </div>
                              )}
                              
                              {doc.companyPresentation && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Présentation entreprise : </span>
                                  <span className="text-sm text-gray-600">{doc.companyPresentation}</span>
                                </div>
                              )}
                              
                              {doc.businessObjectives && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Objectifs business : </span>
                                  <span className="text-sm text-gray-600">{doc.businessObjectives}</span>
                                </div>
                              )}
                              
                              {doc.currentProblem && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Problème actuel : </span>
                                  <span className="text-sm text-gray-600">{doc.currentProblem}</span>
                                </div>
                              )}
                              
                              {doc.longTermVision && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Vision long terme : </span>
                                  <span className="text-sm text-gray-600">{doc.longTermVision}</span>
                                </div>
                              )}
                              
                              {doc.mainTargets && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Cibles principales : </span>
                                  <span className="text-sm text-gray-600">{doc.mainTargets}</span>
                                </div>
                              )}
                              
                              {doc.mainProductsServices && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Produits/Services principaux : </span>
                                  <span className="text-sm text-gray-600">{doc.mainProductsServices}</span>
                                </div>
                              )}
                              
                              {doc.uniqueDifferentiators && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Différenciateurs uniques : </span>
                                  <span className="text-sm text-gray-600">{doc.uniqueDifferentiators}</span>
                                </div>
                              )}
                              
                              {doc.existingBrandingAssets && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Assets de branding existants : </span>
                                  <span className="text-sm text-gray-600">{doc.existingBrandingAssets}</span>
                                </div>
                              )}
                              
                              {doc.currentWebState && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">État actuel du site web : </span>
                                  <span className="text-sm text-gray-600">{doc.currentWebState}</span>
                                </div>
                              )}
                              
                              {doc.expectedFeatures && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Fonctionnalités attendues : </span>
                                  <span className="text-sm text-gray-600">{doc.expectedFeatures}</span>
                                </div>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                  </div>
                </div>
              )}

              {/* Onboarding */}
              {clientLifecycleDocs.filter(doc => doc.stage === "onboarding").length > 0 && (
                <div>
                  <h4 className="text-md font-semibold mb-3 flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Onboarding
                  </h4>
                  <div className="grid gap-3">
                    {clientLifecycleDocs
                      .filter(doc => doc.stage === "onboarding")
                      .map((doc) => (
                        <Card key={doc.id} data-testid={`doc-card-${doc.id}`}>
                          <CardContent className="p-4">
                            <div className="space-y-3">
                              <div className="flex items-center gap-2">
                                <h5 className="font-medium text-gray-900">{doc.title}</h5>
                                <Badge variant="outline">{doc.status}</Badge>
                                <Badge variant="outline">{doc.priority}</Badge>
                              </div>
                              
                              {doc.description && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Description : </span>
                                  <span className="text-sm text-gray-600">{doc.description}</span>
                                </div>
                              )}
                              
                              {doc.businessContext && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Contexte métier : </span>
                                  <span className="text-sm text-gray-600">{doc.businessContext}</span>
                                </div>
                              )}
                              
                              {doc.objectives && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Objectifs : </span>
                                  <span className="text-sm text-gray-600">{doc.objectives}</span>
                                </div>
                              )}
                              
                              {doc.budget && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Budget : </span>
                                  <span className="text-sm text-gray-600">{doc.budget}</span>
                                </div>
                              )}
                              
                              {doc.timeline && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Timeline : </span>
                                  <span className="text-sm text-gray-600">{doc.timeline}</span>
                                </div>
                              )}
                              
                              {doc.contactPerson && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Personne de contact : </span>
                                  <span className="text-sm text-gray-600">{doc.contactPerson}</span>
                                </div>
                              )}
                              
                              {doc.companyPresentation && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Présentation entreprise : </span>
                                  <span className="text-sm text-gray-600">{doc.companyPresentation}</span>
                                </div>
                              )}
                              
                              {doc.businessObjectives && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Objectifs business : </span>
                                  <span className="text-sm text-gray-600">{doc.businessObjectives}</span>
                                </div>
                              )}
                              
                              {doc.currentProblem && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Problème actuel : </span>
                                  <span className="text-sm text-gray-600">{doc.currentProblem}</span>
                                </div>
                              )}
                              
                              {doc.longTermVision && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Vision long terme : </span>
                                  <span className="text-sm text-gray-600">{doc.longTermVision}</span>
                                </div>
                              )}
                              
                              {doc.mainTargets && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Cibles principales : </span>
                                  <span className="text-sm text-gray-600">{doc.mainTargets}</span>
                                </div>
                              )}
                              
                              {doc.mainProductsServices && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Produits/Services principaux : </span>
                                  <span className="text-sm text-gray-600">{doc.mainProductsServices}</span>
                                </div>
                              )}
                              
                              {doc.uniqueDifferentiators && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Différenciateurs uniques : </span>
                                  <span className="text-sm text-gray-600">{doc.uniqueDifferentiators}</span>
                                </div>
                              )}
                              
                              {doc.existingBrandingAssets && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Assets de branding existants : </span>
                                  <span className="text-sm text-gray-600">{doc.existingBrandingAssets}</span>
                                </div>
                              )}
                              
                              {doc.currentWebState && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">État actuel du site web : </span>
                                  <span className="text-sm text-gray-600">{doc.currentWebState}</span>
                                </div>
                              )}
                              
                              {doc.expectedFeatures && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Fonctionnalités attendues : </span>
                                  <span className="text-sm text-gray-600">{doc.expectedFeatures}</span>
                                </div>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                  </div>
                </div>
              )}

              {/* Cahier des charges */}
              {clientLifecycleDocs.filter(doc => doc.stage === "specification").length > 0 && (
                <div>
                  <h4 className="text-md font-semibold mb-3 flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Cahier des charges
                  </h4>
                  <div className="grid gap-3">
                    {clientLifecycleDocs
                      .filter(doc => doc.stage === "specification")
                      .map((doc) => (
                        <Card key={doc.id} data-testid={`doc-card-${doc.id}`}>
                          <CardContent className="p-4">
                            <div className="space-y-3">
                              <div className="flex items-center gap-2">
                                <h5 className="font-medium text-gray-900">{doc.title}</h5>
                                <Badge variant="outline">{doc.status}</Badge>
                                <Badge variant="outline">{doc.priority}</Badge>
                              </div>
                              
                              {doc.description && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Description : </span>
                                  <span className="text-sm text-gray-600">{doc.description}</span>
                                </div>
                              )}
                              
                              {doc.businessContext && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Contexte métier : </span>
                                  <span className="text-sm text-gray-600">{doc.businessContext}</span>
                                </div>
                              )}
                              
                              {doc.objectives && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Objectifs : </span>
                                  <span className="text-sm text-gray-600">{doc.objectives}</span>
                                </div>
                              )}
                              
                              {doc.budget && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Budget : </span>
                                  <span className="text-sm text-gray-600">{doc.budget}</span>
                                </div>
                              )}
                              
                              {doc.timeline && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Timeline : </span>
                                  <span className="text-sm text-gray-600">{doc.timeline}</span>
                                </div>
                              )}
                              
                              {doc.contactPerson && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Personne de contact : </span>
                                  <span className="text-sm text-gray-600">{doc.contactPerson}</span>
                                </div>
                              )}
                              
                              {doc.companyPresentation && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Présentation entreprise : </span>
                                  <span className="text-sm text-gray-600">{doc.companyPresentation}</span>
                                </div>
                              )}
                              
                              {doc.businessObjectives && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Objectifs business : </span>
                                  <span className="text-sm text-gray-600">{doc.businessObjectives}</span>
                                </div>
                              )}
                              
                              {doc.currentProblem && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Problème actuel : </span>
                                  <span className="text-sm text-gray-600">{doc.currentProblem}</span>
                                </div>
                              )}
                              
                              {doc.longTermVision && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Vision long terme : </span>
                                  <span className="text-sm text-gray-600">{doc.longTermVision}</span>
                                </div>
                              )}
                              
                              {doc.mainTargets && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Cibles principales : </span>
                                  <span className="text-sm text-gray-600">{doc.mainTargets}</span>
                                </div>
                              )}
                              
                              {doc.mainProductsServices && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Produits/Services principaux : </span>
                                  <span className="text-sm text-gray-600">{doc.mainProductsServices}</span>
                                </div>
                              )}
                              
                              {doc.uniqueDifferentiators && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Différenciateurs uniques : </span>
                                  <span className="text-sm text-gray-600">{doc.uniqueDifferentiators}</span>
                                </div>
                              )}
                              
                              {doc.existingBrandingAssets && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Assets de branding existants : </span>
                                  <span className="text-sm text-gray-600">{doc.existingBrandingAssets}</span>
                                </div>
                              )}
                              
                              {doc.currentWebState && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">État actuel du site web : </span>
                                  <span className="text-sm text-gray-600">{doc.currentWebState}</span>
                                </div>
                              )}
                              
                              {doc.expectedFeatures && (
                                <div>
                                  <span className="text-sm font-medium text-gray-700">Fonctionnalités attendues : </span>
                                  <span className="text-sm text-gray-600">{doc.expectedFeatures}</span>
                                </div>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="compte-rendu" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Compte rendu</h3>
            <Button
              onClick={() => setIsReportModalOpen(true)}
              data-testid="button-edit-report"
            >
              <Edit className="h-4 w-4 mr-2" />
              Modifier
            </Button>
          </div>
          <Card>
            <CardContent className="py-8">
              {client.reportContent ? (
                <div className="text-gray-900 whitespace-pre-wrap">{client.reportContent}</div>
              ) : (
                <p className="text-gray-500 text-center">
                  Aucun compte rendu. Cliquez sur "Modifier" pour en ajouter un.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="infos" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Informations complémentaires</h3>
            <Button
              onClick={() => setIsInfoModalOpen(true)}
              data-testid="button-edit-info"
            >
              <Edit className="h-4 w-4 mr-2" />
              Modifier
            </Button>
          </div>
          <Card>
            <CardContent className="py-8">
              {client.additionalInfo ? (
                <div className="text-gray-900 whitespace-pre-wrap">{client.additionalInfo}</div>
              ) : (
                <p className="text-gray-500 text-center">
                  Aucune information complémentaire. Cliquez sur "Modifier" pour en ajouter.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modal d'édition */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Modifier le client</DialogTitle>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
              <FormField
                control={editForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nom *</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value ?? ""} type="email" data-testid="input-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={editForm.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Téléphone</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value ?? ""} data-testid="input-phone" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={editForm.control}
                name="company"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Entreprise</FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value ?? ""} data-testid="input-company" />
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
                      <Textarea {...field} value={field.value ?? ""} data-testid="input-address" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editForm.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Statut</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-status">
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

              <FormField
                control={editForm.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea {...field} value={field.value ?? ""} rows={3} data-testid="input-notes" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editForm.control}
                name="seoContext"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contexte SEO</FormLabel>
                    <FormControl>
                      <Textarea {...field} value={field.value ?? ""} rows={3} data-testid="input-seo-context" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditModalOpen(false)}
                  data-testid="button-cancel"
                >
                  Annuler
                </Button>
                <Button type="submit" data-testid="button-save">
                  Enregistrer
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Modals pour produits et contacts */}
      {client && (
        <ProductAssignmentModal
          isOpen={productAssignmentOpen}
          client={client}
          onClose={() => setProductAssignmentOpen(false)}
        />
      )}

      {client && (
        <ClientContactsModal
          isOpen={contactsModalOpen}
          client={client}
          onClose={() => setContactsModalOpen(false)}
        />
      )}

      {/* Modal pour compte rendu */}
      <Dialog open={isReportModalOpen} onOpenChange={setIsReportModalOpen}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle>Modifier le compte rendu</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => {
            e.preventDefault();
            const formData = new FormData(e.currentTarget);
            const reportContent = formData.get("reportContent") as string;
            updateReportMutation.mutate(reportContent);
          }} className="space-y-4">
            <Textarea
              name="reportContent"
              defaultValue={client.reportContent ?? ""}
              rows={10}
              placeholder="Saisissez le compte rendu..."
              data-testid="input-report-content"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsReportModalOpen(false)}
                data-testid="button-cancel-report"
              >
                Annuler
              </Button>
              <Button type="submit" data-testid="button-save-report">
                Enregistrer
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal pour infos complémentaires */}
      <Dialog open={isInfoModalOpen} onOpenChange={setIsInfoModalOpen}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle>Modifier les informations complémentaires</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => {
            e.preventDefault();
            const formData = new FormData(e.currentTarget);
            const additionalInfo = formData.get("additionalInfo") as string;
            updateInfoMutation.mutate(additionalInfo);
          }} className="space-y-4">
            <Textarea
              name="additionalInfo"
              defaultValue={client.additionalInfo ?? ""}
              rows={10}
              placeholder="Saisissez les informations complémentaires..."
              data-testid="input-additional-info"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsInfoModalOpen(false)}
                data-testid="button-cancel-info"
              >
                Annuler
              </Button>
              <Button type="submit" data-testid="button-save-info">
                Enregistrer
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
