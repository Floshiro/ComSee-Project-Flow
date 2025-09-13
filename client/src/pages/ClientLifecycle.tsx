import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Plus, Edit, Trash2, ArrowRight, Users, FileText, Handshake, ClipboardList, Search } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";

// Types et schémas
const clientLifecycleSchema = z.object({
  clientId: z.number().min(1, "Le client est requis"),
  stage: z.enum(["discovery", "quote", "onboarding", "specification"]),
  title: z.string().min(1, "Le titre est requis"),
  description: z.string().optional(),
  status: z.enum(["draft", "in_progress", "completed", "cancelled"]).default("draft"),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  
  // Champs communs
  businessContext: z.string().optional(),
  objectives: z.string().optional(),
  budget: z.string().optional(),
  timeline: z.string().optional(),
  contactPerson: z.string().optional(),
  
  // Découverte client - 1) Contexte & Objectifs
  companyPresentation: z.string().optional(),
  businessObjectives: z.string().optional(),
  currentProblem: z.string().optional(),
  longTermVision: z.string().optional(),
  budgetRange: z.string().optional(),
  timelineExpected: z.string().optional(),
  
  // 2) Cible & Personas
  mainTargets: z.string().optional(),
  prioritySegments: z.string().optional(),
  clientPainPoints: z.string().optional(),
  buyingMotivations: z.string().optional(),
  customerJourney: z.string().optional(),
  
  // 3) Offre & Produits/Services
  mainProductsServices: z.string().optional(),
  uniqueDifferentiators: z.string().optional(),
  identifiedCompetitors: z.string().optional(),
  competitiveBenchmark: z.string().optional(),
  
  // 4) Communication & Branding
  existingBrandingAssets: z.string().optional(),
  communicationTone: z.string().optional(),
  visualUniverse: z.string().optional(),
  existingContent: z.string().optional(),
  socialProof: z.string().optional(),
  
  // 5) Site Web / Outils digitaux
  currentWebState: z.string().optional(),
  expectedFeatures: z.string().optional(),
  desiredStructure: z.string().optional(),
  currentSeo: z.string().optional(),
  trackingAnalytics: z.string().optional(),
  thirdPartyTools: z.string().optional(),
  
  // 6) Marketing & Acquisition
  usedChannels: z.string().optional(),
  campaignHistory: z.string().optional(),
  acquisitionObjectives: z.string().optional(),
  advertisingTargets: z.string().optional(),
  retargetingStrategy: z.string().optional(),
  
  // 7) Organisation & Process
  mainContactPerson: z.string().optional(),
  involvedTeam: z.string().optional(),
  validationWorkflow: z.string().optional(),
  clientAvailability: z.string().optional(),
  expectedInvolvement: z.string().optional(),
  
  // 8) Contraintes & Risques
  legalConstraints: z.string().optional(),
  technicalConstraints: z.string().optional(),
  identifiedRisks: z.string().optional(),
  planB: z.string().optional(),
  
  // 9) Livrables & Suivi
  expectedDeliverables: z.string().optional(),
  successIndicators: z.string().optional(),
  postProjectMaintenance: z.string().optional(),
  futureEvolution: z.string().optional(),
  
  // 10) Validation finale
  finalSummary: z.string().optional(),
  checkedValidations: z.string().optional(),
  signedAgreement: z.boolean().optional(),
  
  // Liste produits/services
  selectedProducts: z.string().optional(),
  
  // Anciens champs (compatibilité)
  companySize: z.string().optional(),
  currentSolution: z.string().optional(),
  painPoints: z.string().optional(),
  successCriteria: z.string().optional(),
  stakeholders: z.string().optional(),
  
  // Devis
  proposedSolution: z.string().optional(),
  deliverables: z.string().optional(),
  pricing: z.string().optional(),
  termsConditions: z.string().optional(),
  validUntil: z.string().optional(),
  quoteNumber: z.string().optional(),
  
  // Onboarding
  kickoffDate: z.string().optional(),
  teamAssignment: z.string().optional(),
  communicationPlan: z.string().optional(),
  milestones: z.string().optional(),
  riskAssessment: z.string().optional(),
  contingencyPlan: z.string().optional(),
  
  // Cahier des charges
  functionalRequirements: z.string().optional(),
  userStories: z.string().optional(),
  technicalRequirements: z.string().optional(),
  uiUxRequirements: z.string().optional(),
  accessibilityRequirements: z.string().optional(),
  integrationRequirements: z.string().optional(),
  performanceRequirements: z.string().optional(),
  securityRequirements: z.string().optional(),
  acceptanceCriteria: z.string().optional(),
});

type ClientLifecycleForm = z.infer<typeof clientLifecycleSchema>;
type ClientLifecycle = ClientLifecycleForm & {
  id: number;
  ownerId: string;
  parentId?: number;
  createdAt: Date;
  updatedAt: Date;
  client?: { id: number; name: string; company?: string; };
};


const stageConfig = {
  discovery: {
    label: "Découverte Client",
    icon: Users,
    color: "bg-blue-100 text-blue-800",
    description: "Analyse des besoins et contexte client"
  },
  quote: {
    label: "Devis",
    icon: FileText,
    color: "bg-yellow-100 text-yellow-800",
    description: "Proposition commerciale et pricing"
  },
  onboarding: {
    label: "Onboarding",
    icon: Handshake,
    color: "bg-green-100 text-green-800",
    description: "Démarrage et mise en place du projet"
  },
  specification: {
    label: "Cahier des charges",
    icon: ClipboardList,
    color: "bg-purple-100 text-purple-800",
    description: "Spécifications détaillées du projet"
  }
};

const statusConfig = {
  draft: { label: "Brouillon", color: "bg-gray-100 text-gray-800" },
  in_progress: { label: "En cours", color: "bg-blue-100 text-blue-800" },
  completed: { label: "Terminé", color: "bg-green-100 text-green-800" },
  cancelled: { label: "Annulé", color: "bg-red-100 text-red-800" }
};

const priorityConfig = {
  low: { label: "Faible", color: "bg-gray-100 text-gray-800" },
  medium: { label: "Moyen", color: "bg-blue-100 text-blue-800" },
  high: { label: "Élevé", color: "bg-orange-100 text-orange-800" },
  urgent: { label: "Urgent", color: "bg-red-100 text-red-800" }
};

export default function ClientLifecycle() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [location] = useLocation();
  
  // Extraire le clientId des paramètres de l'URL
  const urlParams = new URLSearchParams(location.split('?')[1] || '');
  const urlClientId = urlParams.get('clientId');
  
  const [selectedStage, setSelectedStage] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [editingLifecycle, setEditingLifecycle] = useState<ClientLifecycle | null>(null);
  const [viewingLifecycle, setViewingLifecycle] = useState<ClientLifecycle | null>(null);
  const [isCreatingNewClient, setIsCreatingNewClient] = useState(false);
  const [newClientData, setNewClientData] = useState({
    name: "",
    email: "",
    phone: "",
    company: "",
    address: "",
    notes: "",
  });

  // Récupérer les dossiers du cycle de vie client
  const { data: lifecycles = [], isLoading } = useQuery<ClientLifecycle[]>({
    queryKey: ["/api/client-lifecycle"],
  });

  // Récupérer les clients pour le dropdown
  const { data: clients = [] } = useQuery<{ id: number; name: string; company?: string; }[]>({
    queryKey: ["/api/clients"],
  });
  
  // Récupérer les onglets configurables pour discovery
  const { data: discoveryTabs = [] } = useQuery<{ id: number; key: string; label: string; displayOrder: number; isActive: boolean; }[]>({
    queryKey: ["/api/discovery-tabs"],
  });
  
  // Récupérer les onglets configurables pour onboarding
  const { data: onboardingTabs = [] } = useQuery<{ id: number; key: string; label: string; displayOrder: number; isActive: boolean; }[]>({
    queryKey: ["/api/onboarding-tabs"],
  });
  
  // Récupérer les champs configurés pour onboarding
  const { data: onboardingFieldConfigs = [] } = useQuery<{
    id: number;
    fieldKey: string;
    label: string;
    type: string;
    required?: boolean;
    placeholder?: string;
    options?: string;
    tabSection: string;
    displayOrder?: number;
    isActive?: boolean;
  }[]>({
    queryKey: ["/api/onboarding-field-configs"],
  });

  // Récupérer les produits depuis l'API
  const { data: apiProducts = [] } = useQuery<{ 
    id: number; 
    name: string; 
    description?: string; 
    category?: string; 
    status: string;
  }[]>({
    queryKey: ["/api/products"],
  });

  const form = useForm<ClientLifecycleForm>({
    resolver: zodResolver(clientLifecycleSchema),
    defaultValues: {
      stage: "discovery",
      status: "draft",
      priority: "medium",
      title: "",
      description: "",
    },
  });

  // Mettre à jour automatiquement le titre quand l'étape ou le client change (seulement pour nouveau dossier)
  const watchStage = form.watch("stage");
  const watchClientId = form.watch("clientId");
  
  useEffect(() => {
    // Ne pas modifier le titre si on est en mode édition
    if (editingLifecycle) return;
    
    if (watchStage && watchClientId) {
      const selectedClient = clients?.find(c => c.id === watchClientId);
      const stageLabel = stageConfig[watchStage as keyof typeof stageConfig]?.label;
      const clientName = selectedClient?.company || selectedClient?.name || "Client";
      const autoTitle = `${stageLabel} - ${clientName}`;
      
      form.setValue("title", autoTitle);
    }
  }, [watchStage, watchClientId, clients, editingLifecycle, form]);

  // Ouvrir automatiquement la modal avec le client pré-sélectionné si clientId dans l'URL
  useEffect(() => {
    if (urlClientId && clients.length > 0) {
      const clientId = parseInt(urlClientId);
      const client = clients.find(c => c.id === clientId);
      
      if (client) {
        // Pré-remplir le formulaire avec le client sélectionné
        form.setValue("clientId", clientId);
        // Ouvrir la modal de création
        setIsCreateModalOpen(true);
      }
    }
  }, [urlClientId, clients, form]);

  // Mutations
  const createMutation = useMutation({
    mutationFn: (data: ClientLifecycleForm) =>
      apiRequest("POST", "/api/client-lifecycle", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/client-lifecycle"] });
      setIsCreateModalOpen(false);
      form.reset();
      toast({
        title: "Succès",
        description: "Dossier créé avec succès",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Erreur lors de la création",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...data }: { id: number } & Partial<ClientLifecycleForm>) =>
      apiRequest("PATCH", `/api/client-lifecycle/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/client-lifecycle"] });
      setIsEditModalOpen(false);
      setEditingLifecycle(null);
      form.reset();
      toast({
        title: "Succès",
        description: "Dossier modifié avec succès",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Erreur lors de la modification",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/client-lifecycle/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/client-lifecycle"] });
      toast({
        title: "Succès",
        description: "Dossier supprimé avec succès",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Erreur lors de la suppression",
        variant: "destructive",
      });
    },
  });

  const progressMutation = useMutation({
    mutationFn: ({ lifecycle, newStage }: { lifecycle: ClientLifecycle; newStage: string }) => {
      const newData = {
        ...lifecycle,
        stage: newStage,
        parentId: lifecycle.id,
        title: `${stageConfig[newStage as keyof typeof stageConfig].label} - ${lifecycle.client?.company || lifecycle.client?.name || lifecycle.title}`,
      };
      delete (newData as any).id;
      delete (newData as any).createdAt;
      delete (newData as any).updatedAt;
      delete (newData as any).client;
      return apiRequest("POST", "/api/client-lifecycle", newData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/client-lifecycle"] });
      toast({
        title: "Succès",
        description: "Dossier transféré vers l'étape suivante",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Erreur lors du transfert",
        variant: "destructive",
      });
    },
  });

  // Mutation pour créer un nouveau client
  const createClientMutation = useMutation({
    mutationFn: async (clientData: typeof newClientData) => {
      const response = await apiRequest("POST", "/api/clients", {
        ...clientData,
        ownerId: "demo-user",
      });
      return await response.json();
    },
    onSuccess: (newClient) => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      // Mettre à jour le formulaire avec le nouveau client
      form.setValue("clientId", newClient.id);
      setIsCreatingNewClient(false);
      setNewClientData({
        name: "",
        email: "",
        phone: "",
        company: "",
        address: "",
        notes: "",
      });
      toast({
        title: "Succès",
        description: "Client créé avec succès",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Erreur lors de la création du client",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: ClientLifecycleForm) => {
    // Ajouter les produits et sous-options sélectionnés aux données du formulaire
    const formDataWithProducts = {
      ...data,
      selectedProducts: JSON.stringify({
        products: selectedProducts,
        subOptions: selectedSubOptions
      })
    };
    
    if (editingLifecycle) {
      updateMutation.mutate({ id: editingLifecycle.id, ...formDataWithProducts });
    } else {
      // Pour un nouveau dossier, générer automatiquement le titre
      const selectedClient = clients?.find(c => c.id === data.clientId);
      const stageLabel = stageConfig[data.stage as keyof typeof stageConfig]?.label;
      const clientName = selectedClient?.company || selectedClient?.name || "Client";
      const autoTitle = `${stageLabel} - ${clientName}`;
      
      createMutation.mutate({
        ...formDataWithProducts,
        title: autoTitle
      });
    }
  };

  const handleEdit = (lifecycle: ClientLifecycle) => {
    setEditingLifecycle(lifecycle);
    
    // Préparer les données du formulaire en excluant les champs non éditables
    const formData = {
      clientId: lifecycle.clientId,
      stage: lifecycle.stage,
      title: lifecycle.title,
      description: lifecycle.description || "",
      status: lifecycle.status,
      priority: lifecycle.priority,
      businessContext: lifecycle.businessContext || "",
      objectives: lifecycle.objectives || "",
      budget: lifecycle.budget || "",
      timeline: lifecycle.timeline || "",
      contactPerson: lifecycle.contactPerson || "",
      companyPresentation: lifecycle.companyPresentation || "",
      businessObjectives: lifecycle.businessObjectives || "",
      currentProblem: lifecycle.currentProblem || "",
      longTermVision: lifecycle.longTermVision || "",
      budgetRange: lifecycle.budgetRange || "",
      timelineExpected: lifecycle.timelineExpected || "",
      mainTargets: lifecycle.mainTargets || "",
      prioritySegments: lifecycle.prioritySegments || "",
      clientPainPoints: lifecycle.clientPainPoints || "",
      buyingMotivations: lifecycle.buyingMotivations || "",
      customerJourney: lifecycle.customerJourney || "",
      mainProductsServices: lifecycle.mainProductsServices || "",
      uniqueDifferentiators: lifecycle.uniqueDifferentiators || "",
      identifiedCompetitors: lifecycle.identifiedCompetitors || "",
      competitiveBenchmark: lifecycle.competitiveBenchmark || "",
      existingBrandingAssets: lifecycle.existingBrandingAssets || "",
      communicationTone: lifecycle.communicationTone || "",
      visualUniverse: lifecycle.visualUniverse || "",
      existingContent: lifecycle.existingContent || "",
      socialProof: lifecycle.socialProof || "",
      currentWebState: lifecycle.currentWebState || "",
      expectedFeatures: lifecycle.expectedFeatures || "",
      desiredStructure: lifecycle.desiredStructure || "",
      currentSeo: lifecycle.currentSeo || "",
      trackingAnalytics: lifecycle.trackingAnalytics || "",
      thirdPartyTools: lifecycle.thirdPartyTools || "",
      usedChannels: lifecycle.usedChannels || "",
      campaignHistory: lifecycle.campaignHistory || "",
      acquisitionObjectives: lifecycle.acquisitionObjectives || "",
      advertisingTargets: lifecycle.advertisingTargets || "",
      retargetingStrategy: lifecycle.retargetingStrategy || "",
      mainContactPerson: lifecycle.mainContactPerson || "",
      involvedTeam: lifecycle.involvedTeam || "",
      validationWorkflow: lifecycle.validationWorkflow || "",
      clientAvailability: lifecycle.clientAvailability || "",
      expectedInvolvement: lifecycle.expectedInvolvement || "",
      legalConstraints: lifecycle.legalConstraints || "",
      technicalConstraints: lifecycle.technicalConstraints || "",
      identifiedRisks: lifecycle.identifiedRisks || "",
      planB: lifecycle.planB || "",
      expectedDeliverables: lifecycle.expectedDeliverables || "",
      successIndicators: lifecycle.successIndicators || "",
      postProjectMaintenance: lifecycle.postProjectMaintenance || "",
      futureEvolution: lifecycle.futureEvolution || "",
      finalSummary: lifecycle.finalSummary || "",
      checkedValidations: lifecycle.checkedValidations || "",
      signedAgreement: lifecycle.signedAgreement || false,
      companySize: lifecycle.companySize || "",
      currentSolution: lifecycle.currentSolution || "",
      painPoints: lifecycle.painPoints || "",
      successCriteria: lifecycle.successCriteria || "",
      stakeholders: lifecycle.stakeholders || "",
      // Champs Onboarding
      kickoffDate: lifecycle.kickoffDate || "",
      teamAssignment: lifecycle.teamAssignment || "",
      communicationPlan: lifecycle.communicationPlan || "",
      milestones: lifecycle.milestones || "",
      riskAssessment: lifecycle.riskAssessment || "",
      contingencyPlan: lifecycle.contingencyPlan || "",
      // Champs Cahier des charges
      functionalRequirements: lifecycle.functionalRequirements || "",
      userStories: lifecycle.userStories || "",
      technicalRequirements: lifecycle.technicalRequirements || "",
      uiUxRequirements: lifecycle.uiUxRequirements || "",
      accessibilityRequirements: lifecycle.accessibilityRequirements || "",
      integrationRequirements: lifecycle.integrationRequirements || "",
      performanceRequirements: lifecycle.performanceRequirements || "",
      securityRequirements: lifecycle.securityRequirements || "",
      acceptanceCriteria: lifecycle.acceptanceCriteria || "",
      proposedSolution: lifecycle.proposedSolution || "",
      deliverables: lifecycle.deliverables || "",
      pricing: lifecycle.pricing || "",
      termsConditions: lifecycle.termsConditions || "",
      validUntil: lifecycle.validUntil || "",
      quoteNumber: lifecycle.quoteNumber || "",
    };
    
    form.reset(formData);
    
    // Charger les produits sélectionnés si disponibles
    if (lifecycle.selectedProducts) {
      try {
        const productsData = JSON.parse(lifecycle.selectedProducts);
        setSelectedProducts(productsData.products || []);
        setSelectedSubOptions(productsData.subOptions || []);
      } catch (e) {
        // Si erreur de parsing, réinitialiser
        setSelectedProducts([]);
        setSelectedSubOptions([]);
      }
    } else {
      setSelectedProducts([]);
      setSelectedSubOptions([]);
    }
    
    setIsEditModalOpen(true);
  };

  const handleViewDetails = (lifecycle: ClientLifecycle) => {
    setViewingLifecycle(lifecycle);
    setIsDetailModalOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("Êtes-vous sûr de vouloir supprimer ce dossier ?")) {
      deleteMutation.mutate(id);
    }
  };

  const handleProgressToNext = (lifecycle: ClientLifecycle) => {
    const stages = ["discovery", "quote", "onboarding", "specification"];
    const currentIndex = stages.indexOf(lifecycle.stage);
    if (currentIndex < stages.length - 1) {
      const nextStage = stages[currentIndex + 1];
      progressMutation.mutate({ lifecycle, newStage: nextStage });
    }
  };

  const canProgressToNext = (stage: string) => {
    const stages = ["discovery", "quote", "onboarding", "specification"];
    return stages.indexOf(stage) < stages.length - 1;
  };

  // Filtrer les dossiers
  const filteredLifecycles = lifecycles.filter(lifecycle => {
    const matchesStage = selectedStage === "all" || lifecycle.stage === selectedStage;
    const matchesSearch = lifecycle.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         lifecycle.client?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         lifecycle.client?.company?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesStage && matchesSearch;
  });

  const resetForm = () => {
    form.reset({
      stage: "discovery",
      status: "draft",
      priority: "medium",
      title: "",
      description: "",
    });
    setEditingLifecycle(null);
    setIsCreatingNewClient(false);
    setNewClientData({
      name: "",
      email: "",
      phone: "",
      company: "",
      address: "",
      notes: "",
    });
  };

  // Transformer les produits de l'API pour la compatibilité avec le code existant
  const availableProducts = apiProducts.map(product => ({
    id: product.id.toString(),
    name: product.name,
    price: 0, // Pas de prix dans les produits de l'API
    description: product.description || '',
    category: product.category || '',
    status: product.status,
    subOptions: [] as any[] // Pas de sous-options pour le moment
  }));

  // État pour les produits sélectionnés
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [selectedSubOptions, setSelectedSubOptions] = useState<string[]>([]);
  
  // Calculer le total des produits sélectionnés
  const calculateTotal = () => {
    let total = 0;
    
    // Ajouter le prix des produits principaux
    selectedProducts.forEach(productId => {
      const product = availableProducts.find(p => p.id === productId);
      if (product) total += product.price;
    });
    
    // Ajouter le prix des sous-options
    selectedSubOptions.forEach(subOptionId => {
      availableProducts.forEach(product => {
        if (product.subOptions) {
          const subOption = product.subOptions.find(sub => sub.id === subOptionId);
          if (subOption) total += subOption.price;
        }
      });
    });
    
    return total;
  };
  
  // Gérer la sélection/désélection d'un produit
  const handleProductToggle = (productId: string) => {
    setSelectedProducts(prev => {
      const isRemoving = prev.includes(productId);
      if (isRemoving) {
        // Si on désélectionne un produit, désélectionner aussi ses sous-options
        const product = availableProducts.find(p => p.id === productId);
        if (product?.subOptions) {
          const subOptionIds = product.subOptions.map(sub => sub.id);
          setSelectedSubOptions(prevSub => 
            prevSub.filter(id => !subOptionIds.includes(id))
          );
        }
        return prev.filter(id => id !== productId);
      } else {
        return [...prev, productId];
      }
    });
  };
  
  // Gérer la sélection/désélection d'une sous-option
  const handleSubOptionToggle = (subOptionId: string) => {
    setSelectedSubOptions(prev => 
      prev.includes(subOptionId) 
        ? prev.filter(id => id !== subOptionId)
        : [...prev, subOptionId]
    );
  };

  const handleCreateNewClient = () => {
    if (!newClientData.name) {
      toast({
        title: "Erreur",
        description: "Le nom du client est requis",
        variant: "destructive",
      });
      return;
    }
    createClientMutation.mutate(newClientData);
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Cycle de vie client</h1>
          <p className="text-gray-600 mt-2">
            Gérez le parcours client de la découverte au cahier des charges
          </p>
        </div>
        <Dialog open={isCreateModalOpen} onOpenChange={(open) => {
          setIsCreateModalOpen(open);
          if (!open) resetForm();
        }}>
          <DialogTrigger asChild>
            <Button className="bg-blue-600 hover:bg-blue-700">
              <Plus className="w-4 h-4 mr-2" />
              Nouveau dossier
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Créer un nouveau dossier</DialogTitle>
            </DialogHeader>
            
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                {/* Section Client avec option création */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-medium">Client *</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsCreatingNewClient(!isCreatingNewClient)}
                    >
                      {isCreatingNewClient ? "Sélectionner un client existant" : "Créer un nouveau client"}
                    </Button>
                  </div>

                  {isCreatingNewClient ? (
                    <div className="border rounded-lg p-4 space-y-4 bg-gray-50">
                      <h4 className="font-medium text-sm text-gray-700">Nouveau client / prospect</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="newClientName">Nom *</Label>
                          <Input
                            id="newClientName"
                            value={newClientData.name}
                            onChange={(e) => setNewClientData({ ...newClientData, name: e.target.value })}
                            placeholder="Nom du client"
                          />
                        </div>
                        <div>
                          <Label htmlFor="newClientCompany">Entreprise</Label>
                          <Input
                            id="newClientCompany"
                            value={newClientData.company}
                            onChange={(e) => setNewClientData({ ...newClientData, company: e.target.value })}
                            placeholder="Nom de l'entreprise"
                          />
                        </div>
                        <div>
                          <Label htmlFor="newClientEmail">Email</Label>
                          <Input
                            id="newClientEmail"
                            type="email"
                            value={newClientData.email}
                            onChange={(e) => setNewClientData({ ...newClientData, email: e.target.value })}
                            placeholder="email@exemple.com"
                          />
                        </div>
                        <div>
                          <Label htmlFor="newClientPhone">Téléphone</Label>
                          <Input
                            id="newClientPhone"
                            value={newClientData.phone}
                            onChange={(e) => setNewClientData({ ...newClientData, phone: e.target.value })}
                            placeholder="+33 1 23 45 67 89"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <Label htmlFor="newClientAddress">Adresse</Label>
                          <Input
                            id="newClientAddress"
                            value={newClientData.address}
                            onChange={(e) => setNewClientData({ ...newClientData, address: e.target.value })}
                            placeholder="Adresse complète"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <Label htmlFor="newClientNotes">Notes</Label>
                          <Textarea
                            id="newClientNotes"
                            value={newClientData.notes}
                            onChange={(e) => setNewClientData({ ...newClientData, notes: e.target.value })}
                            placeholder="Notes additionnelles..."
                            rows={2}
                          />
                        </div>
                      </div>
                      <Button
                        type="button"
                        onClick={handleCreateNewClient}
                        disabled={createClientMutation.isPending || !newClientData.name}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        {createClientMutation.isPending ? "Création..." : "Créer le client"}
                      </Button>
                    </div>
                  ) : (
                    <FormField
                      control={form.control}
                      name="clientId"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Select onValueChange={(value) => field.onChange(parseInt(value))} value={field.value?.toString()}>
                              <SelectTrigger>
                                <SelectValue placeholder="Sélectionner un client" />
                              </SelectTrigger>
                              <SelectContent>
                                {clients.map((client) => (
                                  <SelectItem key={client.id} value={client.id.toString()}>
                                    {client.company || client.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div></div> {/* Spacer pour l'alignement */}

                  <FormField
                    control={form.control}
                    name="stage"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Étape *</FormLabel>
                        <FormControl>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <SelectTrigger>
                              <SelectValue placeholder="Sélectionner une étape" />
                            </SelectTrigger>
                            <SelectContent>
                              {Object.entries(stageConfig).map(([key, config]) => (
                                <SelectItem key={key} value={key}>
                                  {config.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Titre *</FormLabel>
                      <FormControl>
                        <Input placeholder="Titre du dossier" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Description du dossier..."
                          rows={3}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Statut</FormLabel>
                        <FormControl>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <SelectTrigger>
                              <SelectValue placeholder="Sélectionner un statut" />
                            </SelectTrigger>
                            <SelectContent>
                              {Object.entries(statusConfig).map(([key, config]) => (
                                <SelectItem key={key} value={key}>
                                  {config.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="priority"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Priorité</FormLabel>
                        <FormControl>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <SelectTrigger>
                              <SelectValue placeholder="Sélectionner une priorité" />
                            </SelectTrigger>
                            <SelectContent>
                              {Object.entries(priorityConfig).map(([key, config]) => (
                                <SelectItem key={key} value={key}>
                                  {config.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Interface découverte client - visible seulement pour l'étape discovery */}
                {form.watch("stage") === "discovery" && (
                  <div className="mt-6">
                    <h3 className="text-lg font-semibold mb-4">Informations de découverte client</h3>
                    <Tabs defaultValue={discoveryTabs[0]?.key || "context"} className="w-full">
                      <TabsList className="grid grid-cols-2 md:grid-cols-3 gap-2 h-auto p-2">
                        {discoveryTabs
                          .filter(tab => tab.isActive)
                          .sort((a, b) => a.displayOrder - b.displayOrder)
                          .map((tab) => (
                            <TabsTrigger key={tab.key} value={tab.key} className="text-xs px-2 py-2 whitespace-normal text-center min-h-[40px]">
                              {tab.label}
                            </TabsTrigger>
                          ))}
                      </TabsList>

                      {/* Contenu dynamique basé sur les onglets configurés */}
                      {discoveryTabs
                        .filter(tab => tab.isActive)
                        .map((tab) => {
                          // Mapper les onglets aux groupes de champs
                          const getFieldsForTab = (tabKey: string) => {
                            switch(tabKey) {
                              case 'context':
                                return (
                                  <>
                                    <FormField
                                      control={form.control}
                                      name="companyPresentation"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Présentation de l'entreprise</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="Activité, taille, historique, valeurs, positionnement..."
                                              rows={3}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                    
                                    <FormField
                                      control={form.control}
                                      name="businessObjectives"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Objectifs business</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="CA, notoriété, génération de leads, e-commerce, image..."
                                              rows={3}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                    
                                    <FormField
                                      control={form.control}
                                      name="currentProblem"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Problématique actuelle</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="Ce qui bloque ou limite actuellement..."
                                              rows={3}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                      <FormField
                                        control={form.control}
                                        name="budgetRange"
                                        render={({ field }) => (
                                          <FormItem>
                                            <FormLabel>Budget envisagé</FormLabel>
                                            <FormControl>
                                              <Input placeholder="Ex: 10k-20k€" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                          </FormItem>
                                        )}
                                      />
                                      
                                      <FormField
                                        control={form.control}
                                        name="timelineExpected"
                                        render={({ field }) => (
                                          <FormItem>
                                            <FormLabel>Délais souhaités</FormLabel>
                                            <FormControl>
                                              <Input placeholder="Ex: 3 mois, avant salon..." {...field} />
                                            </FormControl>
                                            <FormMessage />
                                          </FormItem>
                                        )}
                                      />
                                    </div>
                                  </>
                                );
                              case 'targets':
                                return (
                                  <>
                                    <FormField
                                      control={form.control}
                                      name="mainTargets"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Cibles principales</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="B2B / B2C, profils types, âges, localisations..."
                                              rows={3}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                    
                                    <FormField
                                      control={form.control}
                                      name="clientPainPoints"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Douleurs clients</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="Ce qui empêche les clients d'avancer..."
                                              rows={3}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                    
                                    <FormField
                                      control={form.control}
                                      name="buyingMotivations"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Motivations d'achat</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="Prix, qualité, rapidité, SAV, image..."
                                              rows={3}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                  </>
                                );
                              case 'branding':
                                return (
                                  <>
                                    <FormField
                                      control={form.control}
                                      name="existingBrandingAssets"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Éléments de marque existants</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="Charte graphique, logo, couleurs existants..."
                                              rows={3}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                    
                                    <FormField
                                      control={form.control}
                                      name="communicationTone"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Ton de communication</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="Sérieux, fun, premium, institutionnel..."
                                              rows={2}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                    
                                    <FormField
                                      control={form.control}
                                      name="visualUniverse"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Univers graphique souhaité</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="Références visuelles, sites aimés..."
                                              rows={3}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                  </>
                                );
                              case 'digital':
                                return (
                                  <>
                                    <FormField
                                      control={form.control}
                                      name="currentWebState"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>État actuel du web</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="Site existant ? CMS ? Hébergeur ? Performance actuelle..."
                                              rows={3}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                    
                                    <FormField
                                      control={form.control}
                                      name="expectedFeatures"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Fonctionnalités attendues</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="E-commerce, devis, paiement en ligne, réservation, espace client..."
                                              rows={3}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                    
                                    <FormField
                                      control={form.control}
                                      name="thirdPartyTools"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Outils tiers à connecter</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="CRM, Hubspot, ERP, newsletter, API spécifiques..."
                                              rows={3}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                  </>
                                );
                              case 'validation':
                                return (
                                  <>
                                    <FormField
                                      control={form.control}
                                      name="expectedDeliverables"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Livrables attendus</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="Site, branding, stratégie SEO/SEA, formation interne..."
                                              rows={3}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                    
                                    <FormField
                                      control={form.control}
                                      name="successIndicators"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Indicateurs de succès (KPI)</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="Nombre de leads, CA, trafic, taux de conversion..."
                                              rows={3}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                    
                                    <FormField
                                      control={form.control}
                                      name="finalSummary"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Résumé final</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="Synthèse des points clés, accords, prochaines étapes..."
                                              rows={4}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                    
                                    <FormField
                                      control={form.control}
                                      name="signedAgreement"
                                      render={({ field }) => (
                                        <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                                          <FormControl>
                                            <input
                                              type="checkbox"
                                              checked={field.value || false}
                                              onChange={field.onChange}
                                              className="h-4 w-4"
                                            />
                                          </FormControl>
                                          <FormLabel className="text-sm font-medium">
                                            Accord client validé et signé
                                          </FormLabel>
                                        </FormItem>
                                      )}
                                    />
                                    
                                    {/* Section produits/services avec prix */}
                                    <div className="mt-6">
                                      <h4 className="text-lg font-semibold mb-4">Produits/Services proposés</h4>
                                      <div className="grid grid-cols-1 gap-3">
                                        {availableProducts.map((product) => (
                                          <div key={product.id} className="space-y-3">
                                            {/* Produit principal */}
                                            <div className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                                              <div className="flex items-center space-x-3">
                                                <input
                                                  type="checkbox"
                                                  id={product.id}
                                                  checked={selectedProducts.includes(product.id)}
                                                  onChange={() => handleProductToggle(product.id)}
                                                  className="h-4 w-4 text-blue-600 rounded"
                                                />
                                                <div>
                                                  <label htmlFor={product.id} className="font-medium cursor-pointer">
                                                    {product.name}
                                                  </label>
                                                  <p className="text-sm text-gray-600">{product.description}</p>
                                                </div>
                                              </div>
                                              <div className="text-right">
                                                <span className="text-lg font-semibold text-blue-600">
                                                  {product.price.toLocaleString('fr-FR')} €
                                                </span>
                                              </div>
                                            </div>
                                            
                                            {/* Sous-options (visibles seulement si le produit principal est sélectionné) */}
                                            {selectedProducts.includes(product.id) && product.subOptions && (
                                              <div className="ml-8 space-y-2 border-l-2 border-blue-200 pl-4">
                                                <h5 className="text-sm font-medium text-gray-700 mb-2">Options supplémentaires :</h5>
                                                {product.subOptions.map((subOption) => (
                                                  <div key={subOption.id} className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border">
                                                    <div className="flex items-center space-x-3">
                                                      <input
                                                        type="checkbox"
                                                        id={subOption.id}
                                                        checked={selectedSubOptions.includes(subOption.id)}
                                                        onChange={() => handleSubOptionToggle(subOption.id)}
                                                        className="h-4 w-4 text-blue-600 rounded"
                                                      />
                                                      <div>
                                                        <label htmlFor={subOption.id} className="text-sm font-medium cursor-pointer">
                                                          {subOption.name}
                                                        </label>
                                                        <p className="text-xs text-gray-600">{subOption.description}</p>
                                                      </div>
                                                    </div>
                                                    <div className="text-right">
                                                      <span className="text-sm font-semibold text-blue-600">
                                                        + {subOption.price.toLocaleString('fr-FR')} €
                                                      </span>
                                                    </div>
                                                  </div>
                                                ))}
                                              </div>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                      
                                      {/* Total */}
                                      {selectedProducts.length > 0 && (
                                        <div className="mt-6 p-4 bg-blue-50 rounded-lg border-l-4 border-blue-400">
                                          <div className="flex justify-between items-center">
                                            <div>
                                              <h5 className="font-semibold">Total estimé</h5>
                                              <p className="text-sm text-gray-600">
                                                {selectedProducts.length} produit{selectedProducts.length > 1 ? 's' : ''} sélectionné{selectedProducts.length > 1 ? 's' : ''}
                                              </p>
                                            </div>
                                            <div className="text-2xl font-bold text-blue-600">
                                              {calculateTotal().toLocaleString('fr-FR')} €
                                            </div>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </>
                                );
                              // Si l'onglet n'est pas reconnu, retourner un contenu vide ou par défaut
                              default:
                                return (
                                  <div className="text-gray-500 italic">
                                    Aucun champ configuré pour cet onglet
                                  </div>
                                );
                            }
                          };

                          return (
                            <TabsContent key={tab.key} value={tab.key} className="space-y-4 mt-4">
                              <div className="grid grid-cols-1 gap-4">
                                {getFieldsForTab(tab.key)}
                              </div>
                            </TabsContent>
                          );
                        })}

                    </Tabs>
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsCreateModalOpen(false);
                      resetForm();
                    }}
                  >
                    Annuler
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={createMutation.isPending}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    {createMutation.isPending ? "Création..." : "Créer"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filtres */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Rechercher par nom, client ou entreprise..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={selectedStage} onValueChange={setSelectedStage}>
          <SelectTrigger className="w-full sm:w-48">
            <SelectValue placeholder="Filtrer par étape" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les étapes</SelectItem>
            {Object.entries(stageConfig).map(([key, config]) => (
              <SelectItem key={key} value={key}>
                {config.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {Object.entries(stageConfig).map(([key, config]) => {
          const count = lifecycles.filter(l => l.stage === key).length;
          const Icon = config.icon;
          return (
            <Card key={key} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">{config.label}</p>
                    <p className="text-2xl font-bold">{count}</p>
                  </div>
                  <div className={`p-2 rounded-lg ${config.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Liste des dossiers */}
      <div className="grid gap-4">
        {isLoading ? (
          <div className="text-center py-8">
            <p className="text-gray-600">Chargement...</p>
          </div>
        ) : filteredLifecycles.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-600">Aucun dossier trouvé</p>
          </div>
        ) : (
          filteredLifecycles.map((lifecycle) => {
            const stageInfo = stageConfig[lifecycle.stage as keyof typeof stageConfig];
            const statusInfo = statusConfig[lifecycle.status as keyof typeof statusConfig];
            const priorityInfo = priorityConfig[lifecycle.priority as keyof typeof priorityConfig];
            const Icon = stageInfo.icon;

            return (
              <Card 
                key={lifecycle.id} 
                className="hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => handleViewDetails(lifecycle)}
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <div className={`p-2 rounded-lg ${stageInfo.color}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-lg">{lifecycle.title}</h3>
                          <p className="text-sm text-gray-600">
                            {lifecycle.client?.company || lifecycle.client?.name}
                          </p>
                        </div>
                      </div>
                      
                      {lifecycle.description && (
                        <p className="text-gray-600 mb-3">{lifecycle.description}</p>
                      )}
                      
                      <div className="flex flex-wrap gap-2 mb-3">
                        <Badge className={stageInfo.color}>
                          {stageInfo.label}
                        </Badge>
                        <Badge className={statusInfo.color}>
                          {statusInfo.label}
                        </Badge>
                        <Badge className={priorityInfo.color}>
                          {priorityInfo.label}
                        </Badge>
                      </div>
                      
                      <p className="text-xs text-gray-500">
                        Créé le {new Date(lifecycle.createdAt).toLocaleDateString('fr-FR')}
                      </p>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      {canProgressToNext(lifecycle.stage) && lifecycle.status === "completed" && (
                        <Button
                          size="sm"
                          onClick={() => handleProgressToNext(lifecycle)}
                          disabled={progressMutation.isPending}
                          className="bg-green-600 hover:bg-green-700"
                        >
                          <ArrowRight className="w-4 h-4" />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEdit(lifecycle);
                        }}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(lifecycle.id);
                        }}
                        className="text-red-600 hover:text-red-800"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Modal d'édition */}
      <Dialog open={isEditModalOpen} onOpenChange={(open) => {
        setIsEditModalOpen(open);
        if (!open) {
          resetForm();
        }
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Modifier le dossier</DialogTitle>
          </DialogHeader>
          
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="clientId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Client *</FormLabel>
                      <FormControl>
                        <Select onValueChange={(value) => field.onChange(parseInt(value))} value={field.value?.toString()}>
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner un client" />
                          </SelectTrigger>
                          <SelectContent>
                            {clients.map((client) => (
                              <SelectItem key={client.id} value={client.id.toString()}>
                                {client.name} {client.company && `(${client.company})`}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="stage"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Étape *</FormLabel>
                      <FormControl>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner une étape" />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(stageConfig).map(([key, config]) => (
                              <SelectItem key={key} value={key}>
                                {config.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Titre *</FormLabel>
                    <FormControl>
                      <Input placeholder="Titre du dossier" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Description du dossier..."
                        rows={3}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Statut</FormLabel>
                      <FormControl>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner un statut" />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(statusConfig).map(([key, config]) => (
                              <SelectItem key={key} value={key}>
                                {config.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Priorité</FormLabel>
                      <FormControl>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner une priorité" />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(priorityConfig).map(([key, config]) => (
                              <SelectItem key={key} value={key}>
                                {config.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Interface découverte client - visible seulement pour l'étape discovery */}
              {form.watch("stage") === "discovery" && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-4">Informations de découverte client</h3>
                  <Tabs defaultValue={discoveryTabs[0]?.key || "context"} className="w-full">
                    {/* Afficher tous les onglets dans un seul TabsList avec grille flexible */}
                    <TabsList className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-1 h-auto p-2">
                      {discoveryTabs
                        .filter(tab => tab.isActive)
                        .map((tab) => (
                          <TabsTrigger key={tab.key} value={tab.key} className="text-xs px-2 py-1.5">
                            {tab.label}
                          </TabsTrigger>
                        ))}
                    </TabsList>

                    <TabsContent value="context" className="space-y-4 mt-4">
                      <div className="grid grid-cols-1 gap-4">
                        <FormField
                          control={form.control}
                          name="companyPresentation"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Présentation de l'entreprise</FormLabel>
                              <FormControl>
                                <Textarea 
                                  placeholder="Activité, taille, historique, valeurs, positionnement..."
                                  rows={3}
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        <FormField
                          control={form.control}
                          name="businessObjectives"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Objectifs business</FormLabel>
                              <FormControl>
                                <Textarea 
                                  placeholder="CA, notoriété, génération de leads, e-commerce, image..."
                                  rows={3}
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        <FormField
                          control={form.control}
                          name="currentProblem"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Problématique actuelle</FormLabel>
                              <FormControl>
                                <Textarea 
                                  placeholder="Ce qui bloque ou limite actuellement..."
                                  rows={3}
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="budgetRange"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Budget envisagé</FormLabel>
                                <FormControl>
                                  <Input placeholder="Ex: 10 000€ - 25 000€" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          
                          <FormField
                            control={form.control}
                            name="timelineExpected"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Timeline</FormLabel>
                                <FormControl>
                                  <Input placeholder="Ex: 3-6 mois" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                        
                        <FormField
                          control={form.control}
                          name="longTermVision"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Vision à long terme</FormLabel>
                              <FormControl>
                                <Textarea 
                                  placeholder="Où voulez-vous être dans 1, 3, 5 ans..."
                                  rows={3}
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </TabsContent>

                    <TabsContent value="targets" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="mainTargets"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Cibles principales</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="B2B/B2C, profils types, âges, localisations..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="clientPainPoints"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Points de douleur clients</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Ce qui empêche vos clients d'avancer ou de choisir vos services..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="prioritySegments"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Segments prioritaires</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Clients rentables, prospects stratégiques..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="buyingMotivations"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Motivations d'achat</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Prix, qualité, rapidité, SAV, image..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="customerJourney"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Parcours client</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Comment vos clients achètent et interagissent..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>

                    <TabsContent value="products" className="space-y-4 mt-4">
                      {/* Sélection des produits depuis la liste des produits existants */}
                      <div className="space-y-4">
                        <div>
                          <h4 className="text-sm font-semibold mb-3">Sélectionner les produits/services</h4>
                          <div className="grid grid-cols-1 gap-3 max-h-64 overflow-y-auto border rounded-lg p-3">
                            {availableProducts.length > 0 ? (
                              availableProducts.map((product) => (
                                <FormItem key={product.id} className="flex flex-row items-start space-x-3 space-y-0">
                                  <FormControl>
                                    <Checkbox
                                      checked={selectedProducts.includes(product.id)}
                                      onCheckedChange={() => handleProductToggle(product.id)}
                                    />
                                  </FormControl>
                                  <div className="space-y-1 leading-none flex-1">
                                    <FormLabel className="text-sm font-normal">
                                      {product.name}
                                      {product.category && (
                                        <span className="ml-2 text-xs text-gray-500">({product.category})</span>
                                      )}
                                    </FormLabel>
                                    {product.description && (
                                      <p className="text-xs text-gray-600">{product.description}</p>
                                    )}
                                  </div>
                                </FormItem>
                              ))
                            ) : (
                              <p className="text-sm text-gray-500">Aucun produit disponible. Créez des produits dans la page Produits.</p>
                            )}
                          </div>
                        </div>

                        {/* Résumé des produits sélectionnés */}
                        {selectedProducts.length > 0 && (
                          <div className="bg-blue-50 p-3 rounded-lg">
                            <h4 className="text-sm font-semibold mb-2">Produits sélectionnés :</h4>
                            <ul className="list-disc list-inside text-sm space-y-1">
                              {selectedProducts.map(productId => {
                                const product = availableProducts.find(p => p.id === productId);
                                return product ? (
                                  <li key={productId}>{product.name}</li>
                                ) : null;
                              })}
                            </ul>
                          </div>
                        )}
                      </div>
                      
                      <FormField
                        control={form.control}
                        name="mainProductsServices"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Notes complémentaires sur les produits/services</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Précisions sur les produits sélectionnés, personnalisations spécifiques..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="uniqueDifferentiators"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Différenciateurs uniques</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Qu'est-ce qui vous rend unique ? USP..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="identifiedCompetitors"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Concurrents identifiés</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Concurrents directs, indirects..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="competitiveBenchmark"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Benchmark concurrentiel</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Qui fait mieux/pire et pourquoi..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>

                    <TabsContent value="branding" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="communicationTone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Ton de communication</FormLabel>
                            <FormControl>
                              <Input 
                                placeholder="Sérieux, fun, premium, institutionnel..."
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="visualUniverse"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Univers visuel souhaité</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Références visuelles, sites aimés, style graphique..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="socialProof"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Preuves sociales</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Avis clients, témoignages, références..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="existingBrandingAssets"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Actifs de branding existants</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Charte graphique, logo, couleurs..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="existingContent"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contenu existant</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Textes, photos, vidéos, plaquettes..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>

                    <TabsContent value="digital" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="currentWebState"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>État web actuel</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Site actuel, ce qui fonctionne, ce qui ne fonctionne pas..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="expectedFeatures"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Fonctionnalités attendues</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="E-commerce, réservation, espace client, newsletter..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="desiredStructure"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Structure souhaitée</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Rubriques, navigation, arborescence..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="currentSeo"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>SEO actuel</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Mots-clés, positions, trafic..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="trackingAnalytics"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Tracking / Analytics</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Google Analytics, Tag Manager, Pixel Meta..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="thirdPartyTools"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Outils tiers</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="CRM, Hubspot, ERP, newsletter, API..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      {/* Section Sélection de produits */}
                      <div className="space-y-4">
                        <h4 className="text-md font-semibold">Produits & Services</h4>
                        {availableProducts.map((product) => (
                          <div key={product.id} className="border rounded-lg p-4">
                            <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                              <FormControl>
                                <Checkbox
                                  checked={selectedProducts.includes(product.id)}
                                  onCheckedChange={() => handleProductToggle(product.id)}
                                />
                              </FormControl>
                              <div className="space-y-1 leading-none flex-1">
                                <FormLabel className="text-sm font-medium flex justify-between">
                                  {product.name}
                                  <span className="text-green-600 font-semibold">{product.price}€</span>
                                </FormLabel>
                                {product.description && (
                                  <FormDescription className="text-xs text-gray-500">
                                    {product.description}
                                  </FormDescription>
                                )}
                                
                                {/* Sous-options - affichées seulement si le produit principal est sélectionné */}
                                {product.subOptions && selectedProducts.includes(product.id) && (
                                  <div className="ml-4 mt-2 space-y-2 pt-2 border-t">
                                    {product.subOptions.map((subOption) => (
                                      <FormItem key={subOption.id} className="flex flex-row items-start space-x-3 space-y-0">
                                        <FormControl>
                                          <Checkbox
                                            checked={selectedSubOptions.includes(subOption.id)}
                                            onCheckedChange={() => handleSubOptionToggle(subOption.id)}
                                          />
                                        </FormControl>
                                        <div className="space-y-1 leading-none flex-1">
                                          <FormLabel className="text-xs font-normal flex justify-between">
                                            {subOption.name}
                                            <span className="text-green-600 font-semibold">+{subOption.price}€</span>
                                          </FormLabel>
                                        </div>
                                      </FormItem>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </FormItem>
                          </div>
                        ))}
                        
                        {/* Affichage du total */}
                        {selectedProducts.length > 0 && (
                          <div className="bg-gray-50 p-3 rounded-lg">
                            <div className="flex justify-between items-center">
                              <span className="font-semibold">Total estimé :</span>
                              <span className="text-xl font-bold text-green-600">{calculateTotal()}€</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </TabsContent>

                    {/* Onglet Marketing & Acquisition */}
                    <TabsContent value="marketing" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="usedChannels"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Canaux utilisés</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Google Ads, SEO, réseaux sociaux, emailing..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="campaignHistory"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Historique des campagnes</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Résultats passés, budgets, performances..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="acquisitionObjectives"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Objectifs d'acquisition</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Trafic, leads, ventes, notoriété..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="advertisingTargets"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Cibles publicitaires</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Zones géographiques, centres d'intérêt..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="retargetingStrategy"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Stratégie de retargeting</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Déjà mis en place ou à développer..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>

                    {/* Onglet Organisation & Process */}
                    <TabsContent value="organisation" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="mainContactPerson"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contact principal</FormLabel>
                            <FormControl>
                              <Input 
                                placeholder="Qui valide quoi..."
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="involvedTeam"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Équipe impliquée</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Comité, service marketing, IT..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="validationWorkflow"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Workflow de validation</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Maquettes, contenus, planning..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="clientAvailability"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Disponibilité client</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Pour échanges réguliers..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="expectedInvolvement"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Implication attendue</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Fourniture de contenus, validations..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>

                    {/* Onglet Contraintes & Risques */}
                    <TabsContent value="constraints" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="legalConstraints"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contraintes légales</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="RGPD, mentions obligatoires, normes..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="technicalConstraints"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contraintes techniques</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Logiciels internes, compatibilités..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="identifiedRisks"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Risques identifiés</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Dépendance fournisseurs, retards, manque de contenu..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="planB"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Plan B</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Si une fonctionnalité est trop complexe ou trop chère..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>

                    <TabsContent value="deliverables" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="expectedDeliverables"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Livrables attendus</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Site web, formation, documentation, maintenance..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="successIndicators"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Indicateurs de succès</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="KPIs: trafic, conversions, CA, satisfaction client..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="postProjectMaintenance"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Maintenance post-projet</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Qui fait quoi après le projet..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="futureEvolution"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Évolution future</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Nouvelles fonctionnalités, multi-langues, nouveaux marchés..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>

                    <TabsContent value="validation" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="finalSummary"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Résumé final</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Résumé écrit du cahier des charges..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="checkedValidations"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Validations cochées</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Points de validation client..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="signedAgreement"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Accord client validé</FormLabel>
                              <FormDescription>
                                Le client a validé et signé le document de découverte
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                    </TabsContent>
                  </Tabs>
                </div>
              )}

              {/* Section Devis - visible seulement pour l'étape quote */}
              {form.watch("stage") === "quote" && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-4">Informations du devis</h3>
                  <div className="space-y-4">
                    <FormField
                      control={form.control}
                      name="quoteNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Numéro de devis</FormLabel>
                          <FormControl>
                            <Input placeholder="Ex: DEV-2024-001" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="proposedSolution"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Solution proposée</FormLabel>
                          <FormControl>
                            <Textarea 
                              placeholder="Description de la solution proposée..."
                              rows={4}
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="deliverables"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Livrables</FormLabel>
                          <FormControl>
                            <Textarea 
                              placeholder="Liste des livrables inclus..."
                              rows={3}
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="pricing"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Tarification</FormLabel>
                          <FormControl>
                            <Textarea 
                              placeholder="Détails de la tarification..."
                              rows={3}
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="termsConditions"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Conditions générales</FormLabel>
                          <FormControl>
                            <Textarea 
                              placeholder="Conditions de paiement, garanties..."
                              rows={3}
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="validUntil"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Valide jusqu'au</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              )}

              {/* Section Onboarding - visible seulement pour l'étape onboarding */}
              {form.watch("stage") === "onboarding" && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-4">Informations d'onboarding</h3>
                  {onboardingTabs && onboardingTabs.length > 0 ? (
                    <Tabs defaultValue={onboardingTabs[0]?.key || "launch"} className="w-full">
                      <TabsList className="grid w-full grid-cols-3">
                        {onboardingTabs
                          .filter(tab => tab.isActive !== false)
                          .sort((a, b) => a.displayOrder - b.displayOrder)
                          .map((tab) => (
                            <TabsTrigger key={tab.key} value={tab.key}>
                              {tab.label}
                            </TabsTrigger>
                          ))}
                      </TabsList>
                    
                    <TabsContent value="launch" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="kickoffDate"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Date de lancement</FormLabel>
                            <FormControl>
                              <Input 
                                type="date"
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Date officielle de démarrage du projet
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="teamAssignment"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Équipe assignée</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Chef de projet : [Nom]\nDéveloppeur principal : [Nom]\nDesigner UX : [Nom]..."
                                rows={4}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Membres de l'équipe et leurs rôles
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="communicationPlan"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Plan de communication</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="- Réunion hebdomadaire : Lundi 10h\n- Point quotidien : 9h30\n- Rapport mensuel : Premier vendredi du mois..."
                                rows={4}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Fréquence et format des communications
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>
                    
                    <TabsContent value="planning" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="milestones"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Jalons du projet</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Phase 1 - Conception (2 semaines) :\n- Wireframes\n- Maquettes\n\nPhase 2 - Développement (4 semaines) :\n- Frontend\n- Backend\n- Intégrations..."
                                rows={6}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Étapes clés et livrables associés
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="deliverables"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Livrables</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="- Maquettes haute fidélité\n- Code source documenté\n- Guide d'utilisation\n- Formation équipe client..."
                                rows={4}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Liste des éléments à livrer au client
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>
                    
                    <TabsContent value="risks" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="riskAssessment"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Évaluation des risques</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Risque 1 : Retard de livraison des contenus client\nImpact : Moyen\nProbabilité : Élevée\n\nRisque 2 : Changement de scope en cours de projet\nImpact : Élevé\nProbabilité : Moyenne..."
                                rows={5}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Identification et analyse des risques potentiels
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="contingencyPlan"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Plan de contingence</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Actions de secours en cas de problème majeur..."
                                rows={3}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Solutions de repli et alternatives
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>
                  </Tabs>
                  ) : (
                    <div className="text-gray-500">Aucun onglet d'onboarding configuré</div>
                  )}
                </div>
              )}

              {/* Section Cahier des charges - visible seulement pour l'étape specification */}
              {form.watch("stage") === "specification" && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-4">Cahier des charges</h3>
                  <Tabs defaultValue="functional" className="w-full">
                    <TabsList className="grid grid-cols-4 w-full">
                      <TabsTrigger value="functional">Fonctionnel</TabsTrigger>
                      <TabsTrigger value="technical">Technique</TabsTrigger>
                      <TabsTrigger value="ux">UX/UI</TabsTrigger>
                      <TabsTrigger value="security">Sécurité</TabsTrigger>
                    </TabsList>

                    <TabsContent value="functional" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="functionalRequirements"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Exigences fonctionnelles</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="- Gestion des utilisateurs et des rôles\n- Fonctionnalités de recherche avancée\n- Export des données en CSV/PDF\n- Notifications en temps réel..."
                                rows={6}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Fonctionnalités et cas d'usage principaux
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>

                    <TabsContent value="technical" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="technicalRequirements"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Exigences techniques</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="- Technologies imposées (React, Node.js...)\n- Performance (temps de chargement < 2s)\n- Compatibilité navigateurs\n- Infrastructure Cloud..."
                                rows={6}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Contraintes techniques et infrastructure
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>

                    <TabsContent value="ux" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="uiUxRequirements"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Exigences UI/UX</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="- Design responsive mobile-first\n- Charte graphique à respecter\n- Interface intuitive sans formation\n- Dark mode optionnel..."
                                rows={5}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Design et expérience utilisateur
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="accessibilityRequirements"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Accessibilité</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="- Conformité WCAG 2.1 niveau AA\n- Navigation au clavier\n- Compatibilité lecteurs d'écran\n- Contraste élevé..."
                                rows={4}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Standards d'accessibilité à respecter
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>

                    <TabsContent value="security" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="securityRequirements"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Exigences de sécurité</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="- Authentification à deux facteurs\n- Chiffrement des données sensibles\n- Audit trail complet\n- Conformité RGPD..."
                                rows={5}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Mesures de sécurité et conformité
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>
                  </Tabs>
                </div>
              )}
            </form>
          </Form>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsCreateModalOpen(false)}>
              Annuler
            </Button>
            <Button 
              type="submit"
              form="create-lifecycle-form"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? "Création..." : editingLifecycle ? "Modifier" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de visualisation */}
      <Dialog open={isDetailModalOpen} onOpenChange={(open) => { 
        setIsDetailModalOpen(open); 
        if (!open) setViewingLifecycle(null); 
      }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Détails du dossier</DialogTitle>
          </DialogHeader>
          {viewingLifecycle ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold">{viewingLifecycle.title}</h3>
                <Badge className={statusConfig[viewingLifecycle.status as keyof typeof statusConfig].color}>
                  {statusConfig[viewingLifecycle.status as keyof typeof statusConfig].label}
                </Badge>
              </div>
              <div className="text-sm text-gray-600">
                Étape: {stageConfig[viewingLifecycle.stage as keyof typeof stageConfig].label} · 
                Priorité: {priorityConfig[viewingLifecycle.priority as keyof typeof priorityConfig].label}
              </div>
              {viewingLifecycle.description && <p>{viewingLifecycle.description}</p>}
            </div>
          ) : (
            <div>Chargement...</div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
                                          <FormItem>
                                            <FormLabel>
                                              {fieldConfig.label}
                                              {fieldConfig.required && <span className="text-red-500 ml-1">*</span>}
                                            </FormLabel>
                                            <FormControl>
                                              <Textarea 
                                                placeholder={fieldConfig.placeholder || ""}
                                                rows={4}
                                                {...field}
                                              />
                                            </FormControl>
                                            <FormMessage />
                                          </FormItem>
                                        )}
                                      />
                                    );
                                    
                                  case 'select':
                                    const selectOptions = fieldConfig.options ? 
                                      fieldConfig.options.split('\n').filter(opt => opt.trim()) : [];
                                    return (
                                      <FormField
                                        key={fieldConfig.id}
                                        control={form.control}
                                        name={fieldConfig.fieldKey as any}
                                        render={({ field }) => (
                                          <FormItem>
                                            <FormLabel>
                                              {fieldConfig.label}
                                              {fieldConfig.required && <span className="text-red-500 ml-1">*</span>}
                                            </FormLabel>
                                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                                              <FormControl>
                                                <SelectTrigger>
                                                  <SelectValue placeholder={fieldConfig.placeholder || "Sélectionnez..."} />
                                                </SelectTrigger>
                                              </FormControl>
                                              <SelectContent>
                                                {selectOptions.map((option, idx) => (
                                                  <SelectItem key={idx} value={option}>
                                                    {option}
                                                  </SelectItem>
                                                ))}
                                              </SelectContent>
                                            </Select>
                                            <FormMessage />
                                          </FormItem>
                                        )}
                                      />
                                    );
                                    
                                  case 'checkbox':
                                    return (
                                      <FormField
                                        key={fieldConfig.id}
                                        control={form.control}
                                        name={fieldConfig.fieldKey as any}
                                        render={({ field }) => (
                                          <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                                            <FormControl>
                                              <Checkbox
                                                checked={field.value}
                                                onCheckedChange={field.onChange}
                                              />
                                            </FormControl>
                                            <div className="space-y-1 leading-none">
                                              <FormLabel>
                                                {fieldConfig.label}
                                                {fieldConfig.required && <span className="text-red-500 ml-1">*</span>}
                                              </FormLabel>
                                            </div>
                                          </FormItem>
                                        )}
                                      />
                                    );
                                    
                                  case 'radio':
                                    const radioOptions = fieldConfig.options ? 
                                      fieldConfig.options.split('\n').filter(opt => opt.trim()) : [];
                                    return (
                                      <FormField
                                        key={fieldConfig.id}
                                        control={form.control}
                                        name={fieldConfig.fieldKey as any}
                                        render={({ field }) => (
                                          <FormItem className="space-y-3">
                                            <FormLabel>
                                              {fieldConfig.label}
                                              {fieldConfig.required && <span className="text-red-500 ml-1">*</span>}
                                            </FormLabel>
                                            <FormControl>
                                              <RadioGroup
                                                onValueChange={field.onChange}
                                                defaultValue={field.value}
                                                className="flex flex-col space-y-1"
                                              >
                                                {radioOptions.map((option, idx) => (
                                                  <FormItem key={idx} className="flex items-center space-x-3 space-y-0">
                                                    <FormControl>
                                                      <RadioGroupItem value={option} />
                                                    </FormControl>
                                                    <FormLabel className="font-normal">
                                                      {option}
                                                    </FormLabel>
                                                  </FormItem>
                                                ))}
                                              </RadioGroup>
                                            </FormControl>
                                            <FormMessage />
                                          </FormItem>
                                        )}
                                      />
                                    );
                                    
                                  default:
                                    return null;
                                }
                              })
                            ) : (
                              // Fallback aux champs par défaut si aucun champ configuré
                              <div className="space-y-4">
                                {tab.key === 'launch' && (
                                  <>
                                    <FormField
                                      control={form.control}
                                      name="kickoffDate"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Date de lancement</FormLabel>
                                          <FormControl>
                                            <Input type="date" {...field} />
                                          </FormControl>
                                          <FormDescription>
                                            Date de démarrage officiel du projet
                                          </FormDescription>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                    <FormField
                                      control={form.control}
                                      name="teamAssignment"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Équipe assignée</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="Chef de projet, développeurs, designers, responsables..."
                                              rows={4}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormDescription>
                                            Membres de l'équipe et leurs rôles
                                          </FormDescription>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                    <FormField
                                      control={form.control}
                                      name="communicationPlan"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Plan de communication</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="- Réunion hebdomadaire le lundi 14h\n- Points quotidiens sur Slack\n- Revue mensuelle avec le client..."
                                              rows={4}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormDescription>
                                            Fréquence et format des échanges
                                          </FormDescription>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                  </>
                                )}
                                {tab.key === 'planning' && (
                                  <>
                                    <FormField
                                      control={form.control}
                                      name="milestones"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Jalons du projet</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="Phase 1 : Conception (2 semaines)\nPhase 2 : Développement (6 semaines)\nPhase 3 : Tests (2 semaines)\nPhase 4 : Déploiement (1 semaine)"
                                              rows={6}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormDescription>
                                            Principales étapes et durées estimées
                                          </FormDescription>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                    <FormField
                                      control={form.control}
                                      name="deliverables"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Livrables attendus</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="- Documentation technique\n- Code source\n- Tests automatisés\n- Guide utilisateur..."
                                              rows={4}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormDescription>
                                            Liste des éléments à livrer
                                          </FormDescription>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                  </>
                                )}
                                {tab.key === 'risks' && (
                                  <>
                                    <FormField
                                      control={form.control}
                                      name="riskAssessment"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Évaluation des risques</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="Risque 1 : Retard de livraison\n- Probabilité : Moyenne\n- Impact : Élevé\n- Mitigation : Suivi hebdomadaire et ressources supplémentaires si nécessaire\n\nRisque 2 : Changement de périmètre..."
                                              rows={6}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormDescription>
                                            Risques identifiés et plans de mitigation
                                          </FormDescription>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                    <FormField
                                      control={form.control}
                                      name="contingencyPlan"
                                      render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Plan de contingence</FormLabel>
                                          <FormControl>
                                            <Textarea 
                                              placeholder="Actions de secours en cas de problème majeur..."
                                              rows={3}
                                              {...field}
                                            />
                                          </FormControl>
                                          <FormDescription>
                                            Solutions de repli et alternatives
                                          </FormDescription>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                  </>
                                )}
                                {!['launch', 'planning', 'risks'].includes(tab.key) && (
                                  <div className="text-muted-foreground">
                                    Aucun champ configuré pour cet onglet. Utilisez l'administration pour ajouter des champs.
                                  </div>
                                )}
                              </div>
                            )}
                          </TabsContent>
                        );
                      })}
                  </Tabs>
                </div>
              )}

              {/* Section Cahier des charges - visible seulement pour l'étape specification */}
              {form.watch("stage") === "specification" && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-4">Cahier des charges</h3>
                  <Tabs defaultValue="functional" className="w-full">
                    <TabsList className="grid grid-cols-4 w-full">
                      <TabsTrigger value="functional">Fonctionnel</TabsTrigger>
                      <TabsTrigger value="technical">Technique</TabsTrigger>
                      <TabsTrigger value="ux">UX/UI</TabsTrigger>
                      <TabsTrigger value="security">Sécurité</TabsTrigger>
                    </TabsList>

                    <TabsContent value="functional" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="functionalRequirements"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Exigences fonctionnelles</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="- Gestion des utilisateurs et des rôles\n- Fonctionnalités de recherche avancée\n- Export des données en CSV/PDF\n- Notifications en temps réel..."
                                rows={6}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Fonctionnalités et cas d'usage principaux
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="userStories"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>User Stories</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="En tant qu'administrateur, je veux pouvoir...\nEn tant qu'utilisateur final, je souhaite..."
                                rows={4}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Scénarios utilisateurs détaillés
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>

                    <TabsContent value="technical" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="technicalRequirements"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Exigences techniques</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="- Framework : React/Next.js\n- Backend : Node.js avec Express\n- Base de données : PostgreSQL\n- Hébergement : Cloud AWS/Azure..."
                                rows={5}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Stack technique et contraintes
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="integrationRequirements"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Exigences d'intégration</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="- API REST pour connexion avec CRM\n- Webhook pour notifications\n- SSO avec Active Directory\n- Import/Export avec systèmes tiers..."
                                rows={5}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              APIs et systèmes externes à connecter
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="performanceRequirements"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Exigences de performance</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="- Temps de réponse < 2 secondes\n- Support de 1000 utilisateurs simultanés\n- Disponibilité 99.9%\n- Sauvegarde toutes les heures..."
                                rows={4}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Métriques de performance attendues
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>

                    <TabsContent value="ux" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="uiUxRequirements"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Exigences UI/UX</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="- Design responsive mobile-first\n- Charte graphique à respecter\n- Interface intuitive sans formation\n- Dark mode optionnel..."
                                rows={5}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Design et expérience utilisateur
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="accessibilityRequirements"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Accessibilité</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="- Conformité WCAG 2.1 niveau AA\n- Navigation au clavier\n- Compatibilité lecteurs d'écran\n- Contraste élevé..."
                                rows={4}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Standards d'accessibilité à respecter
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>

                    <TabsContent value="security" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="securityRequirements"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Exigences de sécurité</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="- Authentification à deux facteurs\n- Chiffrement des données sensibles\n- Audit trail complet\n- Conformité RGPD..."
                                rows={5}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Mesures de sécurité requises
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="acceptanceCriteria"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Critères d'acceptation</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="- Tests unitaires avec couverture > 80%\n- Tests d'intégration validés\n- Validation par les utilisateurs clés\n- Documentation complète livrée..."
                                rows={5}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Conditions de validation du projet
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>
                  </Tabs>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    resetForm();
                  }}
                >
                  Annuler
                </Button>
                <Button 
                  type="submit" 
                  disabled={updateMutation.isPending}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {updateMutation.isPending ? "Modification..." : "Modifier"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Modal de détail */}
      <Dialog open={isDetailModalOpen} onOpenChange={(open) => {
        setIsDetailModalOpen(open);
        if (!open) setViewingLifecycle(null);
      }}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{viewingLifecycle?.title}</DialogTitle>
          </DialogHeader>
          
          {viewingLifecycle && (
            <div className="space-y-4">
              {/* Informations générales */}
              <div className="flex flex-wrap gap-2 mb-4">
                <Badge className={stageConfig[viewingLifecycle.stage as keyof typeof stageConfig].color}>
                  {stageConfig[viewingLifecycle.stage as keyof typeof stageConfig].label}
                </Badge>
                <Badge className={statusConfig[viewingLifecycle.status as keyof typeof statusConfig].color}>
                  {statusConfig[viewingLifecycle.status as keyof typeof statusConfig].label}
                </Badge>
                <Badge className={priorityConfig[viewingLifecycle.priority as keyof typeof priorityConfig].color}>
                  {priorityConfig[viewingLifecycle.priority as keyof typeof priorityConfig].label}
                </Badge>
              </div>

              {/* Tabs pour les différentes étapes */}
              <Tabs defaultValue="discovery" className="w-full">
                <TabsList className="grid grid-cols-4 w-full">
                  <TabsTrigger value="discovery">Découverte Client</TabsTrigger>
                  <TabsTrigger value="quote">Devis</TabsTrigger>
                  <TabsTrigger value="onboarding">Onboarding</TabsTrigger>
                  <TabsTrigger value="specification">Cahier des charges</TabsTrigger>
                </TabsList>

                {/* Tab Découverte Client */}
                <TabsContent value="discovery" className="space-y-4 mt-4">
                  <div className="grid gap-4">
                    <h3 className="font-semibold text-lg">1. Contexte & Objectifs</h3>
                    {viewingLifecycle.companyPresentation && (
                      <div>
                        <Label className="text-sm font-medium">Présentation entreprise</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.companyPresentation}</p>
                      </div>
                    )}
                    {viewingLifecycle.businessObjectives && (
                      <div>
                        <Label className="text-sm font-medium">Objectifs business</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.businessObjectives}</p>
                      </div>
                    )}
                    {viewingLifecycle.currentProblem && (
                      <div>
                        <Label className="text-sm font-medium">Problématique actuelle</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.currentProblem}</p>
                      </div>
                    )}
                    {viewingLifecycle.longTermVision && (
                      <div>
                        <Label className="text-sm font-medium">Vision long terme</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.longTermVision}</p>
                      </div>
                    )}
                    {viewingLifecycle.budgetRange && (
                      <div>
                        <Label className="text-sm font-medium">Budget</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.budgetRange}</p>
                      </div>
                    )}
                    {viewingLifecycle.timelineExpected && (
                      <div>
                        <Label className="text-sm font-medium">Délais souhaités</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.timelineExpected}</p>
                      </div>
                    )}
                    
                    <Separator />
                    <h3 className="font-semibold text-lg">2. Cible & Personas</h3>
                    {viewingLifecycle.mainTargets && (
                      <div>
                        <Label className="text-sm font-medium">Cibles principales</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.mainTargets}</p>
                      </div>
                    )}
                    {viewingLifecycle.clientPainPoints && (
                      <div>
                        <Label className="text-sm font-medium">Points de douleur</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.clientPainPoints}</p>
                      </div>
                    )}
                    {viewingLifecycle.prioritySegments && (
                      <div>
                        <Label className="text-sm font-medium">Segments prioritaires</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.prioritySegments}</p>
                      </div>
                    )}
                    {viewingLifecycle.buyingMotivations && (
                      <div>
                        <Label className="text-sm font-medium">Motivations d'achat</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.buyingMotivations}</p>
                      </div>
                    )}
                    {viewingLifecycle.customerJourney && (
                      <div>
                        <Label className="text-sm font-medium">Parcours client</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.customerJourney}</p>
                      </div>
                    )}
                    
                    <Separator />
                    <h3 className="font-semibold text-lg">3. Offre & Produits/Services</h3>
                    {viewingLifecycle.mainProductsServices && (
                      <div>
                        <Label className="text-sm font-medium">Produits/Services principaux</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.mainProductsServices}</p>
                      </div>
                    )}
                    {viewingLifecycle.uniqueDifferentiators && (
                      <div>
                        <Label className="text-sm font-medium">Différenciateurs uniques</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.uniqueDifferentiators}</p>
                      </div>
                    )}
                    {viewingLifecycle.identifiedCompetitors && (
                      <div>
                        <Label className="text-sm font-medium">Concurrents identifiés</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.identifiedCompetitors}</p>
                      </div>
                    )}
                    {viewingLifecycle.competitiveBenchmark && (
                      <div>
                        <Label className="text-sm font-medium">Benchmark concurrentiel</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.competitiveBenchmark}</p>
                      </div>
                    )}
                    
                    <Separator />
                    <h3 className="font-semibold text-lg">4. Communication & Branding</h3>
                    {viewingLifecycle.communicationTone && (
                      <div>
                        <Label className="text-sm font-medium">Ton de communication</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.communicationTone}</p>
                      </div>
                    )}
                    {viewingLifecycle.visualUniverse && (
                      <div>
                        <Label className="text-sm font-medium">Univers visuel</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.visualUniverse}</p>
                      </div>
                    )}
                    {viewingLifecycle.existingBrandingAssets && (
                      <div>
                        <Label className="text-sm font-medium">Éléments de branding existants</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.existingBrandingAssets}</p>
                      </div>
                    )}
                    {viewingLifecycle.existingContent && (
                      <div>
                        <Label className="text-sm font-medium">Contenu existant</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.existingContent}</p>
                      </div>
                    )}
                    {viewingLifecycle.socialProof && (
                      <div>
                        <Label className="text-sm font-medium">Preuves sociales</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.socialProof}</p>
                      </div>
                    )}
                    
                    <Separator />
                    <h3 className="font-semibold text-lg">5. Site Web / Outils digitaux</h3>
                    {viewingLifecycle.currentWebState && (
                      <div>
                        <Label className="text-sm font-medium">État web actuel</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.currentWebState}</p>
                      </div>
                    )}
                    {viewingLifecycle.expectedFeatures && (
                      <div>
                        <Label className="text-sm font-medium">Fonctionnalités attendues</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.expectedFeatures}</p>
                      </div>
                    )}
                    {viewingLifecycle.desiredStructure && (
                      <div>
                        <Label className="text-sm font-medium">Structure souhaitée</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.desiredStructure}</p>
                      </div>
                    )}
                    {viewingLifecycle.currentSeo && (
                      <div>
                        <Label className="text-sm font-medium">SEO actuel</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.currentSeo}</p>
                      </div>
                    )}
                    {viewingLifecycle.trackingAnalytics && (
                      <div>
                        <Label className="text-sm font-medium">Tracking & Analytics</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.trackingAnalytics}</p>
                      </div>
                    )}
                    {viewingLifecycle.thirdPartyTools && (
                      <div>
                        <Label className="text-sm font-medium">Outils tiers</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.thirdPartyTools}</p>
                      </div>
                    )}
                    
                    <Separator />
                    <h3 className="font-semibold text-lg">6. Marketing & Acquisition</h3>
                    {viewingLifecycle.usedChannels && (
                      <div>
                        <Label className="text-sm font-medium">Canaux utilisés</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.usedChannels}</p>
                      </div>
                    )}
                    {viewingLifecycle.campaignHistory && (
                      <div>
                        <Label className="text-sm font-medium">Historique des campagnes</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.campaignHistory}</p>
                      </div>
                    )}
                    {viewingLifecycle.acquisitionObjectives && (
                      <div>
                        <Label className="text-sm font-medium">Objectifs d'acquisition</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.acquisitionObjectives}</p>
                      </div>
                    )}
                    {viewingLifecycle.advertisingTargets && (
                      <div>
                        <Label className="text-sm font-medium">Cibles publicitaires</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.advertisingTargets}</p>
                      </div>
                    )}
                    {viewingLifecycle.retargetingStrategy && (
                      <div>
                        <Label className="text-sm font-medium">Stratégie de retargeting</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.retargetingStrategy}</p>
                      </div>
                    )}
                    
                    <Separator />
                    <h3 className="font-semibold text-lg">7. Organisation & Process</h3>
                    {viewingLifecycle.mainContactPerson && (
                      <div>
                        <Label className="text-sm font-medium">Contact principal</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.mainContactPerson}</p>
                      </div>
                    )}
                    {viewingLifecycle.involvedTeam && (
                      <div>
                        <Label className="text-sm font-medium">Équipe impliquée</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.involvedTeam}</p>
                      </div>
                    )}
                    {viewingLifecycle.validationWorkflow && (
                      <div>
                        <Label className="text-sm font-medium">Workflow de validation</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.validationWorkflow}</p>
                      </div>
                    )}
                    {viewingLifecycle.clientAvailability && (
                      <div>
                        <Label className="text-sm font-medium">Disponibilité client</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.clientAvailability}</p>
                      </div>
                    )}
                    {viewingLifecycle.expectedInvolvement && (
                      <div>
                        <Label className="text-sm font-medium">Implication attendue</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.expectedInvolvement}</p>
                      </div>
                    )}
                    
                    <Separator />
                    <h3 className="font-semibold text-lg">8. Contraintes & Risques</h3>
                    {viewingLifecycle.legalConstraints && (
                      <div>
                        <Label className="text-sm font-medium">Contraintes légales</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.legalConstraints}</p>
                      </div>
                    )}
                    {viewingLifecycle.technicalConstraints && (
                      <div>
                        <Label className="text-sm font-medium">Contraintes techniques</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.technicalConstraints}</p>
                      </div>
                    )}
                    {viewingLifecycle.identifiedRisks && (
                      <div>
                        <Label className="text-sm font-medium">Risques identifiés</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.identifiedRisks}</p>
                      </div>
                    )}
                    {viewingLifecycle.planB && (
                      <div>
                        <Label className="text-sm font-medium">Plan B</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.planB}</p>
                      </div>
                    )}
                    
                    <Separator />
                    <h3 className="font-semibold text-lg">9. Livrables & Suivi</h3>
                    {viewingLifecycle.expectedDeliverables && (
                      <div>
                        <Label className="text-sm font-medium">Livrables attendus</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.expectedDeliverables}</p>
                      </div>
                    )}
                    {viewingLifecycle.successIndicators && (
                      <div>
                        <Label className="text-sm font-medium">Indicateurs de succès</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.successIndicators}</p>
                      </div>
                    )}
                    {viewingLifecycle.postProjectMaintenance && (
                      <div>
                        <Label className="text-sm font-medium">Maintenance post-projet</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.postProjectMaintenance}</p>
                      </div>
                    )}
                    {viewingLifecycle.futureEvolution && (
                      <div>
                        <Label className="text-sm font-medium">Évolutions futures</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.futureEvolution}</p>
                      </div>
                    )}
                    
                    <Separator />
                    <h3 className="font-semibold text-lg">10. Validation finale</h3>
                    {viewingLifecycle.finalSummary && (
                      <div>
                        <Label className="text-sm font-medium">Résumé final</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.finalSummary}</p>
                      </div>
                    )}
                    {viewingLifecycle.checkedValidations && (
                      <div>
                        <Label className="text-sm font-medium">Validations vérifiées</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.checkedValidations}</p>
                      </div>
                    )}
                    {viewingLifecycle.signedAgreement && (
                      <div>
                        <Label className="text-sm font-medium">Accord signé</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.signedAgreement ? "Oui" : "Non"}</p>
                      </div>
                    )}
                    
                    {/* Affichage des produits sélectionnés */}
                    {viewingLifecycle.selectedProducts && (
                      <>
                        <Separator />
                        <h3 className="font-semibold text-lg">Produits & Services sélectionnés</h3>
                        <div className="bg-gray-50 p-4 rounded-lg">
                          {(() => {
                            try {
                              const productsData = JSON.parse(viewingLifecycle.selectedProducts);
                              const selectedProds = productsData.products || [];
                              const selectedSubs = productsData.subOptions || [];
                              let total = 0;
                              
                              return (
                                <div className="space-y-2">
                                  {selectedProds.map((productId: string) => {
                                    const product = availableProducts.find(p => p.id === productId);
                                    if (product) {
                                      total += product.price;
                                      return (
                                        <div key={product.id}>
                                          <div className="flex justify-between">
                                            <span className="font-medium">{product.name}</span>
                                            <span className="text-green-600">{product.price}€</span>
                                          </div>
                                          {product.subOptions && (
                                            <div className="ml-4 space-y-1">
                                              {product.subOptions
                                                .filter(sub => selectedSubs.includes(sub.id))
                                                .map(sub => {
                                                  total += sub.price;
                                                  return (
                                                    <div key={sub.id} className="flex justify-between text-sm text-gray-600">
                                                      <span>+ {sub.name}</span>
                                                      <span className="text-green-600">+{sub.price}€</span>
                                                    </div>
                                                  );
                                                })}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    }
                                    return null;
                                  })}
                                  <Separator />
                                  <div className="flex justify-between font-bold">
                                    <span>Total</span>
                                    <span className="text-green-600">{total}€</span>
                                  </div>
                                </div>
                              );
                            } catch (e) {
                              return <p className="text-sm text-gray-500">Erreur lors du chargement des produits</p>;
                            }
                          })()}
                        </div>
                      </>
                    )}
                  </div>
                </TabsContent>

                {/* Tab Devis */}
                <TabsContent value="quote" className="space-y-4 mt-4">
                  <div className="grid gap-4">
                    {viewingLifecycle.quoteNumber && (
                      <div>
                        <Label className="text-sm font-medium">Numéro de devis</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.quoteNumber}</p>
                      </div>
                    )}
                    {viewingLifecycle.proposedSolution && (
                      <div>
                        <Label className="text-sm font-medium">Solution proposée</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.proposedSolution}</p>
                      </div>
                    )}
                    {viewingLifecycle.deliverables && (
                      <div>
                        <Label className="text-sm font-medium">Livrables</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.deliverables}</p>
                      </div>
                    )}
                    {viewingLifecycle.pricing && (
                      <div>
                        <Label className="text-sm font-medium">Tarification</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.pricing}</p>
                      </div>
                    )}
                    {viewingLifecycle.termsConditions && (
                      <div>
                        <Label className="text-sm font-medium">Conditions générales</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.termsConditions}</p>
                      </div>
                    )}
                    {viewingLifecycle.validUntil && (
                      <div>
                        <Label className="text-sm font-medium">Valide jusqu'au</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.validUntil}</p>
                      </div>
                    )}
                  </div>
                </TabsContent>

                {/* Tab Onboarding */}
                <TabsContent value="onboarding" className="space-y-4 mt-4">
                  <Tabs defaultValue="launch" className="w-full">
                    <TabsList className="grid w-full grid-cols-3">
                      <TabsTrigger value="launch">Lancement</TabsTrigger>
                      <TabsTrigger value="planning">Planning</TabsTrigger>
                      <TabsTrigger value="risks">Risques</TabsTrigger>
                    </TabsList>
                    
                    <TabsContent value="launch" className="space-y-4 mt-4">
                      <div className="grid gap-4">
                        {viewingLifecycle.kickoffDate && (
                          <div>
                            <Label className="text-sm font-medium">Date de lancement</Label>
                            <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.kickoffDate}</p>
                          </div>
                        )}
                        {viewingLifecycle.teamAssignment && (
                          <div>
                            <Label className="text-sm font-medium">Équipe assignée</Label>
                            <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.teamAssignment}</p>
                          </div>
                        )}
                        {viewingLifecycle.communicationPlan && (
                          <div>
                            <Label className="text-sm font-medium">Plan de communication</Label>
                            <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.communicationPlan}</p>
                          </div>
                        )}
                      </div>
                    </TabsContent>
                    
                    <TabsContent value="planning" className="space-y-4 mt-4">
                      <div className="grid gap-4">
                        {viewingLifecycle.milestones && (
                          <div>
                            <Label className="text-sm font-medium">Jalons du projet</Label>
                            <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.milestones}</p>
                          </div>
                        )}
                        {viewingLifecycle.deliverables && (
                          <div>
                            <Label className="text-sm font-medium">Livrables</Label>
                            <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.deliverables}</p>
                          </div>
                        )}
                      </div>
                    </TabsContent>
                    
                    <TabsContent value="risks" className="space-y-4 mt-4">
                      <div className="grid gap-4">
                        {viewingLifecycle.riskAssessment && (
                          <div>
                            <Label className="text-sm font-medium">Évaluation des risques</Label>
                            <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.riskAssessment}</p>
                          </div>
                        )}
                        {viewingLifecycle.contingencyPlan && (
                          <div>
                            <Label className="text-sm font-medium">Plan de contingence</Label>
                            <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.contingencyPlan}</p>
                          </div>
                        )}
                      </div>
                    </TabsContent>
                  </Tabs>
                </TabsContent>

                {/* Tab Cahier des charges */}
                <TabsContent value="specification" className="space-y-4 mt-4">
                  <div className="grid gap-4">
                    {viewingLifecycle.functionalRequirements && (
                      <div>
                        <Label className="text-sm font-medium">Exigences fonctionnelles</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.functionalRequirements}</p>
                      </div>
                    )}
                    {viewingLifecycle.technicalRequirements && (
                      <div>
                        <Label className="text-sm font-medium">Exigences techniques</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.technicalRequirements}</p>
                      </div>
                    )}
                    {viewingLifecycle.uiUxRequirements && (
                      <div>
                        <Label className="text-sm font-medium">Exigences UI/UX</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.uiUxRequirements}</p>
                      </div>
                    )}
                    {viewingLifecycle.integrationRequirements && (
                      <div>
                        <Label className="text-sm font-medium">Exigences d'intégration</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.integrationRequirements}</p>
                      </div>
                    )}
                    {viewingLifecycle.performanceRequirements && (
                      <div>
                        <Label className="text-sm font-medium">Exigences de performance</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.performanceRequirements}</p>
                      </div>
                    )}
                    {viewingLifecycle.securityRequirements && (
                      <div>
                        <Label className="text-sm font-medium">Exigences de sécurité</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.securityRequirements}</p>
                      </div>
                    )}
                    {viewingLifecycle.acceptanceCriteria && (
                      <div>
                        <Label className="text-sm font-medium">Critères d'acceptation</Label>
                        <p className="text-sm text-gray-600 mt-1">{viewingLifecycle.acceptanceCriteria}</p>
                      </div>
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}