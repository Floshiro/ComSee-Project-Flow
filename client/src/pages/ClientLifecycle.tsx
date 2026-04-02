import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Plus, Edit, Trash2, ArrowRight, Users, FileText, Handshake, ClipboardList, Search, X, Sparkles, Loader2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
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
  status: z.enum(["in_progress", "completed"]).default("in_progress"),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium").optional(),
  
  // Champs communs
  businessContext: z.string().nullish(),
  objectives: z.string().nullish(),
  budget: z.string().nullish(),
  timeline: z.string().nullish(),
  contactPerson: z.string().nullish(),
  
  // Découverte client - 1) Contexte & Objectifs
  companyPresentation: z.string().nullish(),
  businessObjectives: z.string().nullish(),
  currentProblem: z.string().nullish(),
  longTermVision: z.string().nullish(),
  budgetRange: z.string().nullish(),
  timelineExpected: z.string().nullish(),
  
  // 2) Cible & Personas
  mainTargets: z.string().nullish(),
  prioritySegments: z.string().nullish(),
  clientPainPoints: z.string().nullish(),
  buyingMotivations: z.string().nullish(),
  customerJourney: z.string().nullish(),
  
  // 3) Offre & Produits/Services
  mainProductsServices: z.string().nullish(),
  uniqueDifferentiators: z.string().nullish(),
  identifiedCompetitors: z.string().nullish(),
  competitiveBenchmark: z.string().nullish(),
  
  // 4) Communication & Branding
  existingBrandingAssets: z.string().nullish(),
  communicationTone: z.string().nullish(),
  visualUniverse: z.string().nullish(),
  existingContent: z.string().nullish(),
  socialProof: z.string().nullish(),
  
  // 5) Site Web / Outils digitaux
  currentWebState: z.string().nullish(),
  expectedFeatures: z.string().nullish(),
  desiredStructure: z.string().nullish(),
  currentSeo: z.string().nullish(),
  trackingAnalytics: z.string().nullish(),
  thirdPartyTools: z.string().nullish(),
  
  // 6) Marketing & Acquisition
  usedChannels: z.string().nullish(),
  campaignHistory: z.string().nullish(),
  acquisitionObjectives: z.string().nullish(),
  advertisingTargets: z.string().nullish(),
  retargetingStrategy: z.string().nullish(),
  
  // 7) Organisation & Process
  mainContactPerson: z.string().nullish(),
  involvedTeam: z.string().nullish(),
  validationWorkflow: z.string().nullish(),
  clientAvailability: z.string().nullish(),
  expectedInvolvement: z.string().nullish(),
  
  // 8) Contraintes & Risques
  legalConstraints: z.string().nullish(),
  technicalConstraints: z.string().nullish(),
  identifiedRisks: z.string().nullish(),
  planB: z.string().nullish(),
  
  // 9) Livrables & Suivi
  expectedDeliverables: z.string().nullish(),
  successIndicators: z.string().nullish(),
  postProjectMaintenance: z.string().nullish(),
  futureEvolution: z.string().nullish(),
  
  // 10) Validation finale
  finalSummary: z.string().nullish(),
  checkedValidations: z.string().nullish(),
  signedAgreement: z.boolean().optional(),
  
  // Liste produits/services
  selectedProducts: z.string().nullish(),
  adjustedPrices: z.string().nullish(), // JSON des prix ajustés: {"productId": "prix"}
  
  // Anciens champs (compatibilité)
  companySize: z.string().nullish(),
  currentSolution: z.string().nullish(),
  painPoints: z.string().nullish(),
  successCriteria: z.string().nullish(),
  stakeholders: z.string().nullish(),
  
  // Devis
  proposedSolution: z.string().nullish(),
  deliverables: z.string().nullish(),
  pricing: z.string().nullish(),
  termsConditions: z.string().nullish(),
  validUntil: z.string().nullish(),
  quoteNumber: z.string().nullish(),
  
  // Onboarding
  kickoffDate: z.string().nullish(),
  teamAssignment: z.string().nullish(),
  communicationPlan: z.string().nullish(),
  milestones: z.string().nullish(),
  riskAssessment: z.string().nullish(),
  contingencyPlan: z.string().nullish(),
  
  // Cahier des charges
  functionalRequirements: z.string().nullish(),
  userStories: z.string().nullish(),
  technicalRequirements: z.string().nullish(),
  uiUxRequirements: z.string().nullish(),
  accessibilityRequirements: z.string().nullish(),
  integrationRequirements: z.string().nullish(),
  performanceRequirements: z.string().nullish(),
  securityRequirements: z.string().nullish(),
  acceptanceCriteria: z.string().nullish(),
}).passthrough(); // Permet d'accepter les champs dynamiques configurés dans onboarding-tabs-admin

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
    label: "Proposition",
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
  in_progress: { label: "En cours", color: "bg-blue-100 text-blue-800" },
  completed: { label: "Terminé", color: "bg-green-100 text-green-800" },
};

const priorityConfig = {
  low: { label: "Faible", color: "bg-gray-100 text-gray-800" },
  medium: { label: "Moyen", color: "bg-blue-100 text-blue-800" },
  high: { label: "Élevé", color: "bg-orange-100 text-orange-800" },
  urgent: { label: "Urgent", color: "bg-red-100 text-red-800" }
};

// Composant liste incrémentable
function ListFieldInput({ value, onChange }: { value: any; onChange: (v: string) => void }) {
  const [inputVal, setInputVal] = useState("");
  const items: string[] = (() => {
    try { const p = JSON.parse(String(value || "[]")); return Array.isArray(p) ? p : []; }
    catch { return String(value || "").split("\n").filter(Boolean); }
  })();
  const add = () => {
    const v = inputVal.trim();
    if (!v) return;
    onChange(JSON.stringify([...items, v]));
    setInputVal("");
  };
  const remove = (i: number) => onChange(JSON.stringify(items.filter((_, idx) => idx !== i)));
  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-2 bg-muted/50 rounded px-3 py-1.5">
          <span className="flex-1 text-sm">{item}</span>
          <button type="button" onClick={() => remove(i)} className="text-muted-foreground hover:text-destructive transition-colors">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      <div className="flex gap-2">
        <Input
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          placeholder="Ajouter un service..."
          className="flex-1"
        />
        <Button type="button" variant="outline" size="sm" onClick={add}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// Composant liste produits avec sélection + champ libre
function ProductListInput({ value, onChange, products }: {
  value: any;
  onChange: (v: string) => void;
  products: { id: number; name: string }[];
}) {
  const [selectedProduct, setSelectedProduct] = useState("");
  const [note, setNote] = useState("");
  type ProdItem = { productName: string; note: string };
  const items: ProdItem[] = (() => {
    try { const p = JSON.parse(String(value || "[]")); return Array.isArray(p) ? p : []; }
    catch { return []; }
  })();
  const add = () => {
    if (!selectedProduct) return;
    onChange(JSON.stringify([...items, { productName: selectedProduct, note }]));
    setSelectedProduct("");
    setNote("");
  };
  const remove = (i: number) => onChange(JSON.stringify(items.filter((_, idx) => idx !== i)));
  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div key={i} className="flex items-start gap-2 bg-muted/50 rounded px-3 py-2">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium">{item.productName}</p>
            {item.note && <p className="text-xs text-muted-foreground">{item.note}</p>}
          </div>
          <button type="button" onClick={() => remove(i)} className="text-muted-foreground hover:text-destructive mt-0.5">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      <div className="space-y-2 border rounded p-3 bg-background">
        <Select value={selectedProduct} onValueChange={setSelectedProduct}>
          <SelectTrigger>
            <SelectValue placeholder="Choisir un produit..." />
          </SelectTrigger>
          <SelectContent>
            {products.map((p) => (
              <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex gap-2">
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Précision / note libre..."
            className="flex-1"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          />
          <Button type="button" variant="outline" size="sm" onClick={add} disabled={!selectedProduct}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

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
  const [selectedViewSection, setSelectedViewSection] = useState<string>("discovery");
  
  // États pour la création inline de client
  const [showNewClientForm, setShowNewClientForm] = useState(false);
  const [newClientData, setNewClientData] = useState({
    name: "",
    firstName: "",
    email: "",
    phone: "",
    company: "",
  });
  
  // États pour l'édition des prix
  const [editingPrices, setEditingPrices] = useState(false);
  const [tempPrices, setTempPrices] = useState<{[key: number]: string}>({});
  
  // États pour le préremplissage IA
  const [isAiPrefillModalOpen, setIsAiPrefillModalOpen] = useState(false);
  const [aiPrefillSummary, setAiPrefillSummary] = useState("");
  const [aiPrefillStage, setAiPrefillStage] = useState<"discovery" | "onboarding">("discovery");
  const [highlightedFields, setHighlightedFields] = useState<string[]>([]);

  // Refs pour l'avancement d'étape après enregistrement
  const advanceOnSaveRef = useRef(false);
  const editingLifecycleRef = useRef<ClientLifecycle | null>(null);

  // Récupérer les dossiers du cycle de vie client
  const { data: lifecycles = [], isLoading } = useQuery<ClientLifecycle[]>({
    queryKey: ["/api/client-lifecycle"],
  });

  // Récupérer les clients pour le dropdown
  const { data: clients = [], isLoading: clientsLoading } = useQuery<{ id: number; name: string; company?: string; }[]>({
    queryKey: ["/api/clients"],
  });
  
  // Mutation pour créer un nouveau client
  const createClientMutation = useMutation({
    mutationFn: async (clientData: { name: string; firstName: string; email: string; phone: string; company: string }) => {
      const response = await apiRequest("POST", "/api/clients", {
        name: clientData.firstName ? `${clientData.name} ${clientData.firstName}`.trim() : clientData.name,
        email: clientData.email,
        phone: clientData.phone,
        company: clientData.company,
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
      
      // Sélectionner automatiquement le nouveau client dans le formulaire
      form.setValue("clientId", newClient.id);
      
      // Fermer le formulaire de création
      setShowNewClientForm(false);
      setNewClientData({ name: "", firstName: "", email: "", phone: "", company: "" });
      
      toast({
        title: "Succès",
        description: "Client créé avec succès",
      });
      
      // Invalider pour rafraîchir avec les données complètes du serveur
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
    },
    onError: (error: Error) => {
      console.error("Error creating client:", error);
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la création du client",
        variant: "destructive",
      });
    },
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
  
  // Récupérer les onglets configurables pour discovery
  const { data: discoveryTabs = [] } = useQuery<{ id: number; key: string; label: string; displayOrder: number; isActive: boolean; }[]>({
    queryKey: ["/api/discovery-tabs"],
  });
  
  // Récupérer les champs configurés pour discovery
  const { data: discoveryFieldConfigs = [] } = useQuery<{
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
    queryKey: ["/api/discovery-field-configs"],
  });
  
  // Récupérer les produits pour la sélection dans l'étape proposition
  const { data: products = [] } = useQuery<{
    id: number;
    name: string;
    description: string | null;
    category: string | null;
    price: string | null;
    isRecurring: boolean | null;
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
      selectedProducts: "",
      adjustedPrices: "",
    },
  });

  // Mettre à jour automatiquement le titre quand l'étape ou le client change
  const watchStage = form.watch("stage");
  const watchClientId = form.watch("clientId");
  
  useEffect(() => {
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
        form.setValue("clientId", clientId);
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
      if (advanceOnSaveRef.current && editingLifecycleRef.current) {
        const lc = editingLifecycleRef.current;
        advanceOnSaveRef.current = false;
        editingLifecycleRef.current = null;
        toast({ title: "Succès", description: "Dossier enregistré et avancé à l'étape suivante" });
        handleProgressToNext(lc);
      } else {
        advanceOnSaveRef.current = false;
        editingLifecycleRef.current = null;
        toast({ title: "Succès", description: "Dossier enregistré" });
      }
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

  // Mutation pour le préremplissage IA
  const aiPrefillMutation = useMutation({
    mutationFn: async ({ summary, stage }: { summary: string; stage: "discovery" | "onboarding" }) => {
      const response = await apiRequest("POST", "/api/client-lifecycle/ai-prefill", { summary, stage });
      return response.json();
    },
    onSuccess: (data: { fields: Record<string, string>; confidence: number; summary: string; fieldsCount: number }) => {
      // Vérifier si des champs ont été extraits
      if (data.fieldsCount === 0) {
        toast({
          title: "Aucune information extraite",
          description: "L'IA n'a pas trouvé d'informations à extraire du texte fourni. Essayez avec un résumé plus détaillé.",
          variant: "destructive",
        });
        return;
      }
      
      // Appliquer les champs extraits au formulaire
      const fieldKeys = Object.keys(data.fields);
      let appliedCount = 0;
      fieldKeys.forEach((key) => {
        const value = data.fields[key];
        if (value) {
          form.setValue(key as any, value, { shouldDirty: true });
          appliedCount++;
        }
      });
      
      // Mettre en évidence les champs modifiés
      setHighlightedFields(fieldKeys);
      
      // Supprimer la mise en évidence après 8 secondes
      const timeoutId = setTimeout(() => setHighlightedFields([]), 8000);
      
      setIsAiPrefillModalOpen(false);
      setAiPrefillSummary("");
      
      toast({
        title: "Préremplissage réussi",
        description: `${appliedCount} champs ont été remplis automatiquement (confiance: ${Math.round(data.confidence * 100)}%). Les champs modifiés sont surlignés en vert.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de l'analyse IA",
        variant: "destructive",
      });
    },
  });

  const handleAiPrefill = () => {
    if (aiPrefillSummary.trim().length < 10) {
      toast({
        title: "Texte trop court",
        description: "Veuillez entrer au moins 10 caractères",
        variant: "destructive",
      });
      return;
    }
    aiPrefillMutation.mutate({ summary: aiPrefillSummary, stage: aiPrefillStage });
  };

  // Fonction pour obtenir le style de mise en évidence IA
  const getHighlightClass = (fieldName: string) => {
    return highlightedFields.includes(fieldName) 
      ? "ring-2 ring-green-500 ring-offset-2 bg-green-50 dark:bg-green-950/30 transition-all duration-300" 
      : "";
  };

  const onSubmit = (data: ClientLifecycleForm) => {
    if (editingLifecycle) {
      editingLifecycleRef.current = editingLifecycle;
      updateMutation.mutate({ id: editingLifecycle.id, ...data });
    } else {
      const selectedClient = clients?.find(c => c.id === data.clientId);
      const stageLabel = stageConfig[data.stage as keyof typeof stageConfig]?.label;
      const clientName = selectedClient?.company || selectedClient?.name || "Client";
      const autoTitle = `${stageLabel} - ${clientName}`;
      
      createMutation.mutate({
        ...data,
        title: autoTitle
      });
    }
  };

  const handleEdit = (lifecycle: ClientLifecycle) => {
    setEditingLifecycle(lifecycle);
    
    // Créer l'objet de données avec les champs standard
    const formData: any = {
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
      // Proposition fields
      selectedProducts: lifecycle.selectedProducts || "",
      adjustedPrices: lifecycle.adjustedPrices || "",
      proposedSolution: lifecycle.proposedSolution || "",
      deliverables: lifecycle.deliverables || "",
      pricing: lifecycle.pricing || "",
      termsConditions: lifecycle.termsConditions || "",
      validUntil: lifecycle.validUntil || "",
      quoteNumber: lifecycle.quoteNumber || "",
      // Onboarding fields
      kickoffDate: lifecycle.kickoffDate || "",
      teamAssignment: lifecycle.teamAssignment || "",
      communicationPlan: lifecycle.communicationPlan || "",
      milestones: lifecycle.milestones || "",
      riskAssessment: lifecycle.riskAssessment || "",
      contingencyPlan: lifecycle.contingencyPlan || "",
    };
    
    // Ajouter les champs dynamiques configurés (onboarding)
    onboardingFieldConfigs.forEach(fieldConfig => {
      const fieldValue = (lifecycle as any)[fieldConfig.fieldKey];
      if (fieldValue !== undefined) {
        formData[fieldConfig.fieldKey] = fieldValue;
      }
    });
    
    // Ajouter les champs dynamiques configurés (discovery)
    discoveryFieldConfigs.forEach(fieldConfig => {
      const fieldValue = (lifecycle as any)[fieldConfig.fieldKey];
      if (fieldValue !== undefined) {
        formData[fieldConfig.fieldKey] = fieldValue;
      }
    });
    
    form.reset(formData);
    setIsEditModalOpen(true);
  };

  const handleViewDetails = (lifecycle: ClientLifecycle) => {
    setViewingLifecycle(lifecycle);
    setIsDetailModalOpen(true);
    setEditingPrices(false);
    setTempPrices({});
  };
  
  // Réinitialiser l'édition des prix quand on change de dossier
  useEffect(() => {
    setEditingPrices(false);
    setTempPrices({});
  }, [viewingLifecycle]);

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
      lifecycle.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lifecycle.client?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lifecycle.client?.company?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesStage && matchesSearch;
  });

  const getStageStats = () => {
    const stats: { [key: string]: number } = {};
    Object.keys(stageConfig).forEach(stage => {
      stats[stage] = lifecycles.filter(l => l.stage === stage).length;
    });
    return stats;
  };

  const stats = getStageStats();

  // Fonction pour générer un devis PDF
  const generateQuotePDF = (lifecycle: any, client: any, selectedProducts: any[]) => {
    const quoteWindow = window.open('', '_blank');
    if (!quoteWindow) {
      toast({
        title: "Erreur",
        description: "Impossible d'ouvrir une nouvelle fenêtre. Vérifiez les paramètres de votre navigateur.",
        variant: "destructive",
      });
      return;
    }

    const today = new Date().toLocaleDateString('fr-FR');
    const clientName = client?.company || client?.name || 'Client';
    
    const html = `
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Devis - ${lifecycle.quoteNumber || 'N/A'}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { 
            font-family: Arial, sans-serif; 
            line-height: 1.6; 
            color: #333; 
            padding: 40px;
            max-width: 900px;
            margin: 0 auto;
          }
          .header { 
            border-bottom: 3px solid #3B82F6; 
            padding-bottom: 20px; 
            margin-bottom: 30px;
            display: flex;
            justify-content: space-between;
            align-items: start;
          }
          .header h1 { color: #3B82F6; font-size: 32px; }
          .header .quote-number { font-size: 14px; color: #666; margin-top: 5px; }
          .header .date { text-align: right; color: #666; }
          .section { margin-bottom: 30px; }
          .section-title { 
            font-size: 18px; 
            font-weight: bold; 
            color: #3B82F6; 
            margin-bottom: 15px;
            border-bottom: 2px solid #E5E7EB;
            padding-bottom: 8px;
          }
          .client-info { background: #F3F4F6; padding: 15px; border-radius: 8px; }
          .client-info p { margin-bottom: 5px; }
          .products-table { 
            width: 100%; 
            border-collapse: collapse; 
            margin-top: 10px;
          }
          .products-table th { 
            background: #3B82F6; 
            color: white; 
            padding: 12px; 
            text-align: left;
            font-weight: 600;
          }
          .products-table td { 
            padding: 12px; 
            border-bottom: 1px solid #E5E7EB;
          }
          .products-table tr:hover { background: #F9FAFB; }
          .info-block { 
            background: #F9FAFB; 
            padding: 15px; 
            border-radius: 8px; 
            margin-bottom: 15px;
          }
          .info-block h3 { 
            font-size: 14px; 
            font-weight: bold; 
            color: #374151; 
            margin-bottom: 8px;
          }
          .info-block p { 
            font-size: 14px; 
            color: #6B7280; 
            white-space: pre-wrap;
          }
          .total { 
            text-align: right; 
            font-size: 20px; 
            font-weight: bold; 
            color: #3B82F6;
            margin-top: 20px;
          }
          .footer { 
            margin-top: 50px; 
            padding-top: 20px; 
            border-top: 2px solid #E5E7EB;
            text-align: center;
            color: #6B7280;
            font-size: 12px;
          }
          @media print {
            body { padding: 20px; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1>PROPOSITION COMMERCIALE</h1>
            <p class="quote-number">N° ${lifecycle.quoteNumber || 'N/A'}</p>
          </div>
          <div class="date">
            <p><strong>Date :</strong> ${today}</p>
            ${lifecycle.validUntil ? `<p><strong>Valide jusqu'au :</strong> ${new Date(lifecycle.validUntil).toLocaleDateString('fr-FR')}</p>` : ''}
          </div>
        </div>

        <div class="section">
          <div class="section-title">Informations Client</div>
          <div class="client-info">
            <p><strong>Nom/Entreprise :</strong> ${clientName}</p>
            ${client?.email ? `<p><strong>Email :</strong> ${client.email}</p>` : ''}
            ${client?.phone ? `<p><strong>Téléphone :</strong> ${client.phone}</p>` : ''}
            ${client?.address ? `<p><strong>Adresse :</strong> ${client.address}</p>` : ''}
            ${lifecycle.contactPerson ? `<p><strong>Contact :</strong> ${lifecycle.contactPerson}</p>` : ''}
          </div>
        </div>

        ${lifecycle.proposedSolution ? `
        <div class="section">
          <div class="section-title">Solution Proposée</div>
          <div class="info-block">
            <p>${lifecycle.proposedSolution}</p>
          </div>
        </div>
        ` : ''}

        ${selectedProducts.length > 0 ? (() => {
          const parseAdjustedPrices = (value: any) => {
            if (!value || value.trim() === '') return {};
            try {
              return JSON.parse(value);
            } catch {
              return {};
            }
          };
          
          const adjustedPrices = parseAdjustedPrices(lifecycle.adjustedPrices);
          
          const getPrice = (product: any) => {
            if (adjustedPrices[product.id] !== undefined) {
              const adjusted = parseFloat(adjustedPrices[product.id]);
              return isNaN(adjusted) ? parseFloat(product.price || '0') : adjusted;
            }
            return parseFloat(product.price || '0');
          };
          
          const totalPrice = selectedProducts.reduce((sum, p) => sum + getPrice(p), 0);
          
          return `
        <div class="section">
          <div class="section-title">Produits / Services</div>
          <table class="products-table">
            <thead>
              <tr>
                <th>Produit/Service</th>
                <th>Catégorie</th>
                <th>Description</th>
                <th style="text-align: right;">Prix</th>
              </tr>
            </thead>
            <tbody>
              ${selectedProducts.map(product => {
                const price = getPrice(product);
                const originalPrice = parseFloat(product.price || '0');
                const hasDiscount = adjustedPrices[product.id] !== undefined && adjustedPrices[product.id] < originalPrice;
                return `
                <tr>
                  <td><strong>${product.name}</strong></td>
                  <td>${product.category || '-'}</td>
                  <td>${product.description || '-'}</td>
                  <td style="text-align: right;">
                    ${hasDiscount ? `<span style="text-decoration: line-through; color: #999; font-size: 0.85em;">${originalPrice.toFixed(2)} €</span><br>` : ''}
                    <span style="color: ${hasDiscount ? '#16a34a' : '#3B82F6'}; font-weight: bold;">${price.toFixed(2)} €${product.isRecurring ? '/mois' : ''}</span>
                  </td>
                </tr>
              `}).join('')}
            </tbody>
          </table>
          <div class="total">
            Total : ${totalPrice.toFixed(2)} €
          </div>
        </div>
        `})() : ''}

        ${lifecycle.deliverables ? `
        <div class="section">
          <div class="section-title">Livrables</div>
          <div class="info-block">
            <p>${lifecycle.deliverables}</p>
          </div>
        </div>
        ` : ''}

        ${lifecycle.pricing ? `
        <div class="section">
          <div class="section-title">Tarification</div>
          <div class="info-block">
            <p>${lifecycle.pricing}</p>
          </div>
        </div>
        ` : ''}

        ${lifecycle.timeline ? `
        <div class="section">
          <div class="section-title">Timeline</div>
          <div class="info-block">
            <p>${lifecycle.timeline}</p>
          </div>
        </div>
        ` : ''}

        ${lifecycle.termsConditions ? `
        <div class="section">
          <div class="section-title">Conditions Générales</div>
          <div class="info-block">
            <p>${lifecycle.termsConditions}</p>
          </div>
        </div>
        ` : ''}

        <div class="footer">
          <p>Ce document a été généré le ${today}</p>
          <p class="no-print" style="margin-top: 20px;">
            <button onclick="window.print()" style="padding: 10px 20px; background: #3B82F6; color: white; border: none; border-radius: 5px; cursor: pointer; font-size: 14px;">
              Imprimer / Enregistrer en PDF
            </button>
            <button onclick="window.close()" style="padding: 10px 20px; background: #6B7280; color: white; border: none; border-radius: 5px; cursor: pointer; font-size: 14px; margin-left: 10px;">
              Fermer
            </button>
          </p>
        </div>
      </body>
      </html>
    `;

    quoteWindow.document.write(html);
    quoteWindow.document.close();
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Cycle de vie client</h1>
          <p className="text-gray-600 mt-2">
            Gérez les dossiers clients à travers les différentes étapes
          </p>
        </div>
        <Button 
          onClick={() => setIsCreateModalOpen(true)}
          data-testid="button-create-lifecycle"
        >
          <Plus className="mr-2 h-4 w-4" /> Nouveau dossier
        </Button>
      </div>

      {/* Statistiques par étape */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {Object.entries(stageConfig).map(([key, config]) => {
          const Icon = config.icon;
          return (
            <Card key={key} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">{config.label}</p>
                    <p className="text-2xl font-bold">{stats[key] || 0}</p>
                  </div>
                  <Icon className={`h-8 w-8 ${config.color} p-1.5 rounded`} />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Filtres */}
      <div className="flex gap-4">
        <div className="flex-1">
          <Input
            placeholder="Rechercher par titre, description, client..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="max-w-md"
            data-testid="input-search"
          />
        </div>
        <Select value={selectedStage} onValueChange={setSelectedStage}>
          <SelectTrigger className="w-[200px]" data-testid="select-stage-filter">
            <SelectValue placeholder="Filtrer par étape" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les étapes</SelectItem>
            {Object.entries(stageConfig).map(([key, config]) => (
              <SelectItem key={key} value={key}>{config.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Liste des dossiers */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          <div className="col-span-full text-center py-8">Chargement...</div>
        ) : filteredLifecycles.length === 0 ? (
          <div className="col-span-full text-center py-8 text-gray-500">
            Aucun dossier trouvé
          </div>
        ) : (
          filteredLifecycles.map((lifecycle) => {
            const Icon = stageConfig[lifecycle.stage as keyof typeof stageConfig].icon;
            return (
              <Card 
                key={lifecycle.id} 
                className="hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => handleViewDetails(lifecycle)}
                data-testid={`card-lifecycle-${lifecycle.id}`}
              >
                <CardHeader className="pb-4">
                  <div className="flex items-start justify-between">
                    <Icon className={`h-6 w-6 ${stageConfig[lifecycle.stage as keyof typeof stageConfig].color} p-1 rounded`} />
                    <Badge className={(statusConfig[lifecycle.status as keyof typeof statusConfig] ?? statusConfig.in_progress).color}>
                      {(statusConfig[lifecycle.status as keyof typeof statusConfig] ?? statusConfig.in_progress).label}
                    </Badge>
                  </div>
                  <CardTitle className="text-lg mt-2">{lifecycle.title}</CardTitle>
                  {lifecycle.client && (
                    <CardDescription>
                      {lifecycle.client.company || lifecycle.client.name}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-end text-sm">
                    <span className="text-gray-500">
                      {new Date(lifecycle.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex gap-2 mt-4" onClick={(e) => e.stopPropagation()}>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handleEdit(lifecycle)}
                      data-testid={`button-edit-${lifecycle.id}`}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handleDelete(lifecycle.id)}
                      data-testid={`button-delete-${lifecycle.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    {canProgressToNext(lifecycle.stage) && (
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleProgressToNext(lifecycle)}
                        data-testid={`button-progress-${lifecycle.id}`}
                      >
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Modal de création/édition */}
      <Dialog open={isCreateModalOpen || isEditModalOpen} onOpenChange={(open) => {
        if (!open) {
          setIsCreateModalOpen(false);
          setIsEditModalOpen(false);
          setEditingLifecycle(null);
          form.reset();
        }
      }}>
        <DialogContent className="max-w-[100vw] w-[100vw] h-[100vh] max-h-[100vh] overflow-y-auto m-0 p-8">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle>
                {editingLifecycle ? "Modifier le dossier" : "Créer un nouveau dossier"}
              </DialogTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setAiPrefillStage(form.getValues("stage") === "onboarding" ? "onboarding" : "discovery");
                  setIsAiPrefillModalOpen(true);
                }}
                className="flex items-center gap-2"
              >
                <Sparkles className="h-4 w-4" />
                Préremplir via IA
              </Button>
            </div>
          </DialogHeader>
          
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="clientId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Client</FormLabel>
                      {!showNewClientForm ? (
                        <>
                          <Select 
                            onValueChange={(value) => {
                              if (value === "new") {
                                setShowNewClientForm(true);
                              } else {
                                field.onChange(parseInt(value));
                              }
                            }}
                            value={field.value?.toString()}
                            disabled={clientsLoading}
                          >
                            <FormControl>
                              <SelectTrigger data-testid="select-client">
                                <SelectValue placeholder={clientsLoading ? "Chargement..." : "Sélectionner un client"} />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {clients.map((client) => (
                                <SelectItem key={client.id} value={client.id.toString()}>
                                  {client.company || client.name}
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
                          {field.value && (
                            <p className="text-sm text-muted-foreground mt-1">
                              Client sélectionné : {clients.find(c => c.id === field.value)?.name || "Chargement..."}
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
                              placeholder="Nom de famille"
                              data-testid="input-client-name"
                            />
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="clientFirstName">Prénom interlocuteur principal</Label>
                            <Input
                              id="clientFirstName"
                              value={newClientData.firstName}
                              onChange={(e) => setNewClientData(prev => ({ ...prev, firstName: e.target.value }))}
                              placeholder="Prénom"
                              data-testid="input-client-firstname"
                            />
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="clientEmail">Email</Label>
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
                            <Label htmlFor="clientPhone">Téléphone</Label>
                            <Input
                              id="clientPhone"
                              type="tel"
                              value={newClientData.phone}
                              onChange={(e) => setNewClientData(prev => ({ ...prev, phone: e.target.value }))}
                              placeholder="+33 6 00 00 00 00"
                              data-testid="input-client-phone"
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
                              if (!newClientData.name.trim()) {
                                toast({
                                  title: "Erreur",
                                  description: "Le nom du client est requis",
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
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="stage"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Étape</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-stage">
                            <SelectValue placeholder="Sélectionner une étape" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {Object.entries(stageConfig).map(([key, config]) => (
                            <SelectItem key={key} value={key}>
                              {config.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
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
                    <FormLabel>Titre</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Titre du dossier" data-testid="input-title" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Statut</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-status">
                          <SelectValue placeholder="Sélectionner un statut" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.entries(statusConfig).map(([key, config]) => (
                          <SelectItem key={key} value={key}>
                            {config.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Section Discovery */}
              {form.watch("stage") === "discovery" && discoveryTabs.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-4">Découverte</h3>
                  <Tabs defaultValue={discoveryTabs[0]?.key || "context"} className="w-full">
                    <TabsList className={`grid w-full grid-cols-${Math.min(discoveryTabs.filter(t => t.isActive).length, 5)}`}>
                      {discoveryTabs
                        .filter(tab => tab.isActive)
                        .sort((a, b) => a.displayOrder - b.displayOrder)
                        .map(tab => (
                          <TabsTrigger key={tab.key} value={tab.key}>
                            {tab.label}
                          </TabsTrigger>
                        ))}
                    </TabsList>
                    
                    {/* Contenu dynamique des onglets discovery */}
                    {discoveryTabs
                      .filter(tab => tab.isActive)
                      .sort((a, b) => a.displayOrder - b.displayOrder)
                      .map(tab => {
                        const tabFields = discoveryFieldConfigs
                          .filter(field => field.tabSection === tab.key && field.isActive)
                          .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
                        
                        return (
                          <TabsContent key={tab.key} value={tab.key} className="space-y-4 mt-4">
                            {tabFields.length > 0 ? (
                              tabFields.map(fieldConfig => (
                                <FormField
                                  key={fieldConfig.id}
                                  control={form.control}
                                  name={fieldConfig.fieldKey as any}
                                  render={({ field }) => (
                                    <FormItem className={getHighlightClass(fieldConfig.fieldKey)}>
                                      <FormLabel>
                                        {fieldConfig.label}
                                        {fieldConfig.required && <span className="text-red-500 ml-1">*</span>}
                                      </FormLabel>
                                      {fieldConfig.type === 'checkbox' ? (
                                        <div className="flex items-center space-x-2">
                                          <FormControl>
                                            <Checkbox 
                                              checked={!!field.value}
                                              onCheckedChange={field.onChange}
                                              id={fieldConfig.fieldKey}
                                            />
                                          </FormControl>
                                          <Label htmlFor={fieldConfig.fieldKey} className="text-sm font-normal">
                                            {fieldConfig.placeholder || 'Cocher pour activer'}
                                          </Label>
                                        </div>
                                      ) : fieldConfig.type === 'text' ? (
                                        <FormControl>
                                          <Input 
                                            placeholder={fieldConfig.placeholder || ''} 
                                            {...field}
                                            value={String(field.value || '')}
                                          />
                                        </FormControl>
                                      ) : fieldConfig.type === 'textarea' ? (
                                        <FormControl>
                                          <Textarea 
                                            placeholder={fieldConfig.placeholder || ''} 
                                            className="min-h-[100px]"
                                            {...field}
                                            value={String(field.value || '')}
                                          />
                                        </FormControl>
                                      ) : fieldConfig.type === 'select' && fieldConfig.options ? (
                                        <Select 
                                          onValueChange={field.onChange} 
                                          defaultValue={String(field.value || '')}
                                        >
                                          <FormControl>
                                            <SelectTrigger>
                                              <SelectValue placeholder={fieldConfig.placeholder || 'Sélectionner...'} />
                                            </SelectTrigger>
                                          </FormControl>
                                          <SelectContent>
                                            {fieldConfig.options.split(',').map(option => (
                                              <SelectItem key={option.trim()} value={option.trim()}>
                                                {option.trim()}
                                              </SelectItem>
                                            ))}
                                          </SelectContent>
                                        </Select>
                                      ) : fieldConfig.type === 'radio' && fieldConfig.options ? (
                                        <FormControl>
                                          <RadioGroup 
                                            onValueChange={field.onChange} 
                                            defaultValue={String(field.value || '')}
                                          >
                                            {fieldConfig.options.split(',').map(option => (
                                              <div key={option.trim()} className="flex items-center space-x-2">
                                                <RadioGroupItem value={option.trim()} id={`${fieldConfig.fieldKey}-${option.trim()}`} />
                                                <Label htmlFor={`${fieldConfig.fieldKey}-${option.trim()}`}>{option.trim()}</Label>
                                              </div>
                                            ))}
                                          </RadioGroup>
                                        </FormControl>
                                      ) : fieldConfig.type === 'email' ? (
                                        <FormControl>
                                          <Input 
                                            type="email"
                                            placeholder={fieldConfig.placeholder || 'example@domain.com'} 
                                            {...field}
                                            value={String(field.value || '')}
                                          />
                                        </FormControl>
                                      ) : fieldConfig.type === 'tel' ? (
                                        <FormControl>
                                          <Input 
                                            type="tel"
                                            placeholder={fieldConfig.placeholder || '+33 1 23 45 67 89'} 
                                            {...field}
                                            value={String(field.value || '')}
                                          />
                                        </FormControl>
                                      ) : fieldConfig.type === 'url' ? (
                                        <FormControl>
                                          <Input 
                                            type="url"
                                            placeholder={fieldConfig.placeholder || 'https://example.com'} 
                                            {...field}
                                            value={String(field.value || '')}
                                          />
                                        </FormControl>
                                      ) : fieldConfig.type === 'number' ? (
                                        <FormControl>
                                          <Input 
                                            type="number"
                                            placeholder={fieldConfig.placeholder || '0'} 
                                            {...field}
                                            value={String(field.value || '')}
                                          />
                                        </FormControl>
                                      ) : fieldConfig.type === 'date' ? (
                                        <FormControl>
                                          <Input 
                                            type="date"
                                            {...field}
                                            value={String(field.value || '')}
                                          />
                                        </FormControl>
                                      ) : fieldConfig.type === 'list' ? (
                                        <ListFieldInput
                                          value={field.value}
                                          onChange={field.onChange}
                                        />
                                      ) : fieldConfig.type === 'product-list' ? (
                                        <ProductListInput
                                          value={field.value}
                                          onChange={field.onChange}
                                          products={products}
                                        />
                                      ) : (
                                        <FormControl>
                                          <Input 
                                            placeholder={fieldConfig.placeholder || ''} 
                                            {...field}
                                            value={String(field.value || '')}
                                          />
                                        </FormControl>
                                      )}
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />
                              ))
                            ) : (
                              <div className="text-gray-500">
                                Aucun champ configuré pour cet onglet. Veuillez configurer les champs dans Discovery Fields Admin.
                              </div>
                            )}
                          </TabsContent>
                        );
                      })}
                  </Tabs>
                </div>
              )}

              {/* Section Onboarding */}
              {form.watch("stage") === "onboarding" && onboardingTabs.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-4">Onboarding</h3>
                  <Tabs defaultValue={onboardingTabs[0]?.key || "launch"} className="w-full">
                    <TabsList className={`grid w-full grid-cols-${Math.min(onboardingTabs.filter(t => t.isActive).length, 5)}`}>
                      {onboardingTabs
                        .filter(tab => tab.isActive)
                        .sort((a, b) => a.displayOrder - b.displayOrder)
                        .map(tab => (
                          <TabsTrigger key={tab.key} value={tab.key}>
                            {tab.label}
                          </TabsTrigger>
                        ))}
                    </TabsList>
                    
                    {/* Contenu dynamique des onglets onboarding */}
                    {onboardingTabs
                      .filter(tab => tab.isActive)
                      .sort((a, b) => a.displayOrder - b.displayOrder)
                      .map(tab => {
                        const tabFields = onboardingFieldConfigs
                          .filter(field => field.tabSection === tab.key && field.isActive)
                          .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
                        

                        return (
                          <TabsContent key={tab.key} value={tab.key} className="space-y-4 mt-4">
                            {tabFields.length > 0 ? (
                              tabFields.map(fieldConfig => (
                                <FormField
                                  key={fieldConfig.id}
                                  control={form.control}
                                  name={fieldConfig.fieldKey as any}
                                  render={({ field }) => (
                                    <FormItem className={getHighlightClass(fieldConfig.fieldKey)}>
                                      <FormLabel>
                                        {fieldConfig.label}
                                        {fieldConfig.required && <span className="text-red-500 ml-1">*</span>}
                                      </FormLabel>
                                      {fieldConfig.type === 'checkbox' ? (
                                        <div className="flex items-center space-x-2">
                                          <FormControl>
                                            <Checkbox 
                                              checked={!!field.value}
                                              onCheckedChange={field.onChange}
                                              id={fieldConfig.fieldKey}
                                            />
                                          </FormControl>
                                          <Label htmlFor={fieldConfig.fieldKey} className="text-sm font-normal">
                                            {fieldConfig.placeholder || 'Cocher pour activer'}
                                          </Label>
                                        </div>
                                      ) : fieldConfig.type === 'text' ? (
                                        <FormControl>
                                          <Input 
                                            placeholder={fieldConfig.placeholder || ''} 
                                            {...field}
                                            value={String(field.value || '')}
                                          />
                                        </FormControl>
                                      ) : fieldConfig.type === 'textarea' ? (
                                        <FormControl>
                                          <Textarea 
                                            placeholder={fieldConfig.placeholder || ''} 
                                            rows={4}
                                            {...field}
                                            value={String(field.value || '')}
                                          />
                                        </FormControl>
                                      ) : fieldConfig.type === 'date' ? (
                                        <FormControl>
                                          <Input 
                                            type="date" 
                                            {...field}
                                            value={String(field.value || '')}
                                          />
                                        </FormControl>
                                      ) : fieldConfig.type === 'number' ? (
                                        <FormControl>
                                          <Input 
                                            type="number" 
                                            placeholder={fieldConfig.placeholder || ''} 
                                            {...field}
                                            value={String(field.value || '')}
                                          />
                                        </FormControl>
                                      ) : fieldConfig.type === 'select' ? (
                                        <FormControl>
                                          <Select onValueChange={field.onChange} value={String(field.value || '')}>
                                            <SelectTrigger>
                                              <SelectValue placeholder={fieldConfig.placeholder || 'Sélectionner...'} />
                                            </SelectTrigger>
                                            <SelectContent>
                                              {fieldConfig.options?.split('\n').map((option, idx) => (
                                                <SelectItem key={idx} value={option.trim()}>
                                                  {option.trim()}
                                                </SelectItem>
                                              ))}
                                            </SelectContent>
                                          </Select>
                                        </FormControl>
                                      ) : fieldConfig.type === 'radio' ? (
                                        <FormControl>
                                          <RadioGroup onValueChange={field.onChange} value={String(field.value || '')}>
                                            {fieldConfig.options?.split('\n').map((option, idx) => (
                                              <div key={idx} className="flex items-center space-x-2">
                                                <RadioGroupItem value={option.trim()} id={`${fieldConfig.fieldKey}-${idx}`} />
                                                <Label htmlFor={`${fieldConfig.fieldKey}-${idx}`}>{option.trim()}</Label>
                                              </div>
                                            ))}
                                          </RadioGroup>
                                        </FormControl>
                                      ) : fieldConfig.type === 'list' ? (
                                        <ListFieldInput
                                          value={field.value}
                                          onChange={field.onChange}
                                        />
                                      ) : fieldConfig.type === 'product-list' ? (
                                        <ProductListInput
                                          value={field.value}
                                          onChange={field.onChange}
                                          products={products}
                                        />
                                      ) : (
                                        <FormControl>
                                          <Input 
                                            placeholder={fieldConfig.placeholder || ''} 
                                            {...field}
                                            value={String(field.value || '')}
                                          />
                                        </FormControl>
                                      )}
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />
                              ))
                            ) : (
                              // Champs par défaut si aucun champ configuré
                              <div className="text-gray-500">
                                Aucun champ configuré pour cet onglet. Utilisez l'administration pour ajouter des champs.
                              </div>
                            )}
                          </TabsContent>
                        );
                      })}
                  </Tabs>
                </div>
              )}

              {/* Section Proposition (Quote) */}
              {form.watch("stage") === "quote" && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-4">Proposition commerciale</h3>
                  <div className="space-y-4">
                    <FormField
                      control={form.control}
                      name="selectedProducts"
                      render={({ field }) => {
                        const parseSelectedIds = (value: string | null | undefined): number[] => {
                          if (!value || value.trim() === '') return [];
                          try {
                            const parsed = JSON.parse(value);
                            return Array.isArray(parsed) ? parsed : [];
                          } catch {
                            return [];
                          }
                        };
                        
                        const selectedIds = parseSelectedIds(field.value);
                        const handleProductToggle = (productId: number) => {
                          const currentIds = parseSelectedIds(field.value);
                          const newIds = currentIds.includes(productId)
                            ? currentIds.filter((id: number) => id !== productId)
                            : [...currentIds, productId];
                          field.onChange(JSON.stringify(newIds));
                        };

                        // Extraire les catégories uniques
                        const categories = Array.from(new Set(products.map(p => p.category).filter(Boolean))) as string[];
                        
                        // Créer la liste d'onglets
                        const tabs = categories.length === 0 ? ["Tous"] : categories.length === 1 ? categories : ["Tous", ...categories];
                        const showTabs = categories.length === 0 || categories.length > 1;

                        return (
                          <FormItem>
                            <FormLabel>Produits/Services proposés</FormLabel>
                            {products.length === 0 ? (
                              <p className="text-sm text-gray-500">Aucun produit disponible</p>
                            ) : !showTabs ? (
                              // Si une seule catégorie, pas besoin d'onglets
                              <div className="border rounded-lg p-4 space-y-3">
                                {products.map((product) => (
                                  <div key={product.id} className="flex items-start space-x-3">
                                    <Checkbox
                                      id={`product-${product.id}`}
                                      checked={selectedIds.includes(product.id)}
                                      onCheckedChange={() => handleProductToggle(product.id)}
                                      data-testid={`checkbox-product-${product.id}`}
                                    />
                                    <div className="flex-1">
                                      <Label htmlFor={`product-${product.id}`} className="font-medium cursor-pointer">
                                        {product.name}
                                      </Label>
                                      {product.description && (
                                        <p className="text-sm text-gray-600 mt-1">{product.description}</p>
                                      )}
                                      {product.category && (
                                        <Badge variant="outline" className="mt-1">{product.category}</Badge>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              // Avec plusieurs catégories, utiliser des onglets
                              <Tabs defaultValue={tabs[0]} className="w-full">
                                <TabsList className="grid w-full" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
                                  {tabs.map((category) => (
                                    <TabsTrigger key={category} value={category}>
                                      {category}
                                    </TabsTrigger>
                                  ))}
                                </TabsList>
                                {tabs.map((category) => {
                                  const categoryProducts = category === "Tous" 
                                    ? products 
                                    : products.filter(p => p.category === category);
                                  
                                  return (
                                    <TabsContent key={category} value={category} className="border rounded-lg p-4 space-y-3 mt-4">
                                      {categoryProducts.map((product) => (
                                        <div key={product.id} className="flex items-start space-x-3">
                                          <Checkbox
                                            id={`product-${product.id}`}
                                            checked={selectedIds.includes(product.id)}
                                            onCheckedChange={() => handleProductToggle(product.id)}
                                            data-testid={`checkbox-product-${product.id}`}
                                          />
                                          <div className="flex-1">
                                            <Label htmlFor={`product-${product.id}`} className="font-medium cursor-pointer">
                                              {product.name}
                                            </Label>
                                            {product.description && (
                                              <p className="text-sm text-gray-600 mt-1">{product.description}</p>
                                            )}
                                            {product.category && (
                                              <Badge variant="outline" className="mt-1">{product.category}</Badge>
                                            )}
                                          </div>
                                        </div>
                                      ))}
                                    </TabsContent>
                                  );
                                })}
                              </Tabs>
                            )}
                            <FormMessage />
                          </FormItem>
                        );
                      }}
                    />
                  </div>
                </div>
              )}

              <DialogFooter>
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => {
                    setIsCreateModalOpen(false);
                    setIsEditModalOpen(false);
                    setEditingLifecycle(null);
                    form.reset();
                  }}
                >
                  Annuler
                </Button>
                {editingLifecycle && canProgressToNext(editingLifecycle.stage) && (
                  <Button
                    type="button"
                    variant="default"
                    className="bg-green-600 hover:bg-green-700"
                    disabled={updateMutation.isPending}
                    onClick={() => {
                      advanceOnSaveRef.current = true;
                      form.handleSubmit(onSubmit)();
                    }}
                    data-testid="button-submit-and-advance"
                  >
                    <ArrowRight className="mr-2 h-4 w-4" />
                    Terminer + Enregistrer
                  </Button>
                )}
                <Button 
                  type="submit"
                  disabled={updateMutation.isPending || createMutation.isPending}
                  data-testid="button-submit"
                >
                  {editingLifecycle ? "Enregistrer" : "Créer"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Modal de visualisation */}
      <Dialog open={isDetailModalOpen} onOpenChange={(open) => { 
        setIsDetailModalOpen(open); 
        if (!open) setViewingLifecycle(null); 
      }}>
        <DialogContent className="max-w-[100vw] w-[100vw] h-[100vh] max-h-[100vh] overflow-y-auto m-0 p-8">
          <DialogHeader>
            <DialogTitle>Détails du dossier</DialogTitle>
          </DialogHeader>
          {viewingLifecycle && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold">{viewingLifecycle.title}</h3>
                <Badge className={(statusConfig[viewingLifecycle.status as keyof typeof statusConfig] ?? statusConfig.in_progress).color}>
                  {(statusConfig[viewingLifecycle.status as keyof typeof statusConfig] ?? statusConfig.in_progress).label}
                </Badge>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Client</Label>
                  <p className="text-sm mt-1">
                    {viewingLifecycle.client?.company || viewingLifecycle.client?.name || "Non assigné"}
                  </p>
                </div>
                <div>
                  <Label>Étape</Label>
                  <p className="text-sm mt-1">
                    {stageConfig[viewingLifecycle.stage as keyof typeof stageConfig].label}
                  </p>
                </div>
                <div>
                  <Label>Date de création</Label>
                  <p className="text-sm mt-1">
                    {new Date(viewingLifecycle.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>

              {/* Menu déroulant pour naviguer entre les sections */}
              <div className="space-y-2">
                <Label>Section à consulter</Label>
                <Select value={selectedViewSection} onValueChange={setSelectedViewSection}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="discovery">Découverte Client</SelectItem>
                    <SelectItem value="quote">Proposition</SelectItem>
                    <SelectItem value="onboarding">Onboarding</SelectItem>
                    <SelectItem value="specification">Cahier des charges</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Affichage conditionnel selon la section sélectionnée */}
              
              {/* Section Découverte */}
              {selectedViewSection === "discovery" && discoveryTabs.length > 0 && (
                <div className="space-y-4">
                  <h4 className="font-semibold text-lg">Informations Découverte</h4>
                  <Tabs defaultValue={discoveryTabs[0]?.key || "context"} className="w-full">
                    <TabsList className={`grid w-full grid-cols-${Math.min(discoveryTabs.filter(t => t.isActive).length, 5)}`}>
                      {discoveryTabs
                        .filter(tab => tab.isActive)
                        .sort((a, b) => a.displayOrder - b.displayOrder)
                        .map(tab => (
                          <TabsTrigger key={tab.key} value={tab.key}>
                            {tab.label}
                          </TabsTrigger>
                        ))}
                    </TabsList>
                    
                    {/* Contenu dynamique des onglets discovery en mode visualisation */}
                    {discoveryTabs
                      .filter(tab => tab.isActive)
                      .sort((a, b) => a.displayOrder - b.displayOrder)
                      .map(tab => {
                        const tabFields = discoveryFieldConfigs
                          .filter(field => field.tabSection === tab.key && field.isActive)
                          .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
                        
                        return (
                          <TabsContent key={tab.key} value={tab.key} className="space-y-4 mt-4">
                            {tabFields.length > 0 ? (
                              tabFields.map(fieldConfig => {
                                const fieldValue = (viewingLifecycle as any)[fieldConfig.fieldKey];
                                
                                return (
                                  <div key={fieldConfig.id}>
                                    <Label>{fieldConfig.label}</Label>
                                    {fieldConfig.type === 'checkbox' ? (
                                      <p className="text-sm mt-1">{fieldValue ? "✓ Oui" : "✗ Non"}</p>
                                    ) : fieldConfig.type === 'list' ? (
                                      (() => {
                                        try {
                                          const arr = JSON.parse(String(fieldValue || "[]"));
                                          return Array.isArray(arr) && arr.length > 0 ? (
                                            <ul className="mt-1 space-y-1">
                                              {arr.map((item: string, i: number) => (
                                                <li key={i} className="text-sm flex items-center gap-2">
                                                  <span className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />
                                                  {item}
                                                </li>
                                              ))}
                                            </ul>
                                          ) : <p className="text-sm mt-1 text-muted-foreground">(Non renseigné)</p>;
                                        } catch { return <p className="text-sm mt-1">{fieldValue || "(Non renseigné)"}</p>; }
                                      })()
                                    ) : fieldConfig.type === 'product-list' ? (
                                      (() => {
                                        try {
                                          const arr = JSON.parse(String(fieldValue || "[]"));
                                          return Array.isArray(arr) && arr.length > 0 ? (
                                            <ul className="mt-1 space-y-1.5">
                                              {arr.map((item: { productName: string; note: string }, i: number) => (
                                                <li key={i} className="text-sm bg-muted/40 rounded px-2 py-1">
                                                  <span className="font-medium">{item.productName}</span>
                                                  {item.note && <span className="text-muted-foreground ml-2">— {item.note}</span>}
                                                </li>
                                              ))}
                                            </ul>
                                          ) : <p className="text-sm mt-1 text-muted-foreground">(Non renseigné)</p>;
                                        } catch { return <p className="text-sm mt-1">{fieldValue || "(Non renseigné)"}</p>; }
                                      })()
                                    ) : fieldConfig.type === 'textarea' ? (
                                      <p className="text-sm mt-1 whitespace-pre-wrap">{fieldValue || "(Non renseigné)"}</p>
                                    ) : (
                                      <p className="text-sm mt-1">{fieldValue || "(Non renseigné)"}</p>
                                    )}
                                  </div>
                                );
                              })
                            ) : (
                              <div className="text-gray-500">
                                Aucun champ configuré pour cet onglet.
                              </div>
                            )}
                          </TabsContent>
                        );
                      })}
                  </Tabs>
                </div>
              )}

              {/* Section Proposition */}
              {selectedViewSection === "quote" && (
                <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h4 className="font-semibold text-lg">Informations Proposition</h4>
                  <Button
                    onClick={() => {
                      const client = clients.find(c => c.id === viewingLifecycle.clientId);
                      
                      // Parse sécurisé des IDs de produits
                      const parseProductIds = (value: string | null | undefined): number[] => {
                        if (!value || value.trim() === '') return [];
                        try {
                          const parsed = JSON.parse(value);
                          return Array.isArray(parsed) ? parsed : [];
                        } catch {
                          return [];
                        }
                      };
                      
                      const productIds = parseProductIds(viewingLifecycle.selectedProducts);
                      const selectedProducts = products.filter(p => productIds.includes(p.id));
                      generateQuotePDF(viewingLifecycle, client, selectedProducts);
                    }}
                    variant="outline"
                    data-testid="button-generate-quote-pdf"
                  >
                    <FileText className="h-4 w-4 mr-2" />
                    Générer le devis PDF
                  </Button>
                </div>
                <div className="space-y-3">
                  {viewingLifecycle.proposedSolution && (
                    <div>
                      <Label>Solution proposée</Label>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{viewingLifecycle.proposedSolution}</p>
                    </div>
                  )}
                  {viewingLifecycle.deliverables && (
                    <div>
                      <Label>Livrables</Label>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{viewingLifecycle.deliverables}</p>
                    </div>
                  )}
                  {viewingLifecycle.pricing && (
                    <div>
                      <Label>Tarification</Label>
                      <p className="text-sm mt-1">{viewingLifecycle.pricing}</p>
                    </div>
                  )}
                  {viewingLifecycle.termsConditions && (
                    <div>
                      <Label>Conditions</Label>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{viewingLifecycle.termsConditions}</p>
                    </div>
                  )}
                  {viewingLifecycle.validUntil && (
                    <div>
                      <Label>Validité</Label>
                      <p className="text-sm mt-1">{new Date(viewingLifecycle.validUntil).toLocaleDateString()}</p>
                    </div>
                  )}
                  {viewingLifecycle.quoteNumber && (
                    <div>
                      <Label>Numéro de proposition</Label>
                      <p className="text-sm mt-1">{viewingLifecycle.quoteNumber}</p>
                    </div>
                  )}
                  {viewingLifecycle.selectedProducts && (() => {
                    const parseAdjustedPrices = (value: string | null | undefined): {[key: number]: number} => {
                      if (!value || value.trim() === '') return {};
                      try {
                        return JSON.parse(value);
                      } catch {
                        return {};
                      }
                    };
                    
                    const adjustedPrices = parseAdjustedPrices(viewingLifecycle.adjustedPrices);
                    
                    const savePrices = async () => {
                      const newAdjustedPrices: {[key: number]: number} = {};
                      Object.entries(tempPrices).forEach(([id, price]) => {
                        const numPrice = parseFloat(price);
                        if (!isNaN(numPrice)) {
                          newAdjustedPrices[parseInt(id)] = numPrice;
                        }
                      });
                      
                      try {
                        await apiRequest("PATCH", `/api/client-lifecycle/${viewingLifecycle.id}`, {
                          adjustedPrices: JSON.stringify(newAdjustedPrices)
                        });
                        
                        queryClient.invalidateQueries({ queryKey: ["/api/client-lifecycle"] });
                        setEditingPrices(false);
                        toast({
                          title: "Succès",
                          description: "Prix modifiés avec succès",
                        });
                      } catch (error) {
                        toast({
                          title: "Erreur",
                          description: "Erreur lors de la modification des prix",
                          variant: "destructive",
                        });
                      }
                    };
                    
                    return (
                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <Label>Produits/Services proposés</Label>
                          {!editingPrices ? (
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => setEditingPrices(true)}
                              data-testid="button-edit-prices"
                            >
                              <Edit className="h-4 w-4 mr-2" />
                              Modifier les prix
                            </Button>
                          ) : (
                            <div className="flex gap-2">
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => {
                                  setEditingPrices(false);
                                  setTempPrices({});
                                }}
                              >
                                Annuler
                              </Button>
                              <Button 
                                size="sm"
                                onClick={savePrices}
                                data-testid="button-save-prices"
                              >
                                Enregistrer
                              </Button>
                            </div>
                          )}
                        </div>
                        <div className="mt-2 space-y-3">
                          {(() => {
                            try {
                              const value = viewingLifecycle.selectedProducts;
                              if (!value || value.trim() === '') {
                                return <p className="text-sm text-gray-500">(Aucun produit sélectionné)</p>;
                              }
                              const productIds = JSON.parse(value);
                              if (!Array.isArray(productIds)) {
                                return <p className="text-sm text-gray-500">(Données invalides)</p>;
                              }
                              const selectedProducts = products.filter(p => productIds.includes(p.id));
                              
                              if (selectedProducts.length === 0) {
                                return <p className="text-sm text-gray-500">(Aucun produit sélectionné)</p>;
                              }
                              
                              const getPrice = (product: any): number => {
                                if (editingPrices && tempPrices[product.id]) {
                                  return parseFloat(tempPrices[product.id] || '0');
                                }
                                if (adjustedPrices[product.id] !== undefined) {
                                  return adjustedPrices[product.id];
                                }
                                return parseFloat(product.price || '0');
                              };
                              
                              const totalPrice = selectedProducts.reduce((sum, p) => sum + getPrice(p), 0);
                              
                              return (
                                <>
                                  <div className="border rounded-lg divide-y">
                                    {selectedProducts.map(product => {
                                      const price = getPrice(product);
                                      const originalPrice = parseFloat(product.price || '0');
                                      const hasDiscount = adjustedPrices[product.id] !== undefined && adjustedPrices[product.id] < originalPrice;
                                      
                                      return (
                                        <div key={product.id} className="p-3">
                                          <div className="flex justify-between items-start mb-2">
                                            <div className="flex items-center gap-2 flex-1">
                                              <span className="font-medium">{product.name}</span>
                                              {product.category && (
                                                <Badge variant="outline" className="text-xs">{product.category}</Badge>
                                              )}
                                            </div>
                                            <div className="text-right ml-4">
                                              {editingPrices ? (
                                                <div className="flex items-center gap-2">
                                                  <Input
                                                    type="number"
                                                    step="0.01"
                                                    value={tempPrices[product.id] ?? (adjustedPrices[product.id] ?? product.price ?? '0')}
                                                    onChange={(e) => setTempPrices({...tempPrices, [product.id]: e.target.value})}
                                                    className="w-24 text-right"
                                                    data-testid={`input-price-${product.id}`}
                                                  />
                                                  <span className="text-sm">€</span>
                                                  {product.isRecurring && (
                                                    <span className="text-xs text-gray-500">/mois</span>
                                                  )}
                                                </div>
                                              ) : (
                                                <div>
                                                  {hasDiscount && (
                                                    <span className="text-xs text-gray-400 line-through block">{originalPrice.toFixed(2)} €</span>
                                                  )}
                                                  <span className={`font-semibold ${hasDiscount ? 'text-green-600' : 'text-primary'}`}>
                                                    {price.toFixed(2)} €
                                                  </span>
                                                  {product.isRecurring && (
                                                    <span className="text-xs text-gray-500 block">/mois</span>
                                                  )}
                                                </div>
                                              )}
                                            </div>
                                          </div>
                                          {product.description && (
                                            <p className="text-sm text-gray-600">{product.description}</p>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                  <div className="flex justify-between items-center pt-3 border-t-2 border-primary">
                                    <span className="font-semibold text-lg">Total</span>
                                    <span className="font-bold text-xl text-primary">{totalPrice.toFixed(2)} €</span>
                                  </div>
                                </>
                              );
                            } catch {
                              return <p className="text-sm text-gray-500">(Données invalides)</p>;
                            }
                          })()}
                        </div>
                      </div>
                    );
                  })()}
                  {!viewingLifecycle.proposedSolution && !viewingLifecycle.deliverables && !viewingLifecycle.pricing && !viewingLifecycle.selectedProducts && (
                    <div className="text-gray-500">
                      Aucune information de proposition renseignée.
                    </div>
                  )}
                </div>
              </div>
              )}

              {/* Section Onboarding */}
              {selectedViewSection === "onboarding" && onboardingTabs.length > 0 && (
                <div className="space-y-4">
                  <h4 className="font-semibold text-lg">Informations Onboarding</h4>
                  <Tabs defaultValue={onboardingTabs[0]?.key || "launch"} className="w-full">
                    <TabsList className={`grid w-full grid-cols-${Math.min(onboardingTabs.filter(t => t.isActive).length, 5)}`}>
                      {onboardingTabs
                        .filter(tab => tab.isActive)
                        .sort((a, b) => a.displayOrder - b.displayOrder)
                        .map(tab => (
                          <TabsTrigger key={tab.key} value={tab.key}>
                            {tab.label}
                          </TabsTrigger>
                        ))}
                    </TabsList>
                    
                    {/* Contenu dynamique des onglets onboarding en mode visualisation */}
                    {onboardingTabs
                      .filter(tab => tab.isActive)
                      .sort((a, b) => a.displayOrder - b.displayOrder)
                      .map(tab => {
                        const tabFields = onboardingFieldConfigs
                          .filter(field => field.tabSection === tab.key && field.isActive)
                          .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
                        

                        return (
                          <TabsContent key={tab.key} value={tab.key} className="space-y-4 mt-4">
                            {tabFields.length > 0 ? (
                              tabFields.map(fieldConfig => {
                                const fieldValue = (viewingLifecycle as any)[fieldConfig.fieldKey];
                                
                                return (
                                  <div key={fieldConfig.id}>
                                    <Label>{fieldConfig.label}</Label>
                                    {fieldConfig.type === 'checkbox' ? (
                                      <p className="text-sm mt-1">{fieldValue ? "✓ Oui" : "✗ Non"}</p>
                                    ) : fieldConfig.type === 'list' ? (
                                      (() => {
                                        try {
                                          const arr = JSON.parse(String(fieldValue || "[]"));
                                          return Array.isArray(arr) && arr.length > 0 ? (
                                            <ul className="mt-1 space-y-1">
                                              {arr.map((item: string, i: number) => (
                                                <li key={i} className="text-sm flex items-center gap-2">
                                                  <span className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />
                                                  {item}
                                                </li>
                                              ))}
                                            </ul>
                                          ) : <p className="text-sm mt-1 text-muted-foreground">(Non renseigné)</p>;
                                        } catch { return <p className="text-sm mt-1">{fieldValue || "(Non renseigné)"}</p>; }
                                      })()
                                    ) : fieldConfig.type === 'product-list' ? (
                                      (() => {
                                        try {
                                          const arr = JSON.parse(String(fieldValue || "[]"));
                                          return Array.isArray(arr) && arr.length > 0 ? (
                                            <ul className="mt-1 space-y-1.5">
                                              {arr.map((item: { productName: string; note: string }, i: number) => (
                                                <li key={i} className="text-sm bg-muted/40 rounded px-2 py-1">
                                                  <span className="font-medium">{item.productName}</span>
                                                  {item.note && <span className="text-muted-foreground ml-2">— {item.note}</span>}
                                                </li>
                                              ))}
                                            </ul>
                                          ) : <p className="text-sm mt-1 text-muted-foreground">(Non renseigné)</p>;
                                        } catch { return <p className="text-sm mt-1">{fieldValue || "(Non renseigné)"}</p>; }
                                      })()
                                    ) : fieldConfig.type === 'textarea' ? (
                                      <p className="text-sm mt-1 whitespace-pre-wrap">{fieldValue || "(Non renseigné)"}</p>
                                    ) : (
                                      <p className="text-sm mt-1">{fieldValue || "(Non renseigné)"}</p>
                                    )}
                                  </div>
                                );
                              })
                            ) : (
                              <div className="text-gray-500">
                                Aucun champ configuré pour cet onglet.
                              </div>
                            )}
                          </TabsContent>
                        );
                      })}
                  </Tabs>
                </div>
              )}
              
              {/* Section Cahier des charges */}
              {selectedViewSection === "specification" && (
                <div className="space-y-4">
                <h4 className="font-semibold text-lg">Cahier des charges</h4>
                <div className="space-y-3">
                  {viewingLifecycle.functionalRequirements && (
                    <div>
                      <Label>Exigences fonctionnelles</Label>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{viewingLifecycle.functionalRequirements}</p>
                    </div>
                  )}
                  {viewingLifecycle.technicalRequirements && (
                    <div>
                      <Label>Exigences techniques</Label>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{viewingLifecycle.technicalRequirements}</p>
                    </div>
                  )}
                  {viewingLifecycle.uiUxRequirements && (
                    <div>
                      <Label>Exigences UI/UX</Label>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{viewingLifecycle.uiUxRequirements}</p>
                    </div>
                  )}
                  {viewingLifecycle.integrationRequirements && (
                    <div>
                      <Label>Exigences d'intégration</Label>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{viewingLifecycle.integrationRequirements}</p>
                    </div>
                  )}
                  {viewingLifecycle.performanceRequirements && (
                    <div>
                      <Label>Exigences de performance</Label>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{viewingLifecycle.performanceRequirements}</p>
                    </div>
                  )}
                  {viewingLifecycle.securityRequirements && (
                    <div>
                      <Label>Exigences de sécurité</Label>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{viewingLifecycle.securityRequirements}</p>
                    </div>
                  )}
                  {viewingLifecycle.acceptanceCriteria && (
                    <div>
                      <Label>Critères d'acceptation</Label>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{viewingLifecycle.acceptanceCriteria}</p>
                    </div>
                  )}
                  {viewingLifecycle.userStories && (
                    <div>
                      <Label>User Stories</Label>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{viewingLifecycle.userStories}</p>
                    </div>
                  )}
                  {viewingLifecycle.accessibilityRequirements && (
                    <div>
                      <Label>Exigences d'accessibilité</Label>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{viewingLifecycle.accessibilityRequirements}</p>
                    </div>
                  )}
                  {!viewingLifecycle.functionalRequirements && !viewingLifecycle.technicalRequirements && 
                   !viewingLifecycle.uiUxRequirements && !viewingLifecycle.integrationRequirements && 
                   !viewingLifecycle.performanceRequirements && !viewingLifecycle.securityRequirements && 
                   !viewingLifecycle.acceptanceCriteria && !viewingLifecycle.userStories && 
                   !viewingLifecycle.accessibilityRequirements && (
                    <div className="text-gray-500">
                      Aucune information de cahier des charges renseignée.
                    </div>
                  )}
                </div>
              </div>
              )}
              
              <DialogFooter>
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setIsDetailModalOpen(false);
                    setViewingLifecycle(null);
                  }}
                >
                  Fermer
                </Button>
                <Button 
                  onClick={() => {
                    setIsDetailModalOpen(false);
                    handleEdit(viewingLifecycle);
                  }}
                  data-testid="button-edit-from-view"
                >
                  <Edit className="mr-2 h-4 w-4" /> Enregistrer
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal de préremplissage IA */}
      <Dialog open={isAiPrefillModalOpen} onOpenChange={setIsAiPrefillModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Préremplir via IA
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="ai-stage">Étape à remplir</Label>
              <Select 
                value={aiPrefillStage} 
                onValueChange={(value: "discovery" | "onboarding") => setAiPrefillStage(value)}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="discovery">Découverte Client</SelectItem>
                  <SelectItem value="onboarding">Onboarding</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground mt-1">
                {aiPrefillStage === "discovery" 
                  ? "Analyse le contexte, cible, offre, branding, digital, marketing..." 
                  : "Analyse le planning, équipe, risques, jalons..."}
              </p>
            </div>

            <div>
              <Label htmlFor="ai-summary">Résumé client</Label>
              <Textarea
                id="ai-summary"
                value={aiPrefillSummary}
                onChange={(e) => setAiPrefillSummary(e.target.value)}
                placeholder="Collez ici vos notes de réunion, emails, briefs client ou tout texte décrivant le projet...

Exemple:
L'entreprise XYZ est une PME de 50 salariés dans le secteur du BTP, basée à Lyon. Leur budget est de 15-20k€ pour refonte complète du site. Cible principale: artisans et particuliers. Ils ont un logo mais pas de charte graphique. Site actuel obsolète sous WordPress..."
                className="mt-1 min-h-[200px]"
              />
              <p className="text-sm text-muted-foreground mt-1">
                Minimum 10 caractères. L'IA analysera le texte et extraira les informations pertinentes.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsAiPrefillModalOpen(false);
                setAiPrefillSummary("");
              }}
            >
              Annuler
            </Button>
            <Button
              type="button"
              onClick={handleAiPrefill}
              disabled={aiPrefillMutation.isPending || aiPrefillSummary.trim().length < 10}
            >
              {aiPrefillMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Analyse en cours...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Analyser et préremplir
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}