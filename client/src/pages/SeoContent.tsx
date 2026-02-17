import { useState, useEffect, useRef, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  Lightbulb, 
  Plus, 
  Trash2, 
  Send, 
  FileText, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Loader2,
  ExternalLink,
  Settings,
  Sparkles,
  Check,
  Edit,
  Save,
  X,
  Pause,
  Play,
  RefreshCw,
  Filter,
  Target,
  ListChecks,
  TrendingUp,
  Calendar,
  User,
  ChevronUp,
  ChevronDown,
  Globe,
  FolderOpen
} from "lucide-react";
import type { Client, Keyword, ArticleIdea, SeoArticle, WordpressCredential, InsertSeoCalendar, SparkTrafficCampaign, SeoAction } from "@shared/schema";

type TeamMember = {
  id: string;
  username: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  role: string;
};

type SeoClient = {
  id: number;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
};

type SeoActionWithClient = SeoAction & { 
  clientName: string;
  assigneeName?: string | null;
};

const STATUS_OPTIONS = [
  { value: "Audit à faire", label: "Audit à faire", color: "bg-gray-500" },
  { value: "En attente validation Florian", label: "En attente validation Florian", color: "bg-orange-500" },
  { value: "En attente validation client", label: "En attente validation client", color: "bg-purple-500" },
  { value: "En cours", label: "En cours", color: "bg-blue-500" },
  { value: "Terminé", label: "Terminé", color: "bg-green-500" },
];

const ACTION_TYPE_OPTIONS = [
  { value: "trafic_cible", label: "Trafic ciblé" },
  { value: "back_link", label: "Back link" },
  { value: "optimisation_contenu", label: "Optimisation du contenu" },
  { value: "creation_page", label: "Création de page" },
  { value: "page_speed", label: "Page speed" },
  { value: "article", label: "Article" },
  { value: "optimisation_gmb", label: "Optimisation fiche GMB" },
];

const MONTH_OPTIONS = [
  { value: 1, label: "Janvier" },
  { value: 2, label: "Février" },
  { value: 3, label: "Mars" },
  { value: 4, label: "Avril" },
  { value: 5, label: "Mai" },
  { value: 6, label: "Juin" },
  { value: 7, label: "Juillet" },
  { value: 8, label: "Août" },
  { value: 9, label: "Septembre" },
  { value: 10, label: "Octobre" },
  { value: 11, label: "Novembre" },
  { value: 12, label: "Décembre" },
];

function SeoActionsTab() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  const [filterClient, setFilterClient] = useState<string>("all");
  const [filterMonth, setFilterMonth] = useState<string>("all");
  const [filterYear, setFilterYear] = useState<string>("all");
  const [filterActionType, setFilterActionType] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<SeoActionWithClient | null>(null);
  const [startActionEntry, setStartActionEntry] = useState<SeoActionWithClient | null>(null);
  const [isStartModalOpen, setIsStartModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    clientId: "",
    month: currentMonth.toString(),
    year: currentYear.toString(),
    actionType: "",
    keywords: "",
    assigneeId: "",
    status: "En attente",
    startDate: "",
    deadline: "",
    description: "",
  });

  const { data: clients = [], isLoading: isLoadingClients } = useQuery<SeoClient[]>({
    queryKey: ["/api/seo-actions/clients"],
  });

  const { data: actionsData = [], isLoading: isLoadingActions } = useQuery<SeoActionWithClient[]>({
    queryKey: ["/api/seo-actions/actions"],
  });

  const { data: teamMembers = [] } = useQuery<TeamMember[]>({
    queryKey: ["/api/seo-actions/team-members"],
  });

  // Fetch data for the start action modal
  const { data: keywords = [] } = useQuery<Keyword[]>({
    queryKey: [`/api/seo/keywords/client/${startActionEntry?.clientId}`],
    enabled: !!startActionEntry?.clientId,
  });

  const { data: ideas = [] } = useQuery<any[]>({
    queryKey: [`/api/seo/ideas/client/${startActionEntry?.clientId}`],
    enabled: !!startActionEntry?.clientId,
  });

  const { data: articles = [] } = useQuery<any[]>({
    queryKey: [`/api/seo/articles/client/${startActionEntry?.clientId}`],
    enabled: !!startActionEntry?.clientId,
  });

  const { data: wpCredentials } = useQuery<WordpressCredential>({
    queryKey: [`/api/seo/wordpress-credentials/${startActionEntry?.clientId}`],
    enabled: !!startActionEntry?.clientId,
  });

  const { data: clientContext } = useQuery<{ seoContext: string }>({
    queryKey: [`/api/seo/client-context/${startActionEntry?.clientId}`],
    enabled: !!startActionEntry?.clientId,
  });

  const saveMutation = useMutation({
    mutationFn: async (data: any) => {
      if (editingEntry) {
        return await apiRequest("PATCH", `/api/seo-actions/actions/${editingEntry.id}`, data);
      }
      return await apiRequest("POST", "/api/seo-actions/actions", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/seo-actions/actions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      setIsAddModalOpen(false);
      setEditingEntry(null);
      resetForm();
      toast({
        title: "Succès",
        description: formData.assigneeId && !editingEntry?.generatedTaskId 
          ? "Action SEO enregistrée et tâche créée avec succès" 
          : "Action SEO enregistrée avec succès",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Échec de l'enregistrement",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest("DELETE", `/api/seo-actions/actions/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/seo-actions/actions"] });
      toast({
        title: "Succès",
        description: "Action supprimée",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Échec de la suppression",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      clientId: "",
      month: currentMonth.toString(),
      year: currentYear.toString(),
      actionType: "",
      keywords: "",
      assigneeId: "",
      status: "En attente",
      startDate: "",
      deadline: "",
      description: "",
    });
  };

  const handleEdit = (entry: SeoActionWithClient) => {
    setEditingEntry(entry);
    setFormData({
      clientId: entry.clientId.toString(),
      month: entry.month.toString(),
      year: entry.year.toString(),
      actionType: entry.actionType || "",
      keywords: entry.keywords || "",
      assigneeId: entry.assigneeId || "",
      status: entry.status || "En attente",
      startDate: entry.startDate ? new Date(entry.startDate).toISOString().split('T')[0] : "",
      deadline: entry.deadline ? new Date(entry.deadline).toISOString().split('T')[0] : "",
      description: entry.description || "",
    });
    setIsAddModalOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.clientId) {
      toast({
        title: "Erreur",
        description: "Veuillez sélectionner un client",
        variant: "destructive",
      });
      return;
    }
    if (!formData.actionType) {
      toast({
        title: "Erreur",
        description: "Veuillez sélectionner un type d'action",
        variant: "destructive",
      });
      return;
    }

    saveMutation.mutate({
      clientId: parseInt(formData.clientId),
      month: parseInt(formData.month),
      year: parseInt(formData.year),
      actionType: formData.actionType,
      keywords: formData.keywords || null,
      assigneeId: formData.assigneeId || null,
      status: formData.status,
      startDate: formData.startDate || null,
      deadline: formData.deadline || null,
      description: formData.description || null,
    });
  };

  const handleDelete = (id: number) => {
    if (confirm("Êtes-vous sûr de vouloir supprimer cette action ?")) {
      deleteMutation.mutate(id);
    }
  };

  const filteredData = useMemo(() => {
    return actionsData.filter(entry => {
      const matchClient = filterClient === "all" || entry.clientId.toString() === filterClient;
      const matchMonth = filterMonth === "all" || entry.month.toString() === filterMonth;
      const matchYear = filterYear === "all" || entry.year.toString() === filterYear;
      const matchActionType = filterActionType === "all" || entry.actionType === filterActionType;
      const matchStatus = filterStatus === "all" || entry.status === filterStatus;
      return matchClient && matchMonth && matchYear && matchActionType && matchStatus;
    });
  }, [actionsData, filterClient, filterMonth, filterYear, filterActionType, filterStatus]);

  const stats = useMemo(() => {
    const total = filteredData.length;
    const pending = filteredData.filter(e => e.status === "En attente").length;
    const awaitingValidation = filteredData.filter(e => e.status === "En attente validation Florian").length;
    const validated = filteredData.filter(e => e.status === "Idée validée").length;
    const inProgress = filteredData.filter(e => e.status === "En cours").length;
    const done = filteredData.filter(e => e.status === "Terminé").length;
    return { total, pending, awaitingValidation, validated, inProgress, done };
  }, [filteredData]);

  const formatDate = (date: Date | string | null | undefined) => {
    if (!date) return "-";
    return new Date(date).toLocaleDateString("fr-FR");
  };

  const getStatusBadge = (status: string | null | undefined) => {
    const statusOption = STATUS_OPTIONS.find(s => s.value === status) || STATUS_OPTIONS[0];
    return (
      <Badge className={`${statusOption.color} text-white`}>
        {statusOption.label}
      </Badge>
    );
  };

  const getActionTypeLabel = (type: string | null | undefined) => {
    const actionType = ACTION_TYPE_OPTIONS.find(a => a.value === type);
    return actionType?.label || type || "-";
  };

  const getMonthLabel = (month: number) => {
    const monthOption = MONTH_OPTIONS.find(m => m.value === month);
    return monthOption?.label || month.toString();
  };

  const clearFilters = () => {
    setFilterClient("all");
    setFilterMonth("all");
    setFilterYear("all");
    setFilterActionType("all");
    setFilterStatus("all");
  };

  const isLoading = isLoadingClients || isLoadingActions;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">Actions SEO</h2>
          <p className="text-muted-foreground">
            Suivi des actions SEO par client et par mois
          </p>
        </div>

        <Dialog open={isAddModalOpen} onOpenChange={(open) => {
          setIsAddModalOpen(open);
          if (!open) {
            setEditingEntry(null);
            resetForm();
          }
        }}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-seo-action">
              <Plus className="h-4 w-4 mr-2" />
              Ajouter une action
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingEntry ? "Modifier l'action" : "Démarrer une action SEO"}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Label>Client *</Label>
                  <Select
                    value={formData.clientId}
                    onValueChange={(value) => setFormData({ ...formData, clientId: value })}
                  >
                    <SelectTrigger data-testid="select-seo-client">
                      <SelectValue placeholder="Sélectionner un client (Gold/Platinum)" />
                    </SelectTrigger>
                    <SelectContent>
                      {clients.map((client) => (
                        <SelectItem key={client.id} value={client.id.toString()}>
                          {client.company || client.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Mois *</Label>
                  <Select
                    value={formData.month}
                    onValueChange={(value) => setFormData({ ...formData, month: value })}
                  >
                    <SelectTrigger data-testid="select-seo-month">
                      <SelectValue placeholder="Sélectionner un mois" />
                    </SelectTrigger>
                    <SelectContent>
                      {MONTH_OPTIONS.map((month) => (
                        <SelectItem key={month.value} value={month.value.toString()}>
                          {month.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Année</Label>
                  <Select
                    value={formData.year}
                    onValueChange={(value) => setFormData({ ...formData, year: value })}
                  >
                    <SelectTrigger data-testid="select-seo-year">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[currentYear - 1, currentYear, currentYear + 1].map((year) => (
                        <SelectItem key={year} value={year.toString()}>
                          {year}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="col-span-2">
                  <Label>Type d'action *</Label>
                  <Select
                    value={formData.actionType}
                    onValueChange={(value) => setFormData({ ...formData, actionType: value })}
                  >
                    <SelectTrigger data-testid="select-seo-action-type">
                      <SelectValue placeholder="Sélectionner un type d'action" />
                    </SelectTrigger>
                    <SelectContent>
                      {ACTION_TYPE_OPTIONS.map((action) => (
                        <SelectItem key={action.value} value={action.value}>
                          {action.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="col-span-2">
                  <Label>Mots-clés ciblés</Label>
                  <Input
                    value={formData.keywords}
                    onChange={(e) => setFormData({ ...formData, keywords: e.target.value })}
                    placeholder="Ex: référencement local, SEO technique..."
                    data-testid="input-seo-keywords"
                  />
                </div>

                <div>
                  <Label>Date de début</Label>
                  <Input
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    data-testid="input-seo-start-date"
                  />
                </div>

                <div>
                  <Label>Date d'échéance</Label>
                  <Input
                    type="date"
                    value={formData.deadline}
                    onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                    data-testid="input-seo-deadline"
                  />
                </div>

                <div>
                  <Label>Statut</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => setFormData({ ...formData, status: value })}
                  >
                    <SelectTrigger data-testid="select-seo-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((status) => (
                        <SelectItem key={status.value} value={status.value}>
                          {status.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="flex items-center gap-2">
                    <User className="h-4 w-4" />
                    Assigner à
                  </Label>
                  <Select
                    value={formData.assigneeId || "none"}
                    onValueChange={(value) => setFormData({ ...formData, assigneeId: value === "none" ? "" : value })}
                  >
                    <SelectTrigger data-testid="select-seo-assignee">
                      <SelectValue placeholder="Sélectionner un membre" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Non assigné</SelectItem>
                      {teamMembers.map((member) => (
                        <SelectItem key={member.id} value={member.id}>
                          {member.firstName && member.lastName 
                            ? `${member.firstName} ${member.lastName}` 
                            : member.username}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {formData.assigneeId && !editingEntry?.generatedTaskId && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Une tâche sera automatiquement créée pour cette personne
                    </p>
                  )}
                </div>
              </div>

              <div>
                <Label>Description / Notes</Label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Description détaillée de l'action à réaliser..."
                  data-testid="input-seo-description"
                  rows={4}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingEntry(null);
                    resetForm();
                  }}
                >
                  Annuler
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={saveMutation.isPending}
                  data-testid="button-save-seo-action"
                >
                  {saveMutation.isPending ? "Enregistrement..." : editingEntry ? "Modifier" : "Enregistrer"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <ListChecks className="h-5 w-5 text-blue-600" />
              <div>
                <p className="text-sm text-muted-foreground">Total actions</p>
                <p className="text-2xl font-bold">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-gray-600" />
              <div>
                <p className="text-sm text-muted-foreground">En attente</p>
                <p className="text-2xl font-bold">{stats.pending}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-orange-600" />
              <div>
                <p className="text-sm text-muted-foreground">Validation Florian</p>
                <p className="text-2xl font-bold">{stats.awaitingValidation}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <Target className="h-5 w-5 text-purple-600" />
              <div>
                <p className="text-sm text-muted-foreground">Validées</p>
                <p className="text-2xl font-bold">{stats.validated}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-blue-600" />
              <div>
                <p className="text-sm text-muted-foreground">En cours</p>
                <p className="text-2xl font-bold">{stats.inProgress}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <Target className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm text-muted-foreground">Terminées</p>
                <p className="text-2xl font-bold">{stats.done}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Filter className="h-4 w-4" />
            Filtres
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 items-end">
            <div className="w-[200px]">
              <Label>Client</Label>
              <Select value={filterClient} onValueChange={setFilterClient}>
                <SelectTrigger data-testid="filter-seo-client">
                  <SelectValue placeholder="Tous les clients" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les clients</SelectItem>
                  {clients.map((client) => (
                    <SelectItem key={client.id} value={client.id.toString()}>
                      {client.company || client.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-[150px]">
              <Label>Mois</Label>
              <Select value={filterMonth} onValueChange={setFilterMonth}>
                <SelectTrigger data-testid="filter-seo-month">
                  <SelectValue placeholder="Tous les mois" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les mois</SelectItem>
                  {MONTH_OPTIONS.map((month) => (
                    <SelectItem key={month.value} value={month.value.toString()}>
                      {month.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-[120px]">
              <Label>Année</Label>
              <Select value={filterYear} onValueChange={setFilterYear}>
                <SelectTrigger>
                  <SelectValue placeholder="Toutes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes</SelectItem>
                  {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
                    <SelectItem key={y} value={y.toString()}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-[200px]">
              <Label>Type d'action</Label>
              <Select value={filterActionType} onValueChange={setFilterActionType}>
                <SelectTrigger>
                  <SelectValue placeholder="Tous les types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les types</SelectItem>
                  {ACTION_TYPE_OPTIONS.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-[150px]">
              <Label>Statut</Label>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger data-testid="filter-seo-status">
                  <SelectValue placeholder="Tous les statuts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les statuts</SelectItem>
                  {STATUS_OPTIONS.map((status) => (
                    <SelectItem key={status.value} value={status.value}>
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {(filterClient !== "all" || filterMonth !== "all" || filterYear !== "all" || filterActionType !== "all" || filterStatus !== "all") && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="h-4 w-4 mr-1" />
                Effacer filtres
              </Button>
            )}

            <div className="ml-auto">
              <Badge variant="secondary">
                {filteredData.length} action{filteredData.length !== 1 ? "s" : ""}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
          ) : clients.length === 0 ? (
            <div className="text-center py-8">
              <Target className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Aucun client SEO</h3>
              <p className="text-muted-foreground">
                Aucun client avec abonnement Gold ou Platinum n'a été trouvé.
              </p>
            </div>
          ) : filteredData.length === 0 ? (
            <div className="text-center py-8">
              <ListChecks className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Aucune action trouvée</h3>
              <p className="text-muted-foreground mb-4">
                Aucune action ne correspond aux filtres sélectionnés.
              </p>
              <Button onClick={() => setIsAddModalOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Ajouter une action
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Client</TableHead>
                    <TableHead>Période</TableHead>
                    <TableHead>Type d'action</TableHead>
                    <TableHead>Mots-clés</TableHead>
                    <TableHead>Assigné à</TableHead>
                    <TableHead>Échéance</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredData.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="font-medium">
                        {entry.clientName}
                      </TableCell>
                      <TableCell>
                        {getMonthLabel(entry.month)} {entry.year}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {getActionTypeLabel(entry.actionType)}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate">
                        {entry.keywords || "-"}
                      </TableCell>
                      <TableCell>{entry.assigneeName || "-"}</TableCell>
                      <TableCell>{formatDate(entry.deadline)}</TableCell>
                      <TableCell>{getStatusBadge(entry.status)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => {
                              setStartActionEntry(entry);
                              setIsStartModalOpen(true);
                            }}
                            data-testid={`button-start-action-${entry.id}`}
                          >
                            <Play className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(entry)}
                            data-testid={`button-edit-seo-${entry.id}`}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(entry.id)}
                            data-testid={`button-delete-seo-${entry.id}`}
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isStartModalOpen} onOpenChange={(open) => {
        setIsStartModalOpen(open);
        if (!open) setStartActionEntry(null);
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Démarrer l'action: {startActionEntry?.clientName}
            </DialogTitle>
          </DialogHeader>

          {startActionEntry?.actionType === 'article' && startActionEntry.clientId ? (
            <Tabs defaultValue="contexte" className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="contexte">Contexte</TabsTrigger>
                <TabsTrigger value="idees">Idées</TabsTrigger>
                <TabsTrigger value="articles">Articles</TabsTrigger>
                <TabsTrigger value="wordpress">WordPress</TabsTrigger>
              </TabsList>

              <TabsContent value="contexte" className="space-y-4">
                <ContextTab
                  clientId={startActionEntry.clientId}
                  seoContext={clientContext?.seoContext}
                />
              </TabsContent>

              <TabsContent value="idees" className="space-y-4">
                <IdeasTab
                  clientId={startActionEntry.clientId}
                  ideas={ideas}
                  keywords={keywords}
                />
              </TabsContent>

              <TabsContent value="articles" className="space-y-4">
                <ArticlesTab
                  clientId={startActionEntry.clientId}
                  articles={articles}
                />
              </TabsContent>

              <TabsContent value="wordpress" className="space-y-4">
                <WordPressTab
                  clientId={startActionEntry.clientId}
                  credentials={wpCredentials}
                />
              </TabsContent>
            </Tabs>
          ) : startActionEntry?.actionType === 'trafic_cible' && startActionEntry.clientId ? (
            <Tabs defaultValue="parametrage" className="w-full">
              <TabsList className="grid w-full grid-cols-1">
                <TabsTrigger value="parametrage">Paramétrage</TabsTrigger>
              </TabsList>

              <TabsContent value="parametrage" className="space-y-4">
                <ParametrageTab 
                  clientId={startActionEntry.clientId}
                  toolType="traffic"
                  initialKeywords={startActionEntry.keywords || ''}
                  clientName={startActionEntry.clientName || ''}
                />
              </TabsContent>
            </Tabs>
          ) : (
            <div className="p-4 bg-gray-50 dark:bg-gray-950/20 rounded-lg text-center">
              <p className="text-muted-foreground">
                Action type: {getActionTypeLabel(startActionEntry?.actionType)}
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                La modale pour ce type d'action est en cours de développement.
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Calendar Tab - Editable grid for Gold/Platinum clients
function CalendarTab() {
  const { toast } = useToast();
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [cellValues, setCellValues] = useState<Record<string, string>>({});
  const [savingCells, setSavingCells] = useState<Set<string>>(new Set());
  const debounceTimers = useRef<Record<string, NodeJS.Timeout>>({});

  const months = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
  ];

  const { data: clients = [], isLoading: clientsLoading } = useQuery<{id: number; name: string}[]>({
    queryKey: ['/api/seo/calendar/clients'],
  });

  const { data: calendarEntries = [], isLoading: entriesLoading } = useQuery<any[]>({
    queryKey: ['/api/seo/calendar', selectedYear],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/seo/calendar/${selectedYear}`);
      return (await res.json()) as any[];
    },
  });

  useEffect(() => {
    const values: Record<string, string> = {};
    calendarEntries.forEach((entry: any) => {
      const key = `${entry.clientId}-${entry.month}`;
      values[key] = entry.content || '';
    });
    setCellValues(values);
  }, [calendarEntries]);

  const pendingData = useRef<Record<string, { clientId: number; month: number; value: string }>>({});

  type MutationData = InsertSeoCalendar & { key: string };

  const upsertMutation = useMutation<
    { result: Response; key: string; year: number },
    { error: any; key: string; year: number },
    MutationData
  >({
    mutationFn: async (data: MutationData) => {
      try {
        const result = await apiRequest('POST', '/api/seo/calendar/upsert', data);
        return { result, key: data.key, year: data.year };
      } catch (error) {
        throw { error, key: data.key, year: data.year };
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/seo/calendar', data.year] });
      setSavingCells(prev => {
        const newSet = new Set(prev);
        newSet.delete(data.key);
        return newSet;
      });
    },
    onError: (error) => {
      toast({ title: 'Erreur lors de la sauvegarde', variant: 'destructive' });
      setSavingCells(prev => {
        const newSet = new Set(prev);
        newSet.delete(error.key);
        return newSet;
      });
    },
  });

  const flushPendingMutations = (yearToUse: number) => {
    const keys = Object.keys(debounceTimers.current);
    keys.forEach(key => {
      clearTimeout(debounceTimers.current[key]);
      delete debounceTimers.current[key];
      
      const pending = pendingData.current[key];
      if (pending) {
        delete pendingData.current[key];
        
        upsertMutation.mutate({
          clientId: pending.clientId,
          year: yearToUse,
          month: pending.month,
          content: pending.value,
          key,
        });
      }
    });
  };

  useEffect(() => {
    return () => {
      flushPendingMutations(selectedYear);
      setSavingCells(new Set());
    };
  }, [selectedYear]);

  const handleYearChange = (value: string) => {
    flushPendingMutations(selectedYear);
    setSelectedYear(parseInt(value));
  };

  const handleCellChange = (clientId: number, month: number, value: string) => {
    const key = `${clientId}-${month}`;
    setCellValues(prev => ({ ...prev, [key]: value }));

    if (debounceTimers.current[key]) {
      clearTimeout(debounceTimers.current[key]);
    }

    setSavingCells(prev => new Set(prev).add(key));
    
    pendingData.current[key] = { clientId, month, value };

    debounceTimers.current[key] = setTimeout(() => {
      upsertMutation.mutate({
        clientId,
        year: selectedYear,
        month,
        content: value,
        key,
      });
      delete debounceTimers.current[key];
      delete pendingData.current[key];
    }, 500);
  };

  const isLoading = clientsLoading || entriesLoading;

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Calendrier de planification SEO
            </CardTitle>
            <CardDescription>
              Planifiez le contenu SEO pour vos clients Gold et Platinum
            </CardDescription>
          </div>
          <Select
            value={selectedYear.toString()}
            onValueChange={handleYearChange}
          >
            <SelectTrigger className="w-[120px]" data-testid="select-year">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[currentYear - 1, currentYear, currentYear + 1].map(year => (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : clients.length === 0 ? (
          <div className="text-center text-muted-foreground py-8">
            Aucun client avec abonnement Gold ou Platinum
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className="sticky left-0 bg-background border p-2 text-left font-semibold min-w-[200px]">
                    Client
                  </th>
                  {months.map((month, idx) => (
                    <th key={idx} className="border p-2 text-center font-semibold min-w-[150px]">
                      {month}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {clients.map((client) => (
                  <tr key={client.id}>
                    <td className="sticky left-0 bg-background border p-2 font-medium">
                      {client.name}
                    </td>
                    {months.map((_, monthIdx) => {
                      const month = monthIdx + 1;
                      const key = `${client.id}-${month}`;
                      const value = cellValues[key] || '';
                      const isSaving = savingCells.has(key);

                      return (
                        <td key={monthIdx} className="border p-1 relative">
                          <Textarea
                            value={value}
                            onChange={(e) => handleCellChange(client.id, month, e.target.value)}
                            placeholder="Saisir du contenu..."
                            className="min-h-[80px] resize-none text-sm"
                            data-testid={`cell-${client.id}-${month}`}
                          />
                          {isSaving && (
                            <Loader2 className="absolute top-2 right-2 h-4 w-4 animate-spin text-muted-foreground" />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Paramétrage Tab - Settings for Traffic Ciblé or Back Link tools
function ParametrageTab({ clientId, toolType, initialKeywords = '', clientName = '' }: { clientId: number; toolType: string | null; initialKeywords?: string; clientName?: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isCreatingCampaign, setIsCreatingCampaign] = useState(false);
  const [editingCampaignId, setEditingCampaignId] = useState<number | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [openSections, setOpenSections] = useState<string[]>(['project', 'traffic']);
  const [keywordsText, setKeywordsText] = useState(initialKeywords);

  // Fetch campaigns for this client
  const { data: campaigns = [], isLoading: loadingCampaigns } = useQuery<SparkTrafficCampaign[]>({
    queryKey: [`/api/spark-traffic/campaigns/client/${clientId}`],
    enabled: toolType === 'traffic' && !!clientId,
  });

  // Fetch WordPress credentials to get website URL
  const { data: wpCredentials } = useQuery<WordpressCredential>({
    queryKey: [`/api/seo/wordpress-credentials/${clientId}`],
    enabled: toolType === 'traffic' && !!clientId,
  });

  // Ref to track if we've auto-loaded a campaign
  const hasAutoLoaded = useRef(false);

  // Reset auto-load flag when clientId changes
  useEffect(() => {
    hasAutoLoaded.current = false;
  }, [clientId]);

  // Days of the week
  const daysOfWeek = [
    { value: 'mon', label: 'Lun' },
    { value: 'tue', label: 'Mar' },
    { value: 'wed', label: 'Mer' },
    { value: 'thu', label: 'Jeu' },
    { value: 'fri', label: 'Ven' },
    { value: 'sat', label: 'Sam' },
    { value: 'sun', label: 'Dim' },
  ];

  // Timezone options
  const timezones = [
    { value: 'Europe/Paris', label: 'Europe/Paris (UTC+1)' },
    { value: 'Europe/London', label: 'Europe/London (UTC+0)' },
    { value: 'America/New_York', label: 'America/New_York (UTC-5)' },
    { value: 'America/Los_Angeles', label: 'America/Los_Angeles (UTC-8)' },
    { value: 'Asia/Tokyo', label: 'Asia/Tokyo (UTC+9)' },
  ];

  // Form state for creating new campaign
  const form = useForm({
    defaultValues: {
      clientId,
      projectName: '',
      websiteUrl: '',
      createdBy: 'admin-user',
      // Traffic Information
      pageViewsPerDay: 100,
      dailyTrafficSchedule: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      autoIncreaseTraffic: false,
      minVisitDuration: 30,
      maxVisitDuration: 120,
      bounceRate: 50,
      returnRate: 20,
      timeOnEachPage: 'random',
      randomizeTimeOnPage: true,
      // URLs Configuration - Dynamic arrays
      primaryUrls: [{ id: 'primary-1', url: '', viewCountPerVisit: 1 }] as Array<{ id: string; url: string; viewCountPerVisit: number }>,
      urlGroups: [{
        id: 'group-1',
        urls: [] as string[],
        viewCountPerVisit: 1,
        autoExtractUrls: false,
        autoCrawlUrls: false,
      }] as Array<{ id: string; urls: string[]; viewCountPerVisit: number; autoExtractUrls: boolean; autoCrawlUrls: boolean }>,
      exitUrls: [{ id: 'exit-1', url: '', autoCrawl: false }] as Array<{ id: string; url: string; autoCrawl: boolean }>,
      // Traffic Source - Multiple sources with individual percentages
      trafficSourceConfig: {
        sources: {
          direct: { enabled: true, percent: 20 },
          organic: { enabled: true, percent: 50 },
          referral: { enabled: false, percent: 20, url: '' },
          social: { enabled: false, percent: 10, platform: 'facebook' },
        },
        keywordsList: [] as string[],
        // Legacy fields for backward compatibility
        directTrafficPercent: 20,
        organicSearchPercent: 50,
        additionalSources: [] as Array<{id: string; name: string; percent: number; url?: string}>,
      },
      // Device Targeting
      deviceTargeting: {
        desktopPercent: 60,
        mobilePercent: 40,
        devices: [] as Array<{id: string; type: string; percent: number}>,
      },
      // Geo-Targeting
      geoTargetingType: 'country',
      geoTargets: [{id: '1', type: 'country' as const, code: 'FR', name: 'France', percent: 100}],
      // Events
      pageViewsWithScrollEvents: true,
      viewsWithExternalWebsite: false,
      pageViewedBeforeExit: true,
      // Advanced
      changeVolumeByTimeOfDay: false,
      timezone: 'Europe/Paris',
      utmSource: '',
      utmMedium: '',
      utmCampaign: '',
      httpAcceptLanguage: 'fr-FR',
      // Legacy fields
      targetCountry: 'FR',
      targetCity: '',
      trafficSource: 'organic',
      dailyVisits: 100,
      sessionDuration: 60,
      pagesPerVisit: 2,
      deviceType: 'desktop',
      campaignDuration: 30,
    },
  });

  // Create campaign mutation
  const createCampaignMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest('POST', '/api/spark-traffic/campaigns', data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/spark-traffic/campaigns/client/${clientId}`] });
      toast({
        title: "Campagne créée",
        description: "La campagne de trafic a été créée avec succès",
      });
      form.reset();
      setIsCreatingCampaign(false);
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la création de la campagne",
        variant: "destructive",
      });
    },
  });

  // Update campaign mutation
  const updateCampaignMutation = useMutation({
    mutationFn: async ({ campaignId, data }: { campaignId: number; data: any }) => {
      const res = await apiRequest('PUT', `/api/spark-traffic/campaigns/${campaignId}`, data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/spark-traffic/campaigns/client/${clientId}`] });
      toast({
        title: "Campagne mise à jour",
        description: "Les paramètres de la campagne ont été sauvegardés",
      });
      form.reset();
      setEditingCampaignId(null);
      setIsCreatingCampaign(false);
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la mise à jour de la campagne",
        variant: "destructive",
      });
    },
  });

  // State for website analysis results
  const [websiteAnalysis, setWebsiteAnalysis] = useState<{
    urlGroups: Array<{ name: string; description: string; urls: string[] }>;
    exitUrls: Array<{ url: string; description: string }>;
    primaryUrls: Array<{ url: string; description: string }>;
    reasoning: string;
  } | null>(null);

  // Analyze website mutation - ChatGPT explores site and suggests URLs
  const analyzeWebsiteMutation = useMutation({
    mutationFn: async ({ websiteUrl, keywords }: { websiteUrl: string; keywords: string[] }) => {
      const res = await apiRequest('POST', '/api/spark-traffic/analyze-website', { websiteUrl, keywords });
      return await res.json();
    },
    onSuccess: (data: any) => {
      if (data.success && data.analysis) {
        setWebsiteAnalysis(data.analysis);
        toast({
          title: "Analyse terminée",
          description: "ChatGPT a analysé le site et propose des suggestions d'URLs",
        });
      }
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de l'analyse du site",
        variant: "destructive",
      });
    },
  });

  // Apply suggested URLs from analysis
  const applySuggestedUrls = () => {
    if (!websiteAnalysis) return;

    // Apply primary URLs
    if (websiteAnalysis.primaryUrls?.length > 0) {
      const primaryUrls = websiteAnalysis.primaryUrls.map((p, idx) => ({
        id: `primary-${Date.now()}-${idx}`,
        url: p.url,
        viewCountPerVisit: 1
      }));
      form.setValue('primaryUrls', primaryUrls);
    }

    // Apply URL groups
    if (websiteAnalysis.urlGroups?.length > 0) {
      const urlGroups = websiteAnalysis.urlGroups.map((group, idx) => ({
        id: `group-${Date.now()}-${idx}`,
        urls: group.urls,
        viewCountPerVisit: 1,
        autoExtractUrls: false,
        autoCrawlUrls: false
      }));
      form.setValue('urlGroups', urlGroups);
    }

    // Apply exit URLs
    if (websiteAnalysis.exitUrls?.length > 0) {
      const exitUrls = websiteAnalysis.exitUrls.map((e, idx) => ({
        id: `exit-${Date.now()}-${idx}`,
        url: e.url,
        autoCrawl: false
      }));
      form.setValue('exitUrls', exitUrls);
    }

    toast({
      title: "URLs appliquées",
      description: "Les suggestions ont été appliquées au formulaire",
    });
    setWebsiteAnalysis(null);
  };

  // Load campaign data into form for editing
  const loadCampaignForEditing = (campaign: SparkTrafficCampaign) => {
    setEditingCampaignId(campaign.id);
    setIsCreatingCampaign(true);
    
    // Parse campaign data and load into form
    const campaignData = campaign as any;
    
    form.reset({
      clientId,
      projectName: campaignData.projectName || '',
      websiteUrl: campaignData.websiteUrl || '',
      createdBy: campaignData.createdBy || 'admin-user',
      pageViewsPerDay: campaignData.pageViewsPerDay || campaignData.dailyVisits || 100,
      dailyTrafficSchedule: campaignData.dailyTrafficSchedule || ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      autoIncreaseTraffic: campaignData.autoIncreaseTraffic || false,
      minVisitDuration: campaignData.minVisitDuration || 30,
      maxVisitDuration: campaignData.maxVisitDuration || 120,
      bounceRate: campaignData.bounceRate || 50,
      returnRate: campaignData.returnRate || 20,
      timeOnEachPage: campaignData.timeOnEachPage || 'random',
      randomizeTimeOnPage: campaignData.randomizeTimeOnPage !== false,
      primaryUrls: campaignData.primaryUrls?.length > 0 
        ? campaignData.primaryUrls 
        : [{ id: 'primary-1', url: campaignData.websiteUrl || '', viewCountPerVisit: 1 }],
      urlGroups: campaignData.urlGroups?.length > 0 
        ? campaignData.urlGroups 
        : [{ id: 'group-1', urls: [], viewCountPerVisit: 1, autoExtractUrls: false, autoCrawlUrls: false }],
      exitUrls: campaignData.exitUrls?.length > 0 
        ? campaignData.exitUrls 
        : [{ id: 'exit-1', url: '', autoCrawl: false }],
      trafficSourceConfig: campaignData.trafficSourceConfig || {
        sources: {
          direct: { enabled: true, percent: 20 },
          organic: { enabled: true, percent: 50 },
          referral: { enabled: false, percent: 20, url: '' },
          social: { enabled: false, percent: 10, platform: 'facebook' },
        },
        keywordsList: [],
        directTrafficPercent: 20,
        organicSearchPercent: 50,
        additionalSources: [],
      },
      deviceTargeting: campaignData.deviceTargeting || {
        desktopPercent: 60,
        mobilePercent: 40,
        devices: [],
      },
      geoTargetingType: campaignData.geoTargetingType || 'country',
      geoTargets: campaignData.geoTargets?.length > 0 
        ? campaignData.geoTargets 
        : [{id: '1', type: 'country', code: 'FR', name: 'France', percent: 100}],
      pageViewsWithScrollEvents: campaignData.pageViewsWithScrollEvents !== false,
      viewsWithExternalWebsite: campaignData.viewsWithExternalWebsite || false,
      pageViewedBeforeExit: campaignData.pageViewedBeforeExit !== false,
      changeVolumeByTimeOfDay: campaignData.changeVolumeByTimeOfDay || false,
      timezone: campaignData.timezone || 'Europe/Paris',
      utmSource: campaignData.utmSource || '',
      utmMedium: campaignData.utmMedium || '',
      utmCampaign: campaignData.utmCampaign || '',
      httpAcceptLanguage: campaignData.httpAcceptLanguage || 'fr-FR',
      targetCountry: campaignData.targetCountry || 'FR',
      targetCity: campaignData.targetCity || '',
      trafficSource: campaignData.trafficSource || 'organic',
      dailyVisits: campaignData.dailyVisits || 100,
      sessionDuration: campaignData.sessionDuration || 60,
      pagesPerVisit: campaignData.pagesPerVisit || 2,
      deviceType: campaignData.deviceType || 'desktop',
      campaignDuration: campaignData.campaignDuration || 30,
    });
    
    // Load keywords into textarea
    const keywords = campaignData.trafficSourceConfig?.keywordsList || [];
    setKeywordsText(keywords.join('\n'));
    
    // Open all sections to show current config
    setOpenSections(['project', 'traffic', 'urls', 'sources', 'devices', 'geo', 'events', 'advanced']);
  };

  // Auto-load existing campaign into edit mode, or show creation form if no campaigns
  useEffect(() => {
    if (!loadingCampaigns && !hasAutoLoaded.current && !isCreatingCampaign && !editingCampaignId) {
      hasAutoLoaded.current = true;
      if (campaigns.length > 0) {
        // Auto-load the first (most recent) campaign for editing
        const campaign = campaigns[0];
        loadCampaignForEditing(campaign);
      } else {
        // No campaigns exist - show creation form directly with pre-filled data
        setIsCreatingCampaign(true);
        setOpenSections(['project', 'traffic', 'urls', 'sources', 'devices', 'geo', 'events', 'advanced']);
        
        // Pre-fill keywords from SEO action if available
        if (initialKeywords) {
          setKeywordsText(initialKeywords);
        }
        
        // Pre-fill project name and website URL
        const websiteUrl = wpCredentials?.siteUrl || '';
        const projectName = clientName ? `Campagne ${clientName}` : '';
        
        form.setValue('projectName', projectName);
        form.setValue('websiteUrl', websiteUrl);
        
        // Also set the primary URL if we have a website URL
        if (websiteUrl) {
          form.setValue('primaryUrls', [{ id: 'primary-1', url: websiteUrl, viewCountPerVisit: 1 }]);
        }
      }
    }
  }, [loadingCampaigns, campaigns, isCreatingCampaign, editingCampaignId, initialKeywords, clientName, wpCredentials]);

  const onSubmitCampaign = form.handleSubmit((data) => {
    // Parse keywords from text area (one keyword per line)
    const keywordsList = keywordsText
      .split('\n')
      .map(k => k.trim())
      .filter(k => k.length > 0);
    
    // Update trafficSourceConfig with parsed keywords
    const submissionData = {
      ...data,
      trafficSourceConfig: {
        ...data.trafficSourceConfig,
        keywordsList,
      },
    };
    
    if (editingCampaignId) {
      updateCampaignMutation.mutate({ campaignId: editingCampaignId, data: submissionData });
    } else {
      createCampaignMutation.mutate(submissionData);
    }
  });

  // Delete campaign mutation
  const deleteCampaignMutation = useMutation({
    mutationFn: async (campaignId: number) => {
      const res = await apiRequest('DELETE', `/api/spark-traffic/campaigns/${campaignId}`);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/spark-traffic/campaigns/client/${clientId}`] });
      toast({
        title: "Campagne supprimée",
        description: "La campagne a été supprimée avec succès",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Erreur lors de la suppression de la campagne",
        variant: "destructive",
      });
    },
  });

  // Toggle campaign status mutation
  const toggleCampaignMutation = useMutation({
    mutationFn: async ({ campaignId, action }: { campaignId: number; action: string }) => {
      const res = await apiRequest('POST', `/api/spark-traffic/campaigns/${campaignId}/${action}`);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/spark-traffic/campaigns/client/${clientId}`] });
      toast({
        title: "Statut mis à jour",
        description: "Le statut de la campagne a été mis à jour",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Erreur lors de la mise à jour du statut",
        variant: "destructive",
      });
    },
  });

  // AI Configuration mutation
  const [aiReasoning, setAiReasoning] = useState<string | null>(null);
  const aiConfigureMutation = useMutation({
    mutationFn: async ({ websiteUrl, keywords }: { websiteUrl: string; keywords: string[] }) => {
      const res = await apiRequest('POST', '/api/spark-traffic/ai-configure', { websiteUrl, keywords });
      return await res.json();
    },
    onSuccess: (data) => {
      if (data.success && data.config) {
        const config = data.config;
        
        // Update form with AI-generated configuration
        if (config.projectName) form.setValue('projectName', config.projectName);
        if (config.pageViewsPerDay) form.setValue('pageViewsPerDay', config.pageViewsPerDay);
        if (config.bounceRate) form.setValue('bounceRate', config.bounceRate);
        if (config.returnRate) form.setValue('returnRate', config.returnRate);
        if (config.minVisitDuration) form.setValue('minVisitDuration', config.minVisitDuration);
        if (config.maxVisitDuration) form.setValue('maxVisitDuration', config.maxVisitDuration);
        if (config.timeOnEachPage) form.setValue('timeOnEachPage', config.timeOnEachPage);
        if (config.campaignDuration) form.setValue('campaignDuration', config.campaignDuration);
        if (config.timezone) form.setValue('timezone', config.timezone);
        if (config.httpAcceptLanguage) form.setValue('httpAcceptLanguage', config.httpAcceptLanguage);
        
        // Update traffic source config with multiple sources
        if (config.trafficSources) {
          const currentConfig = form.watch('trafficSourceConfig');
          form.setValue('trafficSourceConfig', {
            ...currentConfig,
            sources: {
              direct: { 
                enabled: config.trafficSources.direct?.enabled ?? true, 
                percent: config.trafficSources.direct?.percent ?? 20 
              },
              organic: { 
                enabled: config.trafficSources.organic?.enabled ?? true, 
                percent: config.trafficSources.organic?.percent ?? 50 
              },
              referral: { 
                enabled: config.trafficSources.referral?.enabled ?? false, 
                percent: config.trafficSources.referral?.percent ?? 20,
                url: config.trafficSources.referral?.url ?? ''
              },
              social: { 
                enabled: config.trafficSources.social?.enabled ?? false, 
                percent: config.trafficSources.social?.percent ?? 10,
                platform: config.trafficSources.social?.platform ?? 'facebook'
              },
            },
            directTrafficPercent: config.trafficSources.direct?.percent ?? 20,
            organicSearchPercent: config.trafficSources.organic?.percent ?? 50,
          });
        } else if (config.directTrafficPercent !== undefined || config.organicSearchPercent !== undefined) {
          const currentConfig = form.watch('trafficSourceConfig');
          form.setValue('trafficSourceConfig', {
            ...currentConfig,
            sources: {
              ...currentConfig.sources,
              direct: { enabled: true, percent: config.directTrafficPercent || 20 },
              organic: { enabled: true, percent: config.organicSearchPercent || 50 },
            },
            directTrafficPercent: config.directTrafficPercent || 20,
            organicSearchPercent: config.organicSearchPercent || 50,
          });
        }
        
        // Update device targeting
        if (config.desktopPercent !== undefined || config.mobilePercent !== undefined) {
          form.setValue('deviceTargeting', {
            ...form.watch('deviceTargeting'),
            desktopPercent: config.desktopPercent || 60,
            mobilePercent: config.mobilePercent || 40,
          });
        }
        
        // Update geo targets
        if (config.geoTargets && Array.isArray(config.geoTargets)) {
          const formattedGeoTargets = config.geoTargets.map((gt: any, idx: number) => ({
            id: `geo-${idx}-${Date.now()}`,
            type: 'country' as const,
            code: gt.code || 'FR',
            name: gt.name || 'France',
            percent: gt.percent || 100,
          }));
          form.setValue('geoTargets', formattedGeoTargets);
        }
        
        // Store reasoning for display
        if (config.reasoning) {
          setAiReasoning(config.reasoning);
        }
        
        // Expand all sections to show updated values
        setOpenSections(['project', 'traffic', 'urls', 'source', 'device', 'geo', 'events', 'advanced']);
        
        toast({
          title: "Configuration IA appliquée",
          description: "Les paramètres ont été configurés par ChatGPT. Vous pouvez les ajuster si nécessaire.",
        });
      }
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la configuration IA",
        variant: "destructive",
      });
    },
  });

  // Handle AI configuration
  const handleAiConfigure = () => {
    const websiteUrl = form.watch('websiteUrl');
    const keywordsList = keywordsText
      .split('\n')
      .map(k => k.trim())
      .filter(k => k.length > 0);
    
    if (!websiteUrl) {
      toast({
        title: "URL requise",
        description: "Veuillez entrer l'URL du site avant d'utiliser la configuration IA",
        variant: "destructive",
      });
      return;
    }
    
    if (keywordsList.length === 0) {
      toast({
        title: "Mots-clés requis",
        description: "Veuillez entrer au moins un mot-clé avant d'utiliser la configuration IA",
        variant: "destructive",
      });
      return;
    }
    
    aiConfigureMutation.mutate({ websiteUrl, keywords: keywordsList });
  };

  // Toggle day selection
  const toggleDay = (day: string) => {
    const current = form.watch('dailyTrafficSchedule') || [];
    if (current.includes(day)) {
      form.setValue('dailyTrafficSchedule', current.filter((d: string) => d !== day));
    } else {
      form.setValue('dailyTrafficSchedule', [...current, day]);
    }
  };

  // Add keyword to traffic source
  const [newKeyword, setNewKeyword] = useState('');
  const addKeyword = () => {
    if (newKeyword.trim()) {
      const current = form.watch('trafficSourceConfig');
      form.setValue('trafficSourceConfig', {
        ...current,
        keywordsList: [...(current.keywordsList || []), newKeyword.trim()],
      });
      setNewKeyword('');
    }
  };
  const removeKeyword = (index: number) => {
    const current = form.watch('trafficSourceConfig');
    const newList = [...(current.keywordsList || [])];
    newList.splice(index, 1);
    form.setValue('trafficSourceConfig', { ...current, keywordsList: newList });
  };

  // Add geo target
  const addGeoTarget = () => {
    const current = form.watch('geoTargets') || [];
    form.setValue('geoTargets', [
      ...current,
      { id: Date.now().toString(), type: 'country' as const, code: '', name: '', percent: 0 },
    ]);
  };
  const removeGeoTarget = (id: string) => {
    const current = form.watch('geoTargets') || [];
    form.setValue('geoTargets', current.filter((g: any) => g.id !== id));
  };

  if (toolType === 'traffic') {
    return (
      <div className="space-y-6">
        {/* Campaign Creation Form */}
        {isCreatingCampaign ? (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    {editingCampaignId ? (
                      <>
                        <Edit className="h-5 w-5" />
                        Modifier la Campagne
                      </>
                    ) : (
                      <>
                        <Plus className="h-5 w-5" />
                        Nouvelle Campagne Traffic Ciblé
                      </>
                    )}
                  </CardTitle>
                  <CardDescription>
                    {editingCampaignId 
                      ? "Modifiez les paramètres de votre campagne SparkTraffic"
                      : "Configuration complète de la campagne SparkTraffic"
                    }
                  </CardDescription>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setIsCreatingCampaign(false);
                    setEditingCampaignId(null);
                    form.reset();
                  }}
                  data-testid="button-cancel-campaign"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={onSubmitCampaign} className="space-y-6">
                <Accordion type="multiple" value={openSections} onValueChange={setOpenSections} defaultValue={["project", "traffic", "urls", "source", "device", "geo", "events", "advanced"]}>
                  {/* 1. Project Information */}
                  <AccordionItem value="project">
                    <AccordionTrigger className="text-lg font-semibold">
                      1. Informations du Projet
                    </AccordionTrigger>
                    <AccordionContent className="space-y-4 pt-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="projectName">Nom du projet</Label>
                          <Input
                            id="projectName"
                            {...form.register('projectName')}
                            placeholder="Sera généré par l'IA si vide"
                            data-testid="input-project-name"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="websiteUrl">URL du site *</Label>
                          <Input
                            id="websiteUrl"
                            {...form.register('websiteUrl')}
                            placeholder="https://example.com"
                            data-testid="input-website-url"
                          />
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="keywords">Mots-clés ciblés *</Label>
                        <Textarea
                          id="keywords"
                          value={keywordsText}
                          onChange={(e) => setKeywordsText(e.target.value)}
                          placeholder="Entrez un mot-clé par ligne, exemple:
agence web nancy
création site internet
référencement seo lorraine"
                          className="min-h-[100px]"
                          data-testid="textarea-keywords-main"
                        />
                        <p className="text-sm text-muted-foreground">
                          Un mot-clé par ligne. Ces mots-clés seront utilisés pour configurer la campagne et le trafic organique.
                        </p>
                      </div>

                      {/* AI Configuration Button */}
                      <div className="p-4 border-2 border-dashed border-primary/30 rounded-lg bg-primary/5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="p-2 bg-primary/10 rounded-lg">
                              <Sparkles className="h-5 w-5 text-primary" />
                            </div>
                            <div>
                              <Label className="font-semibold">Configuration automatique par ChatGPT</Label>
                              <p className="text-sm text-muted-foreground">
                                Remplissez l'URL et les mots-clés, puis cliquez pour configurer automatiquement tous les paramètres
                              </p>
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="default"
                            onClick={handleAiConfigure}
                            disabled={aiConfigureMutation.isPending}
                            className="gap-2"
                            data-testid="button-ai-configure"
                          >
                            {aiConfigureMutation.isPending ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Configuration...
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-4 w-4" />
                                Configurer avec IA
                              </>
                            )}
                          </Button>
                        </div>
                        
                        {/* AI Reasoning Display */}
                        {aiReasoning && (
                          <div className="mt-4 p-3 bg-background rounded-lg border">
                            <div className="flex items-start gap-2">
                              <Lightbulb className="h-4 w-4 text-yellow-500 mt-0.5 flex-shrink-0" />
                              <div>
                                <Label className="text-sm font-medium">Explication de l'IA :</Label>
                                <p className="text-sm text-muted-foreground mt-1">{aiReasoning}</p>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </AccordionContent>
                  </AccordionItem>

                  {/* 2. Traffic Information */}
                  <AccordionItem value="traffic">
                    <AccordionTrigger className="text-lg font-semibold">
                      2. Informations de Trafic
                    </AccordionTrigger>
                    <AccordionContent className="space-y-4 pt-4">
                      <div className="grid grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <Label>Pages vues par jour: {form.watch('pageViewsPerDay')}</Label>
                          <Slider
                            value={[form.watch('pageViewsPerDay') || 100]}
                            onValueChange={([val]) => form.setValue('pageViewsPerDay', val)}
                            min={10}
                            max={10000}
                            step={10}
                            data-testid="slider-page-views"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Planning de trafic journalier</Label>
                          <div className="flex gap-1">
                            {daysOfWeek.map((day) => (
                              <Button
                                key={day.value}
                                type="button"
                                variant={(form.watch('dailyTrafficSchedule') || []).includes(day.value) ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => toggleDay(day.value)}
                                data-testid={`button-day-${day.value}`}
                              >
                                {day.label}
                              </Button>
                            ))}
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between p-4 border rounded-lg">
                        <div>
                          <Label>Augmenter le trafic automatiquement</Label>
                          <p className="text-sm text-muted-foreground">Ajuste automatiquement le volume de trafic</p>
                        </div>
                        <Switch
                          checked={form.watch('autoIncreaseTraffic')}
                          onCheckedChange={(val) => form.setValue('autoIncreaseTraffic', val)}
                          data-testid="switch-auto-increase"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <Label>Durée min. de visite (sec): {form.watch('minVisitDuration')}</Label>
                          <Slider
                            value={[form.watch('minVisitDuration') || 30]}
                            onValueChange={([val]) => form.setValue('minVisitDuration', val)}
                            min={5}
                            max={300}
                            step={5}
                            data-testid="slider-min-duration"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Durée max. de visite (sec): {form.watch('maxVisitDuration')}</Label>
                          <Slider
                            value={[form.watch('maxVisitDuration') || 120]}
                            onValueChange={([val]) => form.setValue('maxVisitDuration', val)}
                            min={10}
                            max={600}
                            step={10}
                            data-testid="slider-max-duration"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <Label>Taux de rebond (%): {form.watch('bounceRate')}</Label>
                          <Slider
                            value={[form.watch('bounceRate') || 50]}
                            onValueChange={([val]) => form.setValue('bounceRate', val)}
                            min={0}
                            max={100}
                            step={1}
                            data-testid="slider-bounce-rate"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Taux de retour (%): {form.watch('returnRate')}</Label>
                          <Slider
                            value={[form.watch('returnRate') || 20]}
                            onValueChange={([val]) => form.setValue('returnRate', val)}
                            min={0}
                            max={100}
                            step={1}
                            data-testid="slider-return-rate"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <Label>Temps sur chaque page</Label>
                          <Select
                            value={form.watch('timeOnEachPage')}
                            onValueChange={(val) => form.setValue('timeOnEachPage', val)}
                          >
                            <SelectTrigger data-testid="select-time-on-page">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="random">Aléatoire</SelectItem>
                              <SelectItem value="short">Court (10-30s)</SelectItem>
                              <SelectItem value="medium">Moyen (30-60s)</SelectItem>
                              <SelectItem value="long">Long (60-120s)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex items-center justify-between p-4 border rounded-lg">
                          <Label>Randomiser le temps sur page</Label>
                          <Switch
                            checked={form.watch('randomizeTimeOnPage')}
                            onCheckedChange={(val) => form.setValue('randomizeTimeOnPage', val)}
                            data-testid="switch-randomize-time"
                          />
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>

                  {/* 3. URLs Configuration */}
                  <AccordionItem value="urls">
                    <AccordionTrigger className="text-lg font-semibold">
                      3. Configuration des URLs
                    </AccordionTrigger>
                    <AccordionContent className="space-y-6 pt-4">
                      {/* AI Website Analysis Button */}
                      <div className="p-4 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/20 dark:to-purple-950/20 border rounded-lg space-y-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="font-semibold flex items-center gap-2">
                              <Sparkles className="h-4 w-4 text-blue-500" />
                              Analyse IA du site web
                            </h4>
                            <p className="text-sm text-muted-foreground">
                              ChatGPT explore votre site et suggère des URLs optimales
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="default"
                            size="sm"
                            onClick={() => {
                              const websiteUrl = form.watch('websiteUrl');
                              const keywords = keywordsText.split('\n').filter(k => k.trim());
                              if (!websiteUrl) {
                                toast({
                                  title: "URL requise",
                                  description: "Veuillez d'abord renseigner l'URL du site",
                                  variant: "destructive",
                                });
                                return;
                              }
                              analyzeWebsiteMutation.mutate({ websiteUrl, keywords });
                            }}
                            disabled={analyzeWebsiteMutation.isPending}
                            className="gap-2"
                            data-testid="button-analyze-website"
                          >
                            {analyzeWebsiteMutation.isPending ? (
                              <>
                                <RefreshCw className="h-4 w-4 animate-spin" />
                                Analyse en cours...
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-4 w-4" />
                                Analyser le site
                              </>
                            )}
                          </Button>
                        </div>

                        {/* Website Analysis Results */}
                        {websiteAnalysis && (
                          <div className="space-y-4 pt-4 border-t">
                            <div className="flex items-center justify-between">
                              <h5 className="font-medium text-green-700 dark:text-green-400">
                                Suggestions générées par ChatGPT
                              </h5>
                              <div className="flex gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setWebsiteAnalysis(null)}
                                  data-testid="button-dismiss-analysis"
                                >
                                  Ignorer
                                </Button>
                                <Button
                                  type="button"
                                  variant="default"
                                  size="sm"
                                  onClick={applySuggestedUrls}
                                  className="bg-green-600 hover:bg-green-700"
                                  data-testid="button-apply-suggestions"
                                >
                                  <Check className="h-4 w-4 mr-1" />
                                  Appliquer tout
                                </Button>
                              </div>
                            </div>

                            {/* Reasoning */}
                            <div className="p-3 bg-white dark:bg-gray-900 rounded border text-sm">
                              <p className="text-muted-foreground">{websiteAnalysis.reasoning}</p>
                            </div>

                            {/* Suggested Primary URLs */}
                            {websiteAnalysis.primaryUrls?.length > 0 && (
                              <div className="space-y-2">
                                <Label className="text-sm font-medium">URLs principales suggérées:</Label>
                                <ul className="text-sm space-y-1">
                                  {websiteAnalysis.primaryUrls.map((p, idx) => (
                                    <li key={idx} className="flex items-start gap-2 p-2 bg-white dark:bg-gray-900 rounded border">
                                      <Globe className="h-4 w-4 mt-0.5 text-blue-500 flex-shrink-0" />
                                      <div>
                                        <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">{p.url}</code>
                                        <p className="text-muted-foreground text-xs mt-1">{p.description}</p>
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {/* Suggested URL Groups */}
                            {websiteAnalysis.urlGroups?.length > 0 && (
                              <div className="space-y-2">
                                <Label className="text-sm font-medium">Groupes d'URLs suggérés:</Label>
                                {websiteAnalysis.urlGroups.map((group, idx) => (
                                  <div key={idx} className="p-2 bg-white dark:bg-gray-900 rounded border">
                                    <div className="flex items-center gap-2 mb-1">
                                      <FolderOpen className="h-4 w-4 text-purple-500" />
                                      <span className="font-medium text-sm">{group.name}</span>
                                    </div>
                                    <p className="text-xs text-muted-foreground mb-2">{group.description}</p>
                                    <div className="flex flex-wrap gap-1">
                                      {group.urls.map((url, uidx) => (
                                        <code key={uidx} className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">{url}</code>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Suggested Exit URLs */}
                            {websiteAnalysis.exitUrls?.length > 0 && (
                              <div className="space-y-2">
                                <Label className="text-sm font-medium">URLs de sortie suggérées (pages de conversion):</Label>
                                <ul className="text-sm space-y-1">
                                  {websiteAnalysis.exitUrls.map((e, idx) => (
                                    <li key={idx} className="flex items-start gap-2 p-2 bg-white dark:bg-gray-900 rounded border">
                                      <Target className="h-4 w-4 mt-0.5 text-orange-500 flex-shrink-0" />
                                      <div>
                                        <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">{e.url}</code>
                                        <p className="text-muted-foreground text-xs mt-1">{e.description}</p>
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Primary URLs Section */}
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="font-semibold flex items-center gap-2">
                              <Globe className="h-4 w-4" />
                              URLs Principales
                            </h4>
                            <p className="text-sm text-muted-foreground">Pages d'entrée pour le trafic</p>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const current = form.watch('primaryUrls') || [];
                              form.setValue('primaryUrls', [
                                ...current,
                                { id: `primary-${Date.now()}`, url: '', viewCountPerVisit: 1 }
                              ]);
                            }}
                            className="gap-1"
                            data-testid="button-add-primary-url"
                          >
                            <Plus className="h-4 w-4" />
                            Ajouter
                          </Button>
                        </div>
                        
                        {(form.watch('primaryUrls') || []).map((primaryUrl: any, index: number) => (
                          <div key={primaryUrl.id} className="p-4 border rounded-lg space-y-3 bg-muted/30">
                            <div className="flex items-center justify-between">
                              <Label className="font-medium">URL principale #{index + 1}</Label>
                              {(form.watch('primaryUrls') || []).length > 1 && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    const current = form.watch('primaryUrls') || [];
                                    form.setValue('primaryUrls', current.filter((u: any) => u.id !== primaryUrl.id));
                                  }}
                                  className="text-destructive hover:text-destructive"
                                  data-testid={`button-remove-primary-url-${index}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              <div className="md:col-span-2 space-y-2">
                                <Input
                                  value={primaryUrl.url || ''}
                                  onChange={(e) => {
                                    const current = form.watch('primaryUrls') || [];
                                    const updated = current.map((u: any) => 
                                      u.id === primaryUrl.id ? { ...u, url: e.target.value } : u
                                    );
                                    form.setValue('primaryUrls', updated);
                                  }}
                                  placeholder="https://example.com/page"
                                  data-testid={`input-primary-url-${index}`}
                                />
                              </div>
                              <div className="space-y-2">
                                <Label className="text-xs">Vues par visite</Label>
                                <Input
                                  type="number"
                                  value={primaryUrl.viewCountPerVisit || 1}
                                  onChange={(e) => {
                                    const current = form.watch('primaryUrls') || [];
                                    const updated = current.map((u: any) => 
                                      u.id === primaryUrl.id ? { ...u, viewCountPerVisit: parseInt(e.target.value) || 1 } : u
                                    );
                                    form.setValue('primaryUrls', updated);
                                  }}
                                  min={1}
                                  data-testid={`input-primary-view-count-${index}`}
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* URL Groups Section */}
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="font-semibold flex items-center gap-2">
                              <FolderOpen className="h-4 w-4" />
                              Groupes d'URLs
                            </h4>
                            <p className="text-sm text-muted-foreground">Pages additionnelles à visiter</p>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const current = form.watch('urlGroups') || [];
                              form.setValue('urlGroups', [
                                ...current,
                                { id: `group-${Date.now()}`, urls: [], viewCountPerVisit: 1, autoExtractUrls: false, autoCrawlUrls: false }
                              ]);
                            }}
                            className="gap-1"
                            data-testid="button-add-url-group"
                          >
                            <Plus className="h-4 w-4" />
                            Ajouter groupe
                          </Button>
                        </div>
                        
                        {(form.watch('urlGroups') || []).map((group: any, groupIndex: number) => (
                          <div key={group.id} className="p-4 border rounded-lg space-y-4 bg-muted/30">
                            <div className="flex items-center justify-between">
                              <Label className="font-medium">Groupe #{groupIndex + 1}</Label>
                              {(form.watch('urlGroups') || []).length > 1 && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    const current = form.watch('urlGroups') || [];
                                    form.setValue('urlGroups', current.filter((g: any) => g.id !== group.id));
                                  }}
                                  className="text-destructive hover:text-destructive"
                                  data-testid={`button-remove-url-group-${groupIndex}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                            
                            <div className="space-y-2">
                              <Label className="text-sm">URLs du groupe (une par ligne)</Label>
                              <Textarea
                                value={(group.urls || []).join('\n')}
                                onChange={(e) => {
                                  const urls = e.target.value.split('\n');
                                  const current = form.watch('urlGroups') || [];
                                  const updated = current.map((g: any) => 
                                    g.id === group.id ? { ...g, urls } : g
                                  );
                                  form.setValue('urlGroups', updated);
                                }}
                                placeholder="https://example.com/page1&#10;https://example.com/page2&#10;https://example.com/page3&#10;https://example.com/page4&#10;https://example.com/page5"
                                className="min-h-[150px] resize-y"
                                rows={8}
                                data-testid={`textarea-group-urls-${groupIndex}`}
                              />
                            </div>
                            
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                              <div className="space-y-2">
                                <Label className="text-xs">Vues par visite</Label>
                                <Input
                                  type="number"
                                  value={group.viewCountPerVisit || 1}
                                  onChange={(e) => {
                                    const current = form.watch('urlGroups') || [];
                                    const updated = current.map((g: any) => 
                                      g.id === group.id ? { ...g, viewCountPerVisit: parseInt(e.target.value) || 1 } : g
                                    );
                                    form.setValue('urlGroups', updated);
                                  }}
                                  min={1}
                                  data-testid={`input-group-view-count-${groupIndex}`}
                                />
                              </div>
                              <div className="flex items-center gap-2 pt-6">
                                <Switch
                                  checked={group.autoExtractUrls}
                                  onCheckedChange={(val) => {
                                    const current = form.watch('urlGroups') || [];
                                    const updated = current.map((g: any) => 
                                      g.id === group.id ? { ...g, autoExtractUrls: val } : g
                                    );
                                    form.setValue('urlGroups', updated);
                                  }}
                                  data-testid={`switch-auto-extract-${groupIndex}`}
                                />
                                <Label className="text-xs">Auto-Extract</Label>
                              </div>
                              <div className="flex items-center gap-2 pt-6">
                                <Switch
                                  checked={group.autoCrawlUrls}
                                  onCheckedChange={(val) => {
                                    const current = form.watch('urlGroups') || [];
                                    const updated = current.map((g: any) => 
                                      g.id === group.id ? { ...g, autoCrawlUrls: val } : g
                                    );
                                    form.setValue('urlGroups', updated);
                                  }}
                                  data-testid={`switch-auto-crawl-${groupIndex}`}
                                />
                                <Label className="text-xs">Auto-Crawl</Label>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Exit URLs Section */}
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="font-semibold flex items-center gap-2">
                              <ExternalLink className="h-4 w-4" />
                              URLs de Sortie
                            </h4>
                            <p className="text-sm text-muted-foreground">Pages visitées avant de quitter le site</p>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const current = form.watch('exitUrls') || [];
                              form.setValue('exitUrls', [
                                ...current,
                                { id: `exit-${Date.now()}`, url: '', autoCrawl: false }
                              ]);
                            }}
                            className="gap-1"
                            data-testid="button-add-exit-url"
                          >
                            <Plus className="h-4 w-4" />
                            Ajouter
                          </Button>
                        </div>
                        
                        {(form.watch('exitUrls') || []).map((exitUrl: any, index: number) => (
                          <div key={exitUrl.id} className="p-4 border rounded-lg space-y-3 bg-muted/30">
                            <div className="flex items-center justify-between">
                              <Label className="font-medium">URL de sortie #{index + 1}</Label>
                              {(form.watch('exitUrls') || []).length > 1 && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    const current = form.watch('exitUrls') || [];
                                    form.setValue('exitUrls', current.filter((u: any) => u.id !== exitUrl.id));
                                  }}
                                  className="text-destructive hover:text-destructive"
                                  data-testid={`button-remove-exit-url-${index}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                            <div className="flex items-center gap-4">
                              <div className="flex-1">
                                <Input
                                  value={exitUrl.url || ''}
                                  onChange={(e) => {
                                    const current = form.watch('exitUrls') || [];
                                    const updated = current.map((u: any) => 
                                      u.id === exitUrl.id ? { ...u, url: e.target.value } : u
                                    );
                                    form.setValue('exitUrls', updated);
                                  }}
                                  placeholder="https://example.com/contact"
                                  data-testid={`input-exit-url-${index}`}
                                />
                              </div>
                              <div className="flex items-center gap-2">
                                <Switch
                                  checked={exitUrl.autoCrawl}
                                  onCheckedChange={(val) => {
                                    const current = form.watch('exitUrls') || [];
                                    const updated = current.map((u: any) => 
                                      u.id === exitUrl.id ? { ...u, autoCrawl: val } : u
                                    );
                                    form.setValue('exitUrls', updated);
                                  }}
                                  data-testid={`switch-exit-auto-crawl-${index}`}
                                />
                                <Label className="text-xs whitespace-nowrap">Auto-Crawl</Label>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>

                  {/* 4. Traffic Source */}
                  <AccordionItem value="source">
                    <AccordionTrigger className="text-lg font-semibold">
                      4. Sources de Trafic
                    </AccordionTrigger>
                    <AccordionContent className="space-y-4 pt-4">
                      <p className="text-sm text-muted-foreground mb-4">
                        Sélectionnez une ou plusieurs sources de trafic et définissez leur répartition. Le total doit faire 100%.
                      </p>
                      
                      {/* Traffic Sources Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Direct Traffic */}
                        <div className={`p-4 border rounded-lg space-y-3 ${form.watch('trafficSourceConfig.sources.direct.enabled') ? 'border-primary bg-primary/5' : ''}`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <Checkbox
                                checked={form.watch('trafficSourceConfig.sources.direct.enabled')}
                                onCheckedChange={(checked) => {
                                  const current = form.watch('trafficSourceConfig');
                                  form.setValue('trafficSourceConfig', {
                                    ...current,
                                    sources: { ...current.sources, direct: { ...current.sources.direct, enabled: !!checked } }
                                  });
                                }}
                                data-testid="checkbox-direct-traffic"
                              />
                              <div>
                                <Label className="font-semibold">Trafic Direct</Label>
                                <p className="text-xs text-muted-foreground">Visites directes sur le site</p>
                              </div>
                            </div>
                            <Badge variant="outline">{form.watch('trafficSourceConfig.sources.direct.percent')}%</Badge>
                          </div>
                          {form.watch('trafficSourceConfig.sources.direct.enabled') && (
                            <Slider
                              value={[form.watch('trafficSourceConfig.sources.direct.percent') || 20]}
                              onValueChange={([val]) => {
                                const current = form.watch('trafficSourceConfig');
                                form.setValue('trafficSourceConfig', {
                                  ...current,
                                  sources: { ...current.sources, direct: { ...current.sources.direct, percent: val } },
                                  directTrafficPercent: val
                                });
                              }}
                              min={0}
                              max={100}
                              step={5}
                              data-testid="slider-direct-traffic"
                            />
                          )}
                        </div>

                        {/* Organic Traffic */}
                        <div className={`p-4 border rounded-lg space-y-3 ${form.watch('trafficSourceConfig.sources.organic.enabled') ? 'border-primary bg-primary/5' : ''}`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <Checkbox
                                checked={form.watch('trafficSourceConfig.sources.organic.enabled')}
                                onCheckedChange={(checked) => {
                                  const current = form.watch('trafficSourceConfig');
                                  form.setValue('trafficSourceConfig', {
                                    ...current,
                                    sources: { ...current.sources, organic: { ...current.sources.organic, enabled: !!checked } }
                                  });
                                }}
                                data-testid="checkbox-organic-traffic"
                              />
                              <div>
                                <Label className="font-semibold">Recherche Organique</Label>
                                <p className="text-xs text-muted-foreground">Via Google et moteurs de recherche</p>
                              </div>
                            </div>
                            <Badge variant="outline">{form.watch('trafficSourceConfig.sources.organic.percent')}%</Badge>
                          </div>
                          {form.watch('trafficSourceConfig.sources.organic.enabled') && (
                            <Slider
                              value={[form.watch('trafficSourceConfig.sources.organic.percent') || 50]}
                              onValueChange={([val]) => {
                                const current = form.watch('trafficSourceConfig');
                                form.setValue('trafficSourceConfig', {
                                  ...current,
                                  sources: { ...current.sources, organic: { ...current.sources.organic, percent: val } },
                                  organicSearchPercent: val
                                });
                              }}
                              min={0}
                              max={100}
                              step={5}
                              data-testid="slider-organic-traffic"
                            />
                          )}
                        </div>

                        {/* Referral Traffic */}
                        <div className={`p-4 border rounded-lg space-y-3 ${form.watch('trafficSourceConfig.sources.referral.enabled') ? 'border-primary bg-primary/5' : ''}`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <Checkbox
                                checked={form.watch('trafficSourceConfig.sources.referral.enabled')}
                                onCheckedChange={(checked) => {
                                  const current = form.watch('trafficSourceConfig');
                                  form.setValue('trafficSourceConfig', {
                                    ...current,
                                    sources: { ...current.sources, referral: { ...current.sources.referral, enabled: !!checked } }
                                  });
                                }}
                                data-testid="checkbox-referral-traffic"
                              />
                              <div>
                                <Label className="font-semibold">Referral</Label>
                                <p className="text-xs text-muted-foreground">Depuis d'autres sites web</p>
                              </div>
                            </div>
                            <Badge variant="outline">{form.watch('trafficSourceConfig.sources.referral.percent')}%</Badge>
                          </div>
                          {form.watch('trafficSourceConfig.sources.referral.enabled') && (
                            <div className="space-y-3">
                              <Slider
                                value={[form.watch('trafficSourceConfig.sources.referral.percent') || 20]}
                                onValueChange={([val]) => {
                                  const current = form.watch('trafficSourceConfig');
                                  form.setValue('trafficSourceConfig', {
                                    ...current,
                                    sources: { ...current.sources, referral: { ...current.sources.referral, percent: val } }
                                  });
                                }}
                                min={0}
                                max={100}
                                step={5}
                                data-testid="slider-referral-traffic"
                              />
                              <Input
                                value={form.watch('trafficSourceConfig.sources.referral.url') || ''}
                                onChange={(e) => {
                                  const current = form.watch('trafficSourceConfig');
                                  form.setValue('trafficSourceConfig', {
                                    ...current,
                                    sources: { ...current.sources, referral: { ...current.sources.referral, url: e.target.value } }
                                  });
                                }}
                                placeholder="URL du site référent (ex: blog.example.com)"
                                data-testid="input-referral-url"
                              />
                            </div>
                          )}
                        </div>

                        {/* Social Traffic */}
                        <div className={`p-4 border rounded-lg space-y-3 ${form.watch('trafficSourceConfig.sources.social.enabled') ? 'border-primary bg-primary/5' : ''}`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <Checkbox
                                checked={form.watch('trafficSourceConfig.sources.social.enabled')}
                                onCheckedChange={(checked) => {
                                  const current = form.watch('trafficSourceConfig');
                                  form.setValue('trafficSourceConfig', {
                                    ...current,
                                    sources: { ...current.sources, social: { ...current.sources.social, enabled: !!checked } }
                                  });
                                }}
                                data-testid="checkbox-social-traffic"
                              />
                              <div>
                                <Label className="font-semibold">Social</Label>
                                <p className="text-xs text-muted-foreground">Depuis les réseaux sociaux</p>
                              </div>
                            </div>
                            <Badge variant="outline">{form.watch('trafficSourceConfig.sources.social.percent')}%</Badge>
                          </div>
                          {form.watch('trafficSourceConfig.sources.social.enabled') && (
                            <div className="space-y-3">
                              <Slider
                                value={[form.watch('trafficSourceConfig.sources.social.percent') || 10]}
                                onValueChange={([val]) => {
                                  const current = form.watch('trafficSourceConfig');
                                  form.setValue('trafficSourceConfig', {
                                    ...current,
                                    sources: { ...current.sources, social: { ...current.sources.social, percent: val } }
                                  });
                                }}
                                min={0}
                                max={100}
                                step={5}
                                data-testid="slider-social-traffic"
                              />
                              <Select
                                value={form.watch('trafficSourceConfig.sources.social.platform') || 'facebook'}
                                onValueChange={(val) => {
                                  const current = form.watch('trafficSourceConfig');
                                  form.setValue('trafficSourceConfig', {
                                    ...current,
                                    sources: { ...current.sources, social: { ...current.sources.social, platform: val } }
                                  });
                                }}
                              >
                                <SelectTrigger data-testid="select-social-platform">
                                  <SelectValue placeholder="Plateforme" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="facebook">Facebook</SelectItem>
                                  <SelectItem value="twitter">Twitter / X</SelectItem>
                                  <SelectItem value="linkedin">LinkedIn</SelectItem>
                                  <SelectItem value="instagram">Instagram</SelectItem>
                                  <SelectItem value="pinterest">Pinterest</SelectItem>
                                  <SelectItem value="youtube">YouTube</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Total percentage indicator */}
                      {(() => {
                        const sources = form.watch('trafficSourceConfig.sources');
                        const total = 
                          (sources.direct.enabled ? sources.direct.percent : 0) +
                          (sources.organic.enabled ? sources.organic.percent : 0) +
                          (sources.referral.enabled ? sources.referral.percent : 0) +
                          (sources.social.enabled ? sources.social.percent : 0);
                        return (
                          <div className={`p-3 rounded-lg flex items-center justify-between ${total === 100 ? 'bg-green-500/10 border border-green-500/30' : 'bg-yellow-500/10 border border-yellow-500/30'}`}>
                            <span className="text-sm font-medium">
                              Total des sources actives
                            </span>
                            <Badge variant={total === 100 ? 'default' : 'secondary'} className={total === 100 ? 'bg-green-600' : 'bg-yellow-600'}>
                              {total}% {total !== 100 && `(objectif: 100%)`}
                            </Badge>
                          </div>
                        );
                      })()}

                      <div className="space-y-2">
                        <Label>Liste de mots-clés</Label>
                        <div className="flex gap-2">
                          <Input
                            value={newKeyword}
                            onChange={(e) => setNewKeyword(e.target.value)}
                            placeholder="Ajouter un mot-clé"
                            onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addKeyword())}
                            data-testid="input-new-keyword"
                          />
                          <Button type="button" onClick={addKeyword} data-testid="button-add-keyword">
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                        <div className="flex flex-wrap gap-2 mt-2">
                          {(form.watch('trafficSourceConfig.keywordsList') || []).map((kw: string, idx: number) => (
                            <span key={idx} className="px-2 py-1 bg-secondary rounded-md flex items-center gap-1 text-sm">
                              {kw}
                              <button type="button" onClick={() => removeKeyword(idx)} className="text-muted-foreground hover:text-foreground">
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>

                  {/* 5. Device Targeting */}
                  <AccordionItem value="device">
                    <AccordionTrigger className="text-lg font-semibold">
                      5. Ciblage Appareil
                    </AccordionTrigger>
                    <AccordionContent className="space-y-4 pt-4">
                      <div className="grid grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <Label>Desktop (%): {form.watch('deviceTargeting.desktopPercent')}</Label>
                          <Slider
                            value={[form.watch('deviceTargeting.desktopPercent') || 60]}
                            onValueChange={([val]) => {
                              const current = form.watch('deviceTargeting');
                              form.setValue('deviceTargeting', { ...current, desktopPercent: val, mobilePercent: 100 - val });
                            }}
                            min={0}
                            max={100}
                            step={5}
                            data-testid="slider-desktop"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Mobile (%): {form.watch('deviceTargeting.mobilePercent')}</Label>
                          <Slider
                            value={[form.watch('deviceTargeting.mobilePercent') || 40]}
                            onValueChange={([val]) => {
                              const current = form.watch('deviceTargeting');
                              form.setValue('deviceTargeting', { ...current, mobilePercent: val, desktopPercent: 100 - val });
                            }}
                            min={0}
                            max={100}
                            step={5}
                            data-testid="slider-mobile"
                          />
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>

                  {/* 6. Geo-Targeting */}
                  <AccordionItem value="geo">
                    <AccordionTrigger className="text-lg font-semibold">
                      6. Ciblage Géographique
                    </AccordionTrigger>
                    <AccordionContent className="space-y-4 pt-4">
                      <div className="space-y-2">
                        <Label>Type de ciblage</Label>
                        <Select
                          value={form.watch('geoTargetingType')}
                          onValueChange={(val) => form.setValue('geoTargetingType', val)}
                        >
                          <SelectTrigger data-testid="select-geo-type">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="country">Pays</SelectItem>
                            <SelectItem value="region">Région</SelectItem>
                            <SelectItem value="city">Ville</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label>Zones ciblées</Label>
                          <Button type="button" variant="outline" size="sm" onClick={addGeoTarget} data-testid="button-add-geo">
                            <Plus className="h-4 w-4 mr-1" />
                            Ajouter
                          </Button>
                        </div>
                        <div className="space-y-2">
                          {(form.watch('geoTargets') || []).map((target: any, idx: number) => (
                            <div key={target.id} className="flex items-center gap-2 p-2 border rounded">
                              <Select
                                value={target.code}
                                onValueChange={(val) => {
                                  const current = form.watch('geoTargets') || [];
                                  const updated = [...current];
                                  const countryNames: Record<string, string> = { FR: 'France', US: 'États-Unis', GB: 'Royaume-Uni', DE: 'Allemagne', ES: 'Espagne', IT: 'Italie', CA: 'Canada', BE: 'Belgique', CH: 'Suisse' };
                                  updated[idx] = { ...target, code: val, name: countryNames[val] || val };
                                  form.setValue('geoTargets', updated);
                                }}
                              >
                                <SelectTrigger className="w-40" data-testid={`select-geo-country-${idx}`}>
                                  <SelectValue placeholder="Pays" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="FR">France</SelectItem>
                                  <SelectItem value="US">États-Unis</SelectItem>
                                  <SelectItem value="GB">Royaume-Uni</SelectItem>
                                  <SelectItem value="DE">Allemagne</SelectItem>
                                  <SelectItem value="ES">Espagne</SelectItem>
                                  <SelectItem value="IT">Italie</SelectItem>
                                  <SelectItem value="CA">Canada</SelectItem>
                                  <SelectItem value="BE">Belgique</SelectItem>
                                  <SelectItem value="CH">Suisse</SelectItem>
                                </SelectContent>
                              </Select>
                              <div className="flex-1 flex items-center gap-2">
                                <span className="text-sm text-muted-foreground w-8">{target.percent}%</span>
                                <Slider
                                  value={[target.percent || 0]}
                                  onValueChange={([val]) => {
                                    const current = form.watch('geoTargets') || [];
                                    const updated = [...current];
                                    updated[idx] = { ...target, percent: val };
                                    form.setValue('geoTargets', updated);
                                  }}
                                  min={0}
                                  max={100}
                                  step={5}
                                  className="flex-1"
                                />
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => removeGeoTarget(target.id)}
                                data-testid={`button-remove-geo-${idx}`}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>

                  {/* 7. Events */}
                  <AccordionItem value="events">
                    <AccordionTrigger className="text-lg font-semibold">
                      7. Événements
                    </AccordionTrigger>
                    <AccordionContent className="space-y-4 pt-4">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between p-4 border rounded-lg">
                          <div>
                            <Label>Pages vues avec événements de scroll</Label>
                            <p className="text-sm text-muted-foreground">Simule le défilement de page</p>
                          </div>
                          <Switch
                            checked={form.watch('pageViewsWithScrollEvents')}
                            onCheckedChange={(val) => form.setValue('pageViewsWithScrollEvents', val)}
                            data-testid="switch-scroll-events"
                          />
                        </div>
                        <div className="flex items-center justify-between p-4 border rounded-lg">
                          <div>
                            <Label>Vues avec &gt;1s sur site externe</Label>
                            <p className="text-sm text-muted-foreground">Inclut les visites sur sites externes</p>
                          </div>
                          <Switch
                            checked={form.watch('viewsWithExternalWebsite')}
                            onCheckedChange={(val) => form.setValue('viewsWithExternalWebsite', val)}
                            data-testid="switch-external-views"
                          />
                        </div>
                        <div className="flex items-center justify-between p-4 border rounded-lg">
                          <div>
                            <Label>Page vue &gt;1min avant sortie</Label>
                            <p className="text-sm text-muted-foreground">Durée minimum avant de quitter</p>
                          </div>
                          <Switch
                            checked={form.watch('pageViewedBeforeExit')}
                            onCheckedChange={(val) => form.setValue('pageViewedBeforeExit', val)}
                            data-testid="switch-page-before-exit"
                          />
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>

                  {/* 8. Advanced */}
                  <AccordionItem value="advanced">
                    <AccordionTrigger className="text-lg font-semibold">
                      8. Paramètres Avancés
                    </AccordionTrigger>
                    <AccordionContent className="space-y-4 pt-4">
                      <div className="flex items-center justify-between p-4 border rounded-lg">
                        <div>
                          <Label>Ajuster le volume selon l'heure</Label>
                          <p className="text-sm text-muted-foreground">Modifie le trafic selon l'heure de la journée</p>
                        </div>
                        <Switch
                          checked={form.watch('changeVolumeByTimeOfDay')}
                          onCheckedChange={(val) => form.setValue('changeVolumeByTimeOfDay', val)}
                          data-testid="switch-volume-by-time"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Fuseau horaire</Label>
                          <Select
                            value={form.watch('timezone')}
                            onValueChange={(val) => form.setValue('timezone', val)}
                          >
                            <SelectTrigger data-testid="select-timezone">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {timezones.map((tz) => (
                                <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>HTTP Accept-Language</Label>
                          <Input
                            value={form.watch('httpAcceptLanguage') || ''}
                            onChange={(e) => form.setValue('httpAcceptLanguage', e.target.value)}
                            placeholder="fr-FR"
                            data-testid="input-accept-language"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <Label>utm_source</Label>
                          <Input
                            value={form.watch('utmSource') || ''}
                            onChange={(e) => form.setValue('utmSource', e.target.value)}
                            placeholder="google"
                            data-testid="input-utm-source"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>utm_medium</Label>
                          <Input
                            value={form.watch('utmMedium') || ''}
                            onChange={(e) => form.setValue('utmMedium', e.target.value)}
                            placeholder="organic"
                            data-testid="input-utm-medium"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>utm_campaign</Label>
                          <Input
                            value={form.watch('utmCampaign') || ''}
                            onChange={(e) => form.setValue('utmCampaign', e.target.value)}
                            placeholder="seo_campaign"
                            data-testid="input-utm-campaign"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label>Durée de la campagne (jours)</Label>
                        <Input
                          type="number"
                          value={form.watch('campaignDuration') || 30}
                          onChange={(e) => form.setValue('campaignDuration', parseInt(e.target.value) || 30)}
                          min={1}
                          data-testid="input-campaign-duration"
                        />
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>

                <div className="flex justify-end gap-2 pt-4 border-t">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsCreatingCampaign(false);
                      setEditingCampaignId(null);
                      form.reset();
                    }}
                    data-testid="button-cancel-campaign-form"
                  >
                    Annuler
                  </Button>
                  <Button
                    type="submit"
                    disabled={createCampaignMutation.isPending || updateCampaignMutation.isPending}
                    data-testid="button-submit-campaign"
                  >
                    {(createCampaignMutation.isPending || updateCampaignMutation.isPending) && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    {editingCampaignId ? 'Sauvegarder les modifications' : 'Créer la campagne'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5" />
                    Campagnes Traffic Ciblé
                  </CardTitle>
                  <CardDescription>
                    Gérez vos campagnes de trafic SparkTraffic
                  </CardDescription>
                </div>
                <Button
                  onClick={() => setIsCreatingCampaign(true)}
                  data-testid="button-new-campaign"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Nouvelle campagne
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loadingCampaigns ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : campaigns.length === 0 ? (
                <div className="text-center py-12">
                  <Sparkles className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Aucune campagne</h3>
                  <p className="text-muted-foreground mb-4">
                    Créez votre première campagne de trafic ciblé
                  </p>
                  <Button onClick={() => setIsCreatingCampaign(true)} data-testid="button-create-first-campaign">
                    <Plus className="mr-2 h-4 w-4" />
                    Créer une campagne
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {campaigns.map((campaign: any) => (
                    <div
                      key={campaign.id}
                      className="p-4 border rounded-lg space-y-3"
                      data-testid={`campaign-${campaign.id}`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h4 className="font-semibold text-lg">{campaign.projectName}</h4>
                          <p className="text-sm text-muted-foreground">{campaign.websiteUrl}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-1 rounded text-xs font-medium ${
                              campaign.status === 'active'
                                ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'
                                : campaign.status === 'paused'
                                ? 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300'
                                : campaign.status === 'failed'
                                ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                                : 'bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300'
                            }`}
                          >
                            {campaign.status}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => loadCampaignForEditing(campaign)}
                            data-testid={`button-edit-campaign-${campaign.id}`}
                            title="Modifier la campagne"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteCampaignMutation.mutate(campaign.id)}
                            data-testid={`button-delete-campaign-${campaign.id}`}
                            title="Supprimer la campagne"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Vues/jour</p>
                          <p className="font-semibold">{campaign.pageViewsPerDay || campaign.dailyVisits || 'N/A'}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Rebond</p>
                          <p className="font-semibold">{campaign.bounceRate}%</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Desktop/Mobile</p>
                          <p className="font-semibold">
                            {campaign.deviceTargeting?.desktopPercent || 60}% / {campaign.deviceTargeting?.mobilePercent || 40}%
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Durée</p>
                          <p className="font-semibold">{campaign.campaignDuration || 30} jours</p>
                        </div>
                      </div>
                      {campaign.status === 'active' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => toggleCampaignMutation.mutate({ campaignId: campaign.id, action: 'pause' })}
                          data-testid={`button-pause-campaign-${campaign.id}`}
                        >
                          <Pause className="mr-2 h-4 w-4" />
                          Mettre en pause
                        </Button>
                      )}
                      {campaign.status === 'paused' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => toggleCampaignMutation.mutate({ campaignId: campaign.id, action: 'resume' })}
                          data-testid={`button-resume-campaign-${campaign.id}`}
                        >
                          <Play className="mr-2 h-4 w-4" />
                          Reprendre
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  if (toolType === 'backlink') {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Paramétrage Back Link Manager
          </CardTitle>
          <CardDescription>
            Configurez le système de gestion de liens entrants
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="p-6 bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800 rounded-lg">
            <div className="flex items-start gap-3">
              <ExternalLink className="h-5 w-5 text-purple-600 mt-0.5" />
              <div>
                <h4 className="font-semibold text-purple-900 dark:text-purple-100 mb-2">
                  Configuration en cours de développement
                </h4>
                <p className="text-sm text-purple-800 dark:text-purple-200">
                  Le système de gestion de backlinks sera bientôt disponible pour suivre et optimiser vos liens entrants.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return null;
}

// Outils Tab - Choose between Articles, Traffic Ciblé, and Back Link
function OutilsTab({ 
  clientId, 
  selectedTool, 
  onToolChange 
}: { 
  clientId: number;
  selectedTool: string | null;
  onToolChange: (tool: string | null) => void;
}) {

  const tools = [
    {
      id: 'articles',
      title: 'Articles',
      description: 'Générez des articles de blog optimisés SEO avec l\'IA',
      icon: FileText,
      color: 'bg-blue-500',
      available: true,
    },
    {
      id: 'traffic',
      title: 'Traffic Ciblé',
      description: 'Analysez et optimisez le trafic vers votre site',
      icon: Sparkles,
      color: 'bg-green-500',
      available: true,
    },
    {
      id: 'backlink',
      title: 'Back Link',
      description: 'Gérez et suivez vos liens entrants pour améliorer votre SEO',
      icon: ExternalLink,
      color: 'bg-purple-500',
      available: false,
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5" />
          Outils SEO
        </CardTitle>
        <CardDescription>
          Choisissez un outil pour optimiser votre stratégie de contenu
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Card
                key={tool.id}
                className={`relative cursor-pointer transition-all hover:shadow-lg border-2 ${
                  selectedTool === tool.id
                    ? 'border-primary bg-primary/5'
                    : 'border-border hover:border-primary/50'
                } ${!tool.available ? 'opacity-60' : ''}`}
                onClick={() => tool.available && onToolChange(tool.id)}
                data-testid={`card-tool-${tool.id}`}
              >
                <CardContent className="pt-6 pb-6">
                  <div className="flex flex-col items-center text-center space-y-4">
                    <div className={`${tool.color} p-4 rounded-full`}>
                      <Icon className="h-8 w-8 text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold mb-2">{tool.title}</h3>
                      <p className="text-sm text-muted-foreground">
                        {tool.description}
                      </p>
                    </div>
                    {!tool.available && (
                      <Badge variant="secondary" className="mt-2">
                        Bientôt disponible
                      </Badge>
                    )}
                    {selectedTool === tool.id && tool.available && (
                      <div className="absolute top-3 right-3">
                        <CheckCircle className="h-6 w-6 text-primary" />
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {selectedTool === 'articles' && (
          <div className="mt-8 p-6 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg">
            <h4 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-600" />
              Générateur d'Articles SEO
            </h4>
            <p className="text-sm text-muted-foreground mb-4">
              Utilisez les onglets "Mots-clés", "Idées" et "Articles" pour gérer votre workflow de génération de contenu :
            </p>
            <ul className="space-y-2 text-sm">
              <li className="flex items-start gap-2">
                <CheckCircle className="h-4 w-4 text-blue-600 mt-0.5" />
                <span><strong>Mots-clés</strong> : Ajoutez vos mots-clés cibles</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="h-4 w-4 text-blue-600 mt-0.5" />
                <span><strong>Idées</strong> : Générez des idées d'articles avec l'IA</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="h-4 w-4 text-blue-600 mt-0.5" />
                <span><strong>Articles</strong> : Créez des articles complets optimisés SEO</span>
              </li>
            </ul>
          </div>
        )}

        {selectedTool === 'traffic' && (
          <div className="mt-8 p-6 bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded-lg">
            <h4 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-green-600" />
              Analyse de Traffic Ciblé
            </h4>
            <p className="text-sm text-muted-foreground">
              Cet outil sera bientôt disponible pour vous aider à analyser et optimiser le trafic vers votre site web.
            </p>
          </div>
        )}

        {selectedTool === 'backlink' && (
          <div className="mt-8 p-6 bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800 rounded-lg">
            <h4 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <ExternalLink className="h-5 w-5 text-purple-600" />
              Gestion de Back Links
            </h4>
            <p className="text-sm text-muted-foreground">
              Cet outil sera bientôt disponible pour gérer et suivre vos liens entrants afin d'améliorer votre référencement.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function SeoContent() {
  const { toast } = useToast();
  const [selectedClient, setSelectedClient] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState("actions");
  const [selectedTool, setSelectedTool] = useState<string | null>('articles'); // Default to 'articles'

  // Fetch clients
  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  // Fetch all published articles (for calendar view)
  const { data: allArticles = [] } = useQuery<any[]>({
    queryKey: ["/api/seo/articles/all"],
  });

  // Fetch keywords for selected client
  const { data: keywords = [] } = useQuery<Keyword[]>({
    queryKey: [`/api/seo/keywords/client/${selectedClient}`],
    enabled: !!selectedClient,
  });

  // Fetch ideas for selected client
  const { data: ideas = [] } = useQuery<any[]>({
    queryKey: [`/api/seo/ideas/client/${selectedClient}`],
    enabled: !!selectedClient,
  });

  // Fetch articles for selected client
  const { data: articles = [] } = useQuery<any[]>({
    queryKey: [`/api/seo/articles/client/${selectedClient}`],
    enabled: !!selectedClient,
  });

  // Fetch WordPress credentials
  const { data: wpCredentials } = useQuery<WordpressCredential>({
    queryKey: [`/api/seo/wordpress-credentials/${selectedClient}`],
    enabled: !!selectedClient,
  });

  // Fetch client SEO context
  const { data: clientContext } = useQuery<{ seoContext: string }>({
    queryKey: [`/api/seo/client-context/${selectedClient}`],
    enabled: !!selectedClient,
  });

  // Get selected client details
  const selectedClientData = clients.find(c => c.id === selectedClient);

  return (
    <div className="flex-1 overflow-auto p-8">
      <div className="max-w-7xl mx-auto">
        <SeoActionsTab />
      </div>
    </div>
  );
}

// Keywords Tab Component
function KeywordsTab({ clientId, keywords }: { clientId: number; keywords: Keyword[] }) {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [newKeyword, setNewKeyword] = useState("");
  const [notes, setNotes] = useState("");

  const addKeywordMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest("POST", `/api/seo/keywords`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/seo/keywords/client/${clientId}`] });
      toast({ title: "Mot-clé ajouté avec succès" });
      setIsOpen(false);
      setNewKeyword("");
      setNotes("");
    },
    onError: () => {
      toast({ title: "Erreur lors de l'ajout du mot-clé", variant: "destructive" });
    },
  });

  const deleteKeywordMutation = useMutation({
    mutationFn: async (keywordId: number) => {
      return await apiRequest("DELETE", `/api/seo/keywords/${keywordId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/seo/keywords/client/${clientId}`] });
      toast({ title: "Mot-clé supprimé" });
    },
  });

  const handleAddKeyword = () => {
    if (!newKeyword.trim()) return;
    
    addKeywordMutation.mutate({
      clientId,
      keyword: newKeyword.trim(),
      notes: notes.trim() || null,
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
          <div>
            <CardTitle>Mots-clés SEO</CardTitle>
            <CardDescription>Gérez les mots-clés pour générer du contenu</CardDescription>
          </div>
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-keyword">
                <Plus className="h-4 w-4 mr-2" />
                Ajouter un mot-clé
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nouveau mot-clé</DialogTitle>
                <DialogDescription>Ajoutez un mot-clé pour générer des idées d'articles</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <Label>Mot-clé principal</Label>
                  <Input
                    value={newKeyword}
                    onChange={(e) => setNewKeyword(e.target.value)}
                    placeholder="Ex: marketing digital"
                    data-testid="input-keyword"
                  />
                </div>
                <div>
                  <Label>Notes (optionnel)</Label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Contexte, objectifs..."
                    data-testid="textarea-notes"
                  />
                </div>
                <Button
                  onClick={handleAddKeyword}
                  disabled={addKeywordMutation.isPending}
                  className="w-full"
                  data-testid="button-save-keyword"
                >
                  {addKeywordMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Ajouter
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {keywords.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              Aucun mot-clé. Ajoutez-en un pour commencer.
            </div>
          ) : (
            keywords.map((keyword) => (
              <div
                key={keyword.id}
                className="flex justify-between items-center p-4 border rounded-lg"
                data-testid={`keyword-${keyword.id}`}
              >
                <div className="flex-1">
                  <div className="font-medium">{keyword.keyword}</div>
                  {keyword.notes && (
                    <div className="text-sm text-muted-foreground mt-1">{keyword.notes}</div>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => deleteKeywordMutation.mutate(keyword.id)}
                  data-testid={`button-delete-keyword-${keyword.id}`}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// Ideas Tab Component
function IdeasTab({ clientId, ideas, keywords }: { clientId: number; ideas: any[]; keywords: Keyword[] }) {
  const { toast } = useToast();
  const [selectedKeyword, setSelectedKeyword] = useState<number | null>(null);

  const generateIdeasMutation = useMutation({
    mutationFn: async (keywordId: number) => {
      return await apiRequest("POST", `/api/seo/ideas/generate/${keywordId}`, { numberOfIdeas: 5 });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/seo/ideas/client/${clientId}`] });
      toast({ title: "Idées générées avec succès!" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la génération", variant: "destructive" });
    },
  });

  const sendValidationMutation = useMutation({
    mutationFn: async (ideaId: number) => {
      return await apiRequest("POST", `/api/seo/ideas/${ideaId}/send-validation`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/seo/ideas/client/${clientId}`] });
      toast({ title: "Email de validation envoyé au client" });
    },
    onError: () => {
      toast({ title: "Erreur lors de l'envoi de l'email", variant: "destructive" });
    },
  });

  const approveDirectMutation = useMutation({
    mutationFn: async (ideaId: number) => {
      return await apiRequest("POST", `/api/seo/ideas/${ideaId}/approve-direct`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/seo/ideas/client/${clientId}`] });
      toast({ 
        title: "Article en cours de génération...", 
        description: "L'IA génère votre article complet. Cela peut prendre 30-60 secondes." 
      });
      
      // Poll for article completion every 5 seconds for up to 2 minutes
      let pollCount = 0;
      const maxPolls = 24; // 2 minutes max
      const pollInterval = setInterval(async () => {
        pollCount++;
        queryClient.invalidateQueries({ queryKey: [`/api/seo/articles/client/${clientId}`] });
        
        if (pollCount >= maxPolls) {
          clearInterval(pollInterval);
          toast({ 
            title: "L'article prend plus de temps que prévu", 
            description: "Rafraîchissez l'onglet Articles dans quelques instants.",
            variant: "default"
          });
        }
      }, 5000);
      
      // Clear interval after 2 minutes
      setTimeout(() => clearInterval(pollInterval), 120000);
    },
    onError: () => {
      toast({ title: "Erreur lors de la validation", variant: "destructive" });
    },
  });

  const deleteIdeaMutation = useMutation({
    mutationFn: async (ideaId: number) => {
      return await apiRequest("DELETE", `/api/seo/ideas/${ideaId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/seo/ideas/client/${clientId}`] });
      toast({ title: "Idée supprimée avec succès!" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la suppression", variant: "destructive" });
    },
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
          <div>
            <CardTitle>Idées d'articles</CardTitle>
            <CardDescription>Générez des idées d'articles avec l'IA</CardDescription>
          </div>
          <div className="flex gap-2">
            <Select
              value={selectedKeyword?.toString() || ""}
              onValueChange={(value) => setSelectedKeyword(parseInt(value))}
            >
              <SelectTrigger className="w-[200px]" data-testid="select-keyword-for-ideas">
                <SelectValue placeholder="Choisir un mot-clé..." />
              </SelectTrigger>
              <SelectContent>
                {keywords.map((keyword) => (
                  <SelectItem key={keyword.id} value={keyword.id.toString()}>
                    {keyword.keyword}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={() => selectedKeyword && generateIdeasMutation.mutate(selectedKeyword)}
              disabled={!selectedKeyword || generateIdeasMutation.isPending}
              data-testid="button-generate-ideas"
            >
              {generateIdeasMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 mr-2" />
              )}
              Générer des idées
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {ideas.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              Aucune idée. Générez-en à partir d'un mot-clé.
            </div>
          ) : (
            ideas.map((item) => {
              const idea = item.idea;
              const keyword = item.keyword;
              return (
                <div key={idea.id} className="border rounded-lg p-4" data-testid={`idea-${idea.id}`}>
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex-1">
                      <div className="font-medium text-lg">{idea.title}</div>
                      <div className="text-sm text-muted-foreground mt-1">
                        Mot-clé: {keyword?.keyword}
                      </div>
                    </div>
                    <Badge
                      variant={idea.status === "approved" ? "default" : "secondary"}
                      data-testid={`status-${idea.id}`}
                    >
                      {idea.status === "draft" && "Brouillon"}
                      {idea.status === "sent" && "Envoyé"}
                      {idea.status === "approved" && "Approuvé"}
                      {idea.status === "rejected" && "Refusé"}
                    </Badge>
                  </div>
                  <div className="text-sm whitespace-pre-line text-muted-foreground mb-3">
                    {idea.outline}
                  </div>
                  {idea.status === "draft" && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => sendValidationMutation.mutate(idea.id)}
                        disabled={sendValidationMutation.isPending}
                        data-testid={`button-send-validation-${idea.id}`}
                      >
                        <Send className="h-4 w-4 mr-2" />
                        Envoyer au client
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => approveDirectMutation.mutate(idea.id)}
                        disabled={approveDirectMutation.isPending}
                        data-testid={`button-approve-direct-${idea.id}`}
                      >
                        {approveDirectMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Check className="h-4 w-4 mr-2" />
                        )}
                        Valider directement
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => deleteIdeaMutation.mutate(idea.id)}
                        disabled={deleteIdeaMutation.isPending}
                        data-testid={`button-delete-idea-${idea.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  )}
                  {idea.status !== "draft" && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => deleteIdeaMutation.mutate(idea.id)}
                        disabled={deleteIdeaMutation.isPending}
                        data-testid={`button-delete-idea-${idea.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// Articles Tab Component
function ArticlesTab({ clientId, articles }: { clientId: number; articles: any[] }) {
  const { toast } = useToast();
  const [editingArticle, setEditingArticle] = useState<any>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editMetaTitle, setEditMetaTitle] = useState("");
  const [editMetaDescription, setEditMetaDescription] = useState("");
  const [editContent, setEditContent] = useState("");
  const [publishingArticle, setPublishingArticle] = useState<any>(null);
  const [acfValues, setAcfValues] = useState<Record<string, any>>({});

  // Fetch ACF field mappings for this client
  const { data: acfMappings = [] } = useQuery<any[]>({
    queryKey: [`/api/seo/acf-field-mappings/${clientId}`],
    enabled: !!clientId,
  });

  // Fetch ordered ACF fields for display
  const { data: orderedAcfFields } = useQuery<{ fields: Array<{ key: string; name: string; label: string; type: string; order: number }> }>({
    queryKey: [`/api/seo/acf-fields-ordered/${clientId}`],
    enabled: !!clientId,
  });

  const publishMutation = useMutation({
    mutationFn: async (data: { articleId: number; acfValues?: Record<string, any> }) => {
      return await apiRequest("POST", `/api/seo/articles/${data.articleId}/publish`, {
        acfValues: data.acfValues,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/seo/articles/client/${clientId}`] });
      toast({ title: "Article publié sur WordPress!" });
      setPublishingArticle(null);
      setAcfValues({});
    },
    onError: (error: any) => {
      toast({ title: error?.message || "Erreur lors de la publication", variant: "destructive" });
    },
  });

  const openPublishModal = (article: any) => {
    setPublishingArticle(article);
    
    // Use pre-filled ACF values from article if they exist (generated with mapping)
    if (article.acfValues && Object.keys(article.acfValues).length > 0) {
      setAcfValues(article.acfValues);
    } else {
      // Fallback: Pre-fill ACF values based on mappings (for old articles)
      const prefilledValues: Record<string, any> = {};
      acfMappings.forEach((mapping: any) => {
        if (mapping.articleField === 'title') {
          prefilledValues[mapping.acfFieldKey] = article.title;
        } else if (mapping.articleField === 'metaTitle') {
          prefilledValues[mapping.acfFieldKey] = article.metaTitle;
        } else if (mapping.articleField === 'metaDescription') {
          prefilledValues[mapping.acfFieldKey] = article.metaDescription;
        } else if (mapping.articleField === 'content') {
          prefilledValues[mapping.acfFieldKey] = article.content;
        }
      });
      
      setAcfValues(prefilledValues);
    }
  };

  const confirmPublish = () => {
    if (!publishingArticle) return;

    publishMutation.mutate({
      articleId: publishingArticle.id,
      acfValues: Object.keys(acfValues).length > 0 ? acfValues : undefined,
    });
  };

  const updateMutation = useMutation({
    mutationFn: async (data: { id: number; title: string; metaTitle: string; metaDescription: string; content: string }) => {
      return await apiRequest("PATCH", `/api/seo/articles/${data.id}`, {
        title: data.title,
        metaTitle: data.metaTitle,
        metaDescription: data.metaDescription,
        content: data.content,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/seo/articles/client/${clientId}`] });
      toast({ title: "Article modifié avec succès!" });
      setEditingArticle(null);
    },
    onError: () => {
      toast({ title: "Erreur lors de la modification", variant: "destructive" });
    },
  });

  const deleteArticleMutation = useMutation({
    mutationFn: async (articleId: number) => {
      return await apiRequest("DELETE", `/api/seo/articles/${articleId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/seo/articles/client/${clientId}`] });
      toast({ title: "Article supprimé avec succès!" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la suppression", variant: "destructive" });
    },
  });

  const regenerateAcfMutation = useMutation({
    mutationFn: async (articleId: number) => {
      return await apiRequest("POST", `/api/seo/articles/${articleId}/regenerate-acf`);
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: [`/api/seo/articles/client/${clientId}`] });
      toast({ 
        title: `Champs ACF régénérés (${data.acfFieldsCount} champs)`,
        description: "Vous pouvez maintenant publier l'article avec les champs ACF"
      });
    },
    onError: (error: any) => {
      toast({ 
        title: error?.message || "Erreur lors de la régénération des champs ACF", 
        variant: "destructive" 
      });
    },
  });

  const openEditModal = (article: any) => {
    setEditingArticle(article);
    setEditTitle(article.title);
    setEditMetaTitle(article.metaTitle);
    setEditMetaDescription(article.metaDescription);
    setEditContent(article.content);
  };

  const saveChanges = () => {
    if (!editingArticle) return;
    updateMutation.mutate({
      id: editingArticle.id,
      title: editTitle,
      metaTitle: editMetaTitle,
      metaDescription: editMetaDescription,
      content: editContent,
    });
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "proposed":
        return <Clock className="h-4 w-4" />;
      case "validated":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "published":
        return <CheckCircle className="h-4 w-4 text-blue-500" />;
      case "rejected":
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <FileText className="h-4 w-4" />;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "proposed":
        return "Proposé";
      case "validated":
        return "Validé";
      case "published":
        return "Publié";
      case "rejected":
        return "Refusé";
      default:
        return status;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Articles générés</CardTitle>
        <CardDescription>Articles complets optimisés SEO</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {articles.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              Aucun article généré
            </div>
          ) : (
            articles.map((item) => {
              const article = item.article;
              const keyword = item.keyword;
              return (
                <div
                  key={article.id}
                  className="border rounded-lg p-4"
                  data-testid={`article-${article.id}`}
                >
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex-1">
                      <div className="font-medium text-lg">{article.title}</div>
                      <div className="text-sm text-muted-foreground mt-1">
                        Mot-clé: {keyword?.keyword}
                      </div>
                      <div className="text-sm text-muted-foreground mt-1">
                        Meta: {article.metaTitle}
                      </div>
                    </div>
                    <Badge variant="outline" className="flex items-center gap-1">
                      {getStatusIcon(article.status)}
                      {getStatusLabel(article.status)}
                    </Badge>
                  </div>
                  {article.imageUrl && (
                    <img
                      src={article.imageUrl}
                      alt={article.title}
                      className="w-full h-48 object-cover rounded-lg mb-3"
                    />
                  )}
                  <div className="flex gap-2 flex-wrap">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditModal(article)}
                      data-testid={`button-edit-${article.id}`}
                    >
                      <Edit className="h-4 w-4 mr-2" />
                      Voir/Éditer
                    </Button>
                    {article.status === "validated" && !article.acfValues && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => regenerateAcfMutation.mutate(article.id)}
                        disabled={regenerateAcfMutation.isPending}
                        data-testid={`button-regenerate-acf-${article.id}`}
                      >
                        {regenerateAcfMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <RefreshCw className="h-4 w-4 mr-2" />
                        )}
                        Régénérer ACF
                      </Button>
                    )}
                    {article.status === "validated" && (
                      <Button
                        size="sm"
                        onClick={() => openPublishModal(article)}
                        disabled={publishMutation.isPending}
                        data-testid={`button-publish-${article.id}`}
                      >
                        <ExternalLink className="h-4 w-4 mr-2" />
                        Publier sur WordPress
                      </Button>
                    )}
                    {article.wordpressUrl && (
                      <Button
                        size="sm"
                        variant="outline"
                        asChild
                        data-testid={`link-wordpress-${article.id}`}
                      >
                        <a href={article.wordpressUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-4 w-4 mr-2" />
                          Voir sur WordPress
                        </a>
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteArticleMutation.mutate(article.id)}
                      disabled={deleteArticleMutation.isPending}
                      data-testid={`button-delete-article-${article.id}`}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </CardContent>

      {/* Edit Article Modal */}
      <Dialog open={!!editingArticle} onOpenChange={(open) => !open && setEditingArticle(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Éditer l'article</DialogTitle>
            <DialogDescription>
              Modifiez le contenu de votre article SEO
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="edit-title">Titre de l'article</Label>
              <Input
                id="edit-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="Titre principal"
                data-testid="input-edit-title"
              />
            </div>

            <div>
              <Label htmlFor="edit-meta-title">Meta Titre (SEO)</Label>
              <Input
                id="edit-meta-title"
                value={editMetaTitle}
                onChange={(e) => setEditMetaTitle(e.target.value)}
                placeholder="Meta titre pour les moteurs de recherche"
                data-testid="input-edit-meta-title"
              />
            </div>

            <div>
              <Label htmlFor="edit-meta-description">Meta Description (SEO)</Label>
              <Textarea
                id="edit-meta-description"
                value={editMetaDescription}
                onChange={(e) => setEditMetaDescription(e.target.value)}
                placeholder="Meta description pour les moteurs de recherche"
                rows={3}
                data-testid="input-edit-meta-description"
              />
            </div>

            <div>
              <Label htmlFor="edit-content">Contenu HTML</Label>
              <Textarea
                id="edit-content"
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                placeholder="Contenu complet de l'article en HTML"
                rows={20}
                className="font-mono text-sm"
                data-testid="input-edit-content"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setEditingArticle(null)}
                data-testid="button-cancel-edit"
              >
                Annuler
              </Button>
              <Button
                onClick={saveChanges}
                disabled={updateMutation.isPending}
                data-testid="button-save-article"
              >
                {updateMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                Enregistrer
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Publish Modal with ACF Fields */}
      <Dialog open={!!publishingArticle} onOpenChange={(open) => !open && setPublishingArticle(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Publier sur WordPress</DialogTitle>
            <DialogDescription>
              Les champs ACF sont automatiquement remplis avec les données de l'article
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            {Object.keys(acfValues).length > 0 ? (
              <div className="space-y-4">
                <h4 className="text-sm font-semibold">Champs ACF pré-remplis ({Object.keys(acfValues).length} champs)</h4>
                {/* Display fields in order from ACF config */}
                {orderedAcfFields?.fields
                  ?.filter(field => field.name in acfValues)
                  .map((field) => {
                    const fieldValue = acfValues[field.name];
                    return (
                      <div key={field.name} className="space-y-2">
                        <Label htmlFor={`acf-${field.name}`} className="flex items-center gap-2">
                          <span className="font-medium">{field.label}</span>
                          <span className="text-xs text-muted-foreground">({field.name})</span>
                        </Label>
                        {String(fieldValue || "").length > 200 ? (
                          <Textarea
                            id={`acf-${field.name}`}
                            value={String(fieldValue) || ""}
                            onChange={(e) => setAcfValues({ ...acfValues, [field.name]: e.target.value })}
                            rows={6}
                            className="font-mono text-sm"
                            data-testid={`input-acf-${field.name}`}
                          />
                        ) : (
                          <Input
                            id={`acf-${field.name}`}
                            value={String(fieldValue) || ""}
                            onChange={(e) => setAcfValues({ ...acfValues, [field.name]: e.target.value })}
                            data-testid={`input-acf-${field.name}`}
                          />
                        )}
                      </div>
                    );
                  })}
                {/* Show any fields not in ordered list (fallback for old data) */}
                {Object.entries(acfValues)
                  .filter(([key]) => !orderedAcfFields?.fields?.some(f => f.name === key))
                  .map(([fieldKey, fieldValue]) => (
                    <div key={fieldKey} className="space-y-2">
                      <Label htmlFor={`acf-${fieldKey}`}>
                        {fieldKey}
                      </Label>
                      {String(fieldValue || "").length > 200 ? (
                        <Textarea
                          id={`acf-${fieldKey}`}
                          value={String(fieldValue) || ""}
                          onChange={(e) => setAcfValues({ ...acfValues, [fieldKey]: e.target.value })}
                          rows={6}
                          className="font-mono text-sm"
                          data-testid={`input-acf-${fieldKey}`}
                        />
                      ) : (
                        <Input
                          id={`acf-${fieldKey}`}
                          value={String(fieldValue) || ""}
                          onChange={(e) => setAcfValues({ ...acfValues, [fieldKey]: e.target.value })}
                          data-testid={`input-acf-${fieldKey}`}
                        />
                      )}
                    </div>
                  ))}
              </div>
            ) : (
              <div className="p-4 bg-muted/50 rounded-lg border-2 border-dashed">
                <p className="text-sm text-muted-foreground text-center">
                  Aucun champ ACF pré-rempli pour cet article. <br />
                  L'article sera publié avec le titre et la description standards.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button
                variant="outline"
                onClick={() => setPublishingArticle(null)}
                data-testid="button-cancel-publish"
              >
                Annuler
              </Button>
              <Button
                onClick={confirmPublish}
                disabled={publishMutation.isPending}
                data-testid="button-confirm-publish"
              >
                {publishMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <ExternalLink className="h-4 w-4 mr-2" />
                )}
                Publier maintenant
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

// Context Tab - Manage client SEO context for better content generation
function ContextTab({ clientId, seoContext }: { clientId: number; seoContext?: string }) {
  const { toast } = useToast();
  const [context, setContext] = useState(seoContext || "");

  const saveMutation = useMutation({
    mutationFn: async (contextData: string) => {
      return await apiRequest("PATCH", `/api/seo/client-context/${clientId}`, { seoContext: contextData });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/seo/client-context/${clientId}`] });
      toast({ title: "Contexte SEO enregistré" });
    },
    onError: () => {
      toast({ title: "Erreur lors de l'enregistrement", variant: "destructive" });
    },
  });

  const handleSave = () => {
    saveMutation.mutate(context);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Contexte du client
        </CardTitle>
        <CardDescription>
          Fournissez des informations contextuelles sur le client pour améliorer la génération d'idées et d'articles par l'IA
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label>Informations contextuelles</Label>
          <Textarea
            value={context}
            onChange={(e) => setContext(e.target.value)}
            placeholder="Décrivez le secteur d'activité du client, ses objectifs, son audience cible, le ton souhaité pour les articles, etc.&#10;&#10;Exemple:&#10;- Secteur : Conseil en transformation digitale&#10;- Audience : PME et ETI françaises&#10;- Objectif : Générer des leads qualifiés via du contenu éducatif&#10;- Ton : Professionnel mais accessible, pédagogique&#10;- Expertise : Cloud, cybersécurité, data"
            className="min-h-[300px] resize-y"
            data-testid="textarea-seo-context"
          />
          <p className="text-xs text-muted-foreground mt-2">
            Plus vous donnez d'informations précises, meilleurs seront les résultats générés par l'IA.
          </p>
        </div>
        <Button
          onClick={handleSave}
          disabled={saveMutation.isPending}
          data-testid="button-save-context"
        >
          {saveMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          <Save className="h-4 w-4 mr-2" />
          Enregistrer le contexte
        </Button>
      </CardContent>
    </Card>
  );
}

// ACF Field Mapping Tab - Configure mapping between article fields and ACF fields
function AcfMappingTab({ clientId }: { clientId: number }) {
  const { toast } = useToast();
  
  // Available article fields that can be mapped
  const availableArticleFields = [
    { key: 'title', label: 'Titre de l\'article' },
    { key: 'metaTitle', label: 'Meta Title (SEO)' },
    { key: 'metaDescription', label: 'Meta Description' },
    { key: 'content', label: 'Contenu' },
  ];

  // Fetch ACF configuration to get available fields
  const { data: acfConfig } = useQuery<{ fields: any }>({
    queryKey: [`/api/seo/acf-config/${clientId}`],
    enabled: !!clientId,
  });

  // Fetch existing mappings
  const { data: mappings = [], refetch: refetchMappings } = useQuery<any[]>({
    queryKey: [`/api/seo/acf-field-mappings/${clientId}`],
    enabled: !!clientId,
  });

  // Extract ACF fields from config (flatten all fields from all groups)
  const acfFields: Array<{ key: string; label: string; name: string; type: string; group?: string }> = [];
  let currentGroup = '';
  
  if (acfConfig?.fields) {
    // Handle both array format and single group format
    const fieldsArray = Array.isArray(acfConfig.fields) ? acfConfig.fields : [acfConfig.fields];
    
    fieldsArray.forEach((group: any) => {
      currentGroup = group.title || group.label || 'Champs';
      if (group.fields && Array.isArray(group.fields)) {
        group.fields.forEach((field: any) => {
          // Skip tab fields as they're just for organization
          if (field.type !== 'tab') {
            acfFields.push({ 
              key: field.key, 
              label: field.label,
              name: field.name,
              type: field.type,
              group: currentGroup
            });
          }
        });
      }
    });
  }

  // Get mapping for a specific ACF field
  const getMappingForAcfField = (acfFieldKey: string) => {
    return mappings.find((m: any) => m.acfFieldKey === acfFieldKey);
  };

  // Auto-suggest article field based on ACF field label and type
  const suggestMappingForAcfField = (acfFieldLabel: string, acfFieldType: string): { key: string; label: string } | null => {
    const normalizeText = (text: string) => 
      text.toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "") // Remove accents
        .replace(/[^a-z0-9]/g, '');

    const normalizedLabel = normalizeText(acfFieldLabel);

    // Suggestions: if ACF field name/label contains these keywords, suggest this article field
    const suggestions: Record<string, string[]> = {
      title: ['titre', 'title', 'h1', 'headline', 'heading', 'article'],
      metaTitle: ['metatitle', 'titreseo', 'seotitle', 'titre_seo', 'seo_title'],
      metaDescription: ['metadescription', 'resumeseo', 'description', 'resume', 'meta_desc', 'excerpt'],
      content: ['contenu', 'content', 'texte', 'paragraphe', 'body', 'wysiwyg', 'editor', 'html']
    };

    for (const [articleFieldKey, keywords] of Object.entries(suggestions)) {
      if (keywords.some(kw => normalizedLabel.includes(kw))) {
        const articleField = availableArticleFields.find(f => f.key === articleFieldKey);
        if (articleField) {
          return { key: articleFieldKey, label: articleField.label };
        }
      }
    }
    
    return null;
  };

  const saveMappingMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest("POST", `/api/seo/acf-field-mappings`, data);
    },
    onSuccess: () => {
      refetchMappings();
      toast({ title: "Mapping ACF enregistré" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la sauvegarde du mapping", variant: "destructive" });
    },
  });

  const deleteMappingMutation = useMutation({
    mutationFn: async (mappingId: number) => {
      return await apiRequest("DELETE", `/api/seo/acf-field-mappings/${mappingId}`);
    },
    onSuccess: () => {
      refetchMappings();
      toast({ title: "Mapping supprimé" });
    },
  });

  const handleSaveMapping = (acfFieldKey: string, acfFieldLabel: string, articleField: string) => {
    if (!articleField) {
      // If no article field selected, we'll just delete the mapping
      const existingMapping = getMappingForAcfField(acfFieldKey);
      if (existingMapping) {
        handleDeleteMapping(existingMapping.id);
      }
      return;
    }

    saveMappingMutation.mutate({
      clientId,
      articleField,
      acfFieldKey,
      acfFieldLabel,
    });
  };

  const handleDeleteMapping = (mappingId: number) => {
    deleteMappingMutation.mutate(mappingId);
  };

  // Apply auto-suggestions for all unmapped ACF fields
  const applyAutoSuggestionsMutation = useMutation({
    mutationFn: async () => {
      const suggestionsToSave = [];
      
      for (const acfField of acfFields) {
        const existingMapping = getMappingForAcfField(acfField.key);
        if (!existingMapping) {
          const suggestion = suggestMappingForAcfField(acfField.label, acfField.type);
          if (suggestion) {
            suggestionsToSave.push({
              clientId,
              articleField: suggestion.key,
              acfFieldKey: acfField.key,
              acfFieldLabel: acfField.label,
            });
          }
        }
      }

      // Save all suggestions
      for (const mapping of suggestionsToSave) {
        await apiRequest("POST", `/api/seo/acf-field-mappings`, mapping);
      }

      return suggestionsToSave.length;
    },
    onSuccess: (count) => {
      refetchMappings();
      toast({ 
        title: count > 0 
          ? `${count} mapping${count > 1 ? 's' : ''} automatique${count > 1 ? 's' : ''} appliqué${count > 1 ? 's' : ''}`
          : "Aucune suggestion disponible"
      });
    },
    onError: () => {
      toast({ title: "Erreur lors de l'application des suggestions", variant: "destructive" });
    },
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Mapping ACF - Configuration des champs personnalisés
            </CardTitle>
            <CardDescription>
              Configurez la correspondance entre les champs de l'article et les champs ACF de WordPress. Cela permet une publication automatique avec les bons champs personnalisés.
            </CardDescription>
          </div>
          {acfFields.length > 0 && (
            <Button
              onClick={() => applyAutoSuggestionsMutation.mutate()}
              disabled={applyAutoSuggestionsMutation.isPending}
              variant="outline"
              data-testid="button-auto-suggest"
            >
              {applyAutoSuggestionsMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              <Sparkles className="h-4 w-4 mr-2" />
              Suggestions automatiques
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {!acfConfig?.fields ? (
          <div className="p-8 bg-muted/50 rounded-lg border-2 border-dashed text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-semibold mb-2">Aucune configuration ACF</h3>
            <p className="text-muted-foreground mb-4">
              Vous devez d'abord importer un fichier JSON ACF dans l'onglet WordPress pour configurer les mappings.
            </p>
          </div>
        ) : acfFields.length === 0 ? (
          <div className="p-8 bg-muted/50 rounded-lg border-2 border-dashed text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-semibold mb-2">Aucun champ ACF trouvé</h3>
            <p className="text-muted-foreground">
              La configuration ACF ne contient aucun champ. Vérifiez le fichier JSON importé.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-4 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg">
              <h4 className="text-sm font-semibold text-blue-900 dark:text-blue-100 mb-2">
                 Comment ça fonctionne ?
              </h4>
              <p className="text-xs text-blue-800 dark:text-blue-200">
                Pour chaque champ ACF du fichier WordPress, sélectionnez le champ d'article correspondant. Lors de la publication, les données seront automatiquement envoyées dans les bons champs personnalisés ACF.
              </p>
            </div>

            {acfFields.map((acfField) => {
              const currentMapping = getMappingForAcfField(acfField.key);
              const suggestion = !currentMapping ? suggestMappingForAcfField(acfField.label, acfField.type) : null;

              return (
                <Card key={acfField.key} className="border">
                  <CardContent className="pt-6">
                    <div className="space-y-3">
                      <div>
                        <h4 className="font-semibold text-sm">{acfField.label}</h4>
                        <div className="flex gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">
                            {acfField.type}
                          </Badge>
                          {acfField.group && (
                            <Badge variant="secondary" className="text-xs">
                              {acfField.group}
                            </Badge>
                          )}
                        </div>
                      </div>
                      
                      {suggestion && !currentMapping && (
                        <div className="p-3 bg-yellow-50 dark:bg-yellow-950/20 border border-yellow-200 dark:border-yellow-800 rounded flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-yellow-600 flex-shrink-0" />
                          <span className="text-sm text-yellow-800 dark:text-yellow-200 flex-1">
                            Suggéré : <strong>{suggestion.label}</strong>
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleSaveMapping(acfField.key, acfField.label, suggestion.key)}
                            data-testid={`button-apply-suggestion-${acfField.key}`}
                          >
                            Appliquer
                          </Button>
                        </div>
                      )}
                      
                      <div className="flex items-center gap-2">
                        <Label className="text-sm whitespace-nowrap">Champ article :</Label>
                        <Select
                          value={currentMapping?.articleField || ""}
                          onValueChange={(value) => {
                            handleSaveMapping(acfField.key, acfField.label, value);
                          }}
                        >
                          <SelectTrigger className="flex-1" data-testid={`select-article-field-${acfField.key}`}>
                            <SelectValue placeholder="Sélectionner un champ..." />
                          </SelectTrigger>
                          <SelectContent>
                            {availableArticleFields.map((field) => (
                              <SelectItem key={field.key} value={field.key}>
                                <div className="flex items-center gap-2">
                                  <span>{field.label}</span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {currentMapping && (
                        <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded">
                          <CheckCircle className="h-4 w-4 text-green-600" />
                          <span className="text-sm text-green-800 dark:text-green-200 flex-1">
                            ✓ Mappé vers <strong>{availableArticleFields.find(f => f.key === currentMapping.articleField)?.label}</strong>
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteMapping(currentMapping.id)}
                            data-testid={`button-delete-mapping-${acfField.key}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// WordPress Configuration Tab
function WordPressTab({ clientId, credentials }: { clientId: number; credentials?: WordpressCredential }) {
  const { toast } = useToast();
  const [siteUrl, setSiteUrl] = useState(credentials?.siteUrl || "");
  const [username, setUsername] = useState(credentials?.username || "");
  const [applicationPassword, setApplicationPassword] = useState(credentials?.applicationPassword || "");
  const [acfFields, setAcfFields] = useState<any>(null);

  // Fetch ACF configuration
  const { data: acfConfig } = useQuery<{ fields: any }>({
    queryKey: [`/api/seo/acf-config/${clientId}`],
    enabled: !!clientId,
  });

  useEffect(() => {
    if (acfConfig?.fields) {
      setAcfFields(acfConfig.fields);
    }
  }, [acfConfig]);

  const saveMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest("POST", `/api/seo/wordpress-credentials`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/seo/wordpress-credentials/${clientId}`] });
      toast({ title: "Identifiants WordPress enregistrés" });
    },
    onError: () => {
      toast({ title: "Erreur lors de l'enregistrement", variant: "destructive" });
    },
  });

  const saveAcfMutation = useMutation({
    mutationFn: async (fields: any) => {
      const res = await apiRequest("POST", `/api/seo/acf-config/${clientId}`, { fields });
      return res.json();
    },
    onSuccess: (data: { success: boolean; message?: string; mappingsCleared?: number }) => {
      queryClient.invalidateQueries({ queryKey: [`/api/seo/acf-config/${clientId}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/seo/acf-field-mappings/${clientId}`] });
      toast({ 
        title: data.message || "Configuration ACF enregistrée",
        description: data.mappingsCleared && data.mappingsCleared > 0 
          ? "Veuillez reconfigurer les mappings pour les nouveaux champs."
          : undefined
      });
    },
    onError: () => {
      toast({ title: "Erreur lors de l'enregistrement ACF", variant: "destructive" });
    },
  });

  const handleSave = () => {
    if (!siteUrl || !username || !applicationPassword) {
      toast({ title: "Tous les champs sont requis", variant: "destructive" });
      return;
    }

    saveMutation.mutate({
      clientId,
      siteUrl: siteUrl.trim(),
      username: username.trim(),
      applicationPassword: applicationPassword.trim(),
    });
  };

  const handleAcfFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const json = JSON.parse(e.target?.result as string);
        setAcfFields(json);
        saveAcfMutation.mutate(json);
      } catch (error) {
        toast({ title: "Fichier JSON invalide", variant: "destructive" });
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Configuration WordPress
          </CardTitle>
          <CardDescription>
            Connectez le site WordPress du client pour la publication manuelle
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>URL du site WordPress</Label>
            <Input
              value={siteUrl}
              onChange={(e) => setSiteUrl(e.target.value)}
              placeholder="https://example.com"
              data-testid="input-wp-url"
            />
          </div>
          <div>
            <Label>Nom d'utilisateur WordPress</Label>
            <Input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
              data-testid="input-wp-username"
            />
          </div>
          <div>
            <Label>Mot de passe d'application</Label>
            <Input
              type="password"
              value={applicationPassword}
              onChange={(e) => setApplicationPassword(e.target.value)}
              placeholder="xxxx xxxx xxxx xxxx"
              data-testid="input-wp-password"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Créez un mot de passe d'application dans WordPress : Utilisateurs → Profil → Mots de passe d'application
            </p>
          </div>
          <Button
            onClick={handleSave}
            disabled={saveMutation.isPending}
            data-testid="button-save-wp"
          >
            {saveMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Enregistrer
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Champs ACF (Advanced Custom Fields)
          </CardTitle>
          <CardDescription>
            Importez le fichier JSON d'export ACF pour configurer les champs personnalisés lors de la publication
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="acf-upload">Fichier JSON ACF</Label>
            <Input
              id="acf-upload"
              type="file"
              accept=".json"
              onChange={handleAcfFileUpload}
              data-testid="input-acf-file"
              className="cursor-pointer"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Exportez vos champs ACF depuis WordPress : ACF → Outils → Exporter les groupes de champs
            </p>
          </div>

          {acfFields && (
            <div className="space-y-4">
              <div className="p-4 bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <h4 className="text-sm font-semibold text-green-900 dark:text-green-100">
                    Configuration ACF chargée avec succès
                  </h4>
                </div>
                <p className="text-xs text-green-800 dark:text-green-200 mb-3">
                  {acfFields.title || "Groupe de champs personnalisé"}
                </p>
                
                {acfFields.fields && (
                  <div className="mt-3 space-y-2">
                    <p className="text-xs font-semibold text-green-900 dark:text-green-100">
                      Champs disponibles ({acfFields.fields.filter((f: any) => f.type !== 'tab').length}) :
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {acfFields.fields
                        .filter((f: any) => f.type !== 'tab')
                        .slice(0, 8)
                        .map((field: any) => (
                          <div 
                            key={field.key} 
                            className="text-xs bg-white dark:bg-slate-800 p-2 rounded border border-green-200 dark:border-green-800"
                          >
                            <div className="font-medium truncate">{field.label}</div>
                            <div className="text-muted-foreground text-[10px]">{field.type}</div>
                          </div>
                        ))}
                    </div>
                    {acfFields.fields.filter((f: any) => f.type !== 'tab').length > 8 && (
                      <p className="text-xs text-green-700 dark:text-green-300">
                        ... et {acfFields.fields.filter((f: any) => f.type !== 'tab').length - 8} autres champs
                      </p>
                    )}
                  </div>
                )}
                
                <div className="mt-4 pt-4 border-t border-green-200 dark:border-green-800">
                  <p className="text-xs text-green-800 dark:text-green-200 mb-2">
                    ✨ Utilisez l'onglet <strong>Mapping ACF</strong> pour configurer automatiquement la correspondance entre vos articles et ces champs WordPress.
                  </p>
                </div>
              </div>

              <details className="group">
                <summary className="cursor-pointer text-sm font-semibold p-3 bg-muted rounded-lg hover:bg-muted/80 transition-colors">
                  <span className="flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    Voir la configuration JSON complète
                  </span>
                </summary>
                <pre className="text-xs mt-2 max-h-60 overflow-auto bg-background p-3 rounded border">
                  {JSON.stringify(acfFields, null, 2)}
                </pre>
              </details>
            </div>
          )}

          {!acfFields && (
            <div className="p-4 bg-muted/50 rounded-lg border-2 border-dashed">
              <p className="text-sm text-muted-foreground text-center">
                Aucune configuration ACF. Importez un fichier JSON pour configurer les champs personnalisés.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
