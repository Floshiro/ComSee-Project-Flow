import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { 
  Calendar, Filter, Plus, AlertTriangle, Clock, CheckCircle2, 
  XCircle, User as UserIcon, Building2, MoreHorizontal, RefreshCw, BarChart3,
  Eye, Edit, Trash2, ChevronDown, ArrowUpDown, Bell, Lightbulb
} from "lucide-react";
import { SiInstagram, SiFacebook, SiGoogle, SiLinkedin } from "react-icons/si";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  PUBLICATION_STATUSES,
  PUBLICATION_STATUS_LABELS,
  PUBLICATION_STATUS_COLORS,
  PUBLICATION_CHANNELS,
  PUBLICATION_STATUS_TRANSITIONS,
  type Publication,
  type PublicationWithDetails,
  type Client,
  type Project,
  type User
} from "@shared/schema";

const MONTHS = [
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

export default function PublicationManager() {
  const { toast } = useToast();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showStatusDialog, setShowStatusDialog] = useState(false);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);
  const [selectedPublication, setSelectedPublication] = useState<PublicationWithDetails | null>(null);
  const [statusNote, setStatusNote] = useState("");
  const [newStatus, setNewStatus] = useState("");
  const [newComment, setNewComment] = useState("");
  
  // Filters
  const [filterClient, setFilterClient] = useState<string>("all");
  const [filterMonth, setFilterMonth] = useState<string>((new Date().getMonth() + 1).toString());
  const [filterYear, setFilterYear] = useState<string>(new Date().getFullYear().toString());
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterRetard, setFilterRetard] = useState<string>("all");
  const [filterBloquePar, setFilterBloquePar] = useState<string>("all");
  
  // Form state for new publication
  const [formData, setFormData] = useState({
    clientId: "",
    projectId: "",
    periodMonth: new Date().getMonth() + 1,
    periodYear: 2026,
    canal: "Meta",
    volumePrevu: 1,
    dateEcheance: "",
    heureDebut: "",
    duree: 60,
    responsableAgenceId: "",
    notes: "",
    idees: "",
    nb: 0,
    boost: 0,
    checkI: false,
    checkF: false,
    checkG: false,
    checkL: false,
    packWedoor: false,
    bloquePar: "none" as string
  });

  // Fetch publications
  const { data: publications = [], isLoading: loadingPubs } = useQuery<PublicationWithDetails[]>({
    queryKey: ["/api/publications"]
  });

  // Fetch clients with CM/publicité products only
  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ["/api/publications/clients-with-cm-products"]
  });

  // Fetch users for assignment (team members)
  const { data: users = [] } = useQuery<User[]>({
    queryKey: ["/api/team/users"]
  });

  // Fetch projects
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"]
  });

  // KPI type
  type PublicationKPIs = {
    totalPublications: number;
    publishedOnTime: number;
    onTimePercentage: number;
    blockedByClient: number;
    blockedByAgency: number;
    inRetard: number;
    avgValidationTimeHours: number;
    clientStats: Record<number, { count: number; retard: number; blockedBy: string }>;
  };

  // Fetch KPIs
  const { data: kpis } = useQuery<PublicationKPIs>({
    queryKey: ["/api/publications/kpis/stats", filterYear]
  });

  // Fetch alerts
  const { data: alerts = [] } = useQuery<any[]>({
    queryKey: ["/api/publications/alerts/all"]
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/publications", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/publications"] });
      setShowCreateDialog(false);
      toast({ title: "Publication créée", description: "La publication a été créée avec succès." });
      resetForm();
    },
    onError: (error: any) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    }
  });

  // Update status mutation
  const updateStatusMutation = useMutation({
    mutationFn: ({ id, newStatus, note }: { id: number; newStatus: string; note: string }) =>
      apiRequest("PATCH", `/api/publications/${id}/status`, { newStatus, note }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/publications"] });
      setShowStatusDialog(false);
      setSelectedPublication(null);
      setStatusNote("");
      toast({ title: "Statut mis à jour", description: "Le statut a été modifié avec succès." });
    },
    onError: (error: any) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    }
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/publications/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/publications"] });
      toast({ title: "Publication supprimée" });
    }
  });

  // Edit mutation (for edit dialog - closes dialog on success)
  const editMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => 
      apiRequest("PATCH", `/api/publications/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/publications"] });
      setShowEditDialog(false);
      setSelectedPublication(null);
      toast({ title: "Publication modifiée", description: "Les modifications ont été enregistrées." });
      resetForm();
    },
    onError: (error: any) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    }
  });

  // Inline edit mutation (for details dialog - keeps dialog open)
  const inlineEditMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => 
      apiRequest("PATCH", `/api/publications/${id}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/publications"] });
      // Update selectedPublication locally to keep it in sync
      if (selectedPublication && selectedPublication.id === variables.id) {
        setSelectedPublication({ ...selectedPublication, ...variables.data } as any);
      }
    },
    onError: (error: any) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    }
  });

  // Generate alerts mutation
  const generateAlertsMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/publications/alerts/generate"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/publications/alerts/all"] });
      queryClient.invalidateQueries({ queryKey: ["/api/publications"] });
      toast({ title: "Alertes générées", description: "Vérification des alertes terminée" });
    }
  });

  // Fetch comments for selected publication
  const { data: comments = [], isLoading: loadingComments } = useQuery<any[]>({
    queryKey: ["/api/comments", { entityType: "publication", entityId: selectedPublication?.id }],
    queryFn: () => fetch(`/api/comments?entityType=publication&entityId=${selectedPublication?.id}`).then(r => r.json()),
    enabled: !!selectedPublication && (showDetailsDialog || showEditDialog)
  });

  // Create comment mutation
  const createCommentMutation = useMutation({
    mutationFn: (data: { content: string; entityType: string; entityId: number; userId: string }) => 
      apiRequest("POST", "/api/comments", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/comments", { entityType: "publication", entityId: selectedPublication?.id }] });
      setNewComment("");
      toast({ title: "Commentaire ajouté" });
    }
  });

  const handleAddComment = () => {
    if (!newComment.trim() || !selectedPublication) return;
    createCommentMutation.mutate({
      content: newComment,
      entityType: "publication",
      entityId: selectedPublication.id,
      userId: "admin-user"
    });
  };

  const handleViewDetails = (pub: PublicationWithDetails) => {
    setSelectedPublication(pub);
    setShowDetailsDialog(true);
  };

  const resetForm = () => {
    setFormData({
      clientId: "",
      projectId: "",
      periodMonth: new Date().getMonth() + 1,
      periodYear: 2026,
      canal: "Meta",
      volumePrevu: 1,
      dateEcheance: "",
      heureDebut: "",
      duree: 60,
      responsableAgenceId: "",
      notes: "",
      idees: "",
      nb: 0,
      boost: 0,
      checkI: false,
      checkF: false,
      checkG: false,
      checkL: false,
      packWedoor: false,
      bloquePar: "none"
    });
  };

  // Filter publications
  const filteredPublications = useMemo(() => {
    return publications.filter(pub => {
      if (filterClient !== "all" && pub.clientId !== parseInt(filterClient)) return false;
      if (filterMonth !== "all" && pub.periodMonth !== parseInt(filterMonth)) return false;
      if (filterYear !== "all" && pub.periodYear !== parseInt(filterYear)) return false;
      if (filterStatus !== "all" && pub.statut !== filterStatus) return false;
      if (filterRetard === "true" && !pub.retard) return false;
      if (filterRetard === "false" && pub.retard) return false;
      if (filterBloquePar !== "all" && pub.bloquePar !== filterBloquePar) return false;
      return true;
    });
  }, [publications, filterClient, filterMonth, filterYear, filterStatus, filterRetard, filterBloquePar]);

  // Calculate total volume of filtered publications excluding "VALIDER" status
  const totalVolumeFiltered = useMemo(() => {
    return filteredPublications
      .filter(pub => pub.statut !== "VALIDER")
      .reduce((sum, pub) => sum + (pub.volumePrevu || 0), 0);
  }, [filteredPublications]);

  const handleCreate = () => {
    createMutation.mutate({
      ...formData,
      clientId: parseInt(formData.clientId),
      projectId: formData.projectId ? parseInt(formData.projectId) : null,
      dateEcheance: formData.dateEcheance ? new Date(formData.dateEcheance).toISOString() : null,
      heureDebut: formData.heureDebut || null,
      duree: formData.duree || null
    });
  };

  const handleStatusChange = (pub: PublicationWithDetails) => {
    setSelectedPublication(pub);
    setNewStatus("");
    setStatusNote("");
    setShowStatusDialog(true);
  };

  const handleEdit = (pub: PublicationWithDetails) => {
    setSelectedPublication(pub);
    setFormData({
      clientId: pub.clientId.toString(),
      projectId: pub.projectId?.toString() || "",
      periodMonth: pub.periodMonth,
      periodYear: pub.periodYear,
      canal: pub.canal,
      volumePrevu: pub.volumePrevu,
      dateEcheance: pub.dateEcheance ? new Date(pub.dateEcheance).toISOString().split('T')[0] : "",
      heureDebut: (pub as any).heureDebut || "",
      duree: (pub as any).duree || 60,
      responsableAgenceId: pub.responsableAgenceId || "",
      notes: pub.notes || "",
      idees: (pub as any).idees || "",
      nb: pub.nb || 0,
      boost: pub.boost || 0,
      checkI: pub.checkI || false,
      checkF: pub.checkF || false,
      checkG: pub.checkG || false,
      checkL: pub.checkL || false,
      packWedoor: pub.packWedoor || false,
      bloquePar: pub.bloquePar || "none"
    });
    setShowEditDialog(true);
  };

  const handleEditSubmit = () => {
    if (selectedPublication) {
      editMutation.mutate({
        id: selectedPublication.id,
        data: {
          clientId: parseInt(formData.clientId),
          projectId: formData.projectId ? parseInt(formData.projectId) : null,
          periodMonth: formData.periodMonth,
          periodYear: formData.periodYear,
          canal: formData.canal,
          volumePrevu: formData.volumePrevu,
          dateEcheance: formData.dateEcheance ? new Date(formData.dateEcheance).toISOString() : null,
          heureDebut: formData.heureDebut || null,
          duree: formData.duree || null,
          responsableAgenceId: formData.responsableAgenceId || null,
          notes: formData.notes,
          idees: formData.idees,
          nb: formData.nb,
          boost: formData.boost,
          checkI: formData.checkI,
          checkF: formData.checkF,
          checkG: formData.checkG,
          checkL: formData.checkL,
          packWedoor: formData.packWedoor,
          bloquePar: formData.bloquePar
        }
      });
    }
  };

  const confirmStatusChange = () => {
    if (selectedPublication && newStatus) {
      updateStatusMutation.mutate({
        id: selectedPublication.id,
        newStatus,
        note: statusNote
      });
    }
  };

  const getStatusBadge = (statut: string) => {
    const colorClass = PUBLICATION_STATUS_COLORS[statut] || "bg-gray-100 text-gray-800";
    return (
      <Badge className={`${colorClass} text-xs font-medium`}>
        {PUBLICATION_STATUS_LABELS[statut] || statut}
      </Badge>
    );
  };

  const getBlockerBadge = (bloquePar: string | null) => {
    if (!bloquePar || bloquePar === "none") return null;
    return (
      <Badge variant={bloquePar === "client" ? "destructive" : "secondary"} className="text-xs">
        {bloquePar === "client" ? "Client" : "Agence"}
      </Badge>
    );
  };

  const years = [2024, 2025, 2026];

  return (
    <div className="w-full max-w-[1600px] mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold" data-testid="text-page-title">Publication Manager</h1>
          <p className="text-muted-foreground">Pilotage et suivi des publications clients</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => generateAlertsMutation.mutate()}
            disabled={generateAlertsMutation.isPending}
            data-testid="button-generate-alerts"
          >
            <Bell className="h-4 w-4 mr-2" />
            {generateAlertsMutation.isPending ? "Analyse..." : "Vérifier alertes"}
          </Button>
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-publication">
                <Plus className="h-4 w-4 mr-2" />
                Nouvelle publication
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Créer une publication</DialogTitle>
                <DialogDescription>Définissez les paramètres de la nouvelle publication</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Client *</Label>
                    <Select value={formData.clientId} onValueChange={(v) => setFormData({ ...formData, clientId: v })}>
                      <SelectTrigger data-testid="select-client">
                        <SelectValue placeholder="Sélectionner" />
                      </SelectTrigger>
                      <SelectContent>
                        {clients.map(c => (
                          <SelectItem key={c.id} value={c.id.toString()}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Projet</Label>
                    <Select value={formData.projectId} onValueChange={(v) => setFormData({ ...formData, projectId: v })}>
                      <SelectTrigger data-testid="select-project">
                        <SelectValue placeholder="Optionnel" />
                      </SelectTrigger>
                      <SelectContent>
                        {projects.map(p => (
                          <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Mois</Label>
                    <Select value={formData.periodMonth.toString()} onValueChange={(v) => setFormData({ ...formData, periodMonth: parseInt(v) })}>
                      <SelectTrigger data-testid="select-month">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MONTHS.map(m => (
                          <SelectItem key={m.value} value={m.value.toString()}>{m.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Année</Label>
                    <Select value={formData.periodYear.toString()} onValueChange={(v) => setFormData({ ...formData, periodYear: parseInt(v) })}>
                      <SelectTrigger data-testid="select-year">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {years.map(y => (
                          <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Volume prévu</Label>
                    <Input 
                      type="number" 
                      min={1}
                      value={formData.volumePrevu}
                      onChange={(e) => setFormData({ ...formData, volumePrevu: parseInt(e.target.value) || 1 })}
                      data-testid="input-volume"
                    />
                  </div>
                  <div>
                    <Label>A faire le</Label>
                    <Input 
                      type="date"
                      value={formData.dateEcheance}
                      onChange={(e) => setFormData({ ...formData, dateEcheance: e.target.value })}
                      data-testid="input-echeance"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Heure de début</Label>
                    <Input 
                      type="time"
                      value={formData.heureDebut}
                      onChange={(e) => setFormData({ ...formData, heureDebut: e.target.value })}
                      data-testid="input-heure-debut"
                    />
                  </div>
                  <div>
                    <Label>Durée (minutes)</Label>
                    <Input 
                      type="number" 
                      min={0}
                      value={formData.duree}
                      onChange={(e) => setFormData({ ...formData, duree: parseInt(e.target.value) || 0 })}
                      data-testid="input-duree"
                    />
                  </div>
                </div>
                <div>
                  <Label>Assignée à</Label>
                  <Select value={formData.responsableAgenceId} onValueChange={(v) => setFormData({ ...formData, responsableAgenceId: v })}>
                    <SelectTrigger data-testid="select-responsable">
                      <SelectValue placeholder="Sélectionner" />
                    </SelectTrigger>
                    <SelectContent>
                      {users.filter(u => u.role !== "client").map(u => (
                        <SelectItem key={u.id} value={u.id}>{u.firstName} {u.lastName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Nb</Label>
                    <Input 
                      type="number" 
                      min={0}
                      value={formData.nb}
                      onChange={(e) => setFormData({ ...formData, nb: parseInt(e.target.value) || 0 })}
                      data-testid="input-nb"
                    />
                  </div>
                  <div>
                    <Label>Boost</Label>
                    <Input 
                      type="number" 
                      min={0}
                      value={formData.boost}
                      onChange={(e) => setFormData({ ...formData, boost: parseInt(e.target.value) || 0 })}
                      data-testid="input-boost"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <div className="flex items-center gap-2">
                    <Checkbox 
                      id="checkI" 
                      checked={formData.checkI} 
                      onCheckedChange={(checked) => setFormData({ ...formData, checkI: checked === true })}
                      data-testid="checkbox-i"
                    />
                    <Label htmlFor="checkI" className="cursor-pointer"><SiInstagram className="h-4 w-4 text-pink-500" /></Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox 
                      id="checkF" 
                      checked={formData.checkF} 
                      onCheckedChange={(checked) => setFormData({ ...formData, checkF: checked === true })}
                      data-testid="checkbox-f"
                    />
                    <Label htmlFor="checkF" className="cursor-pointer"><SiFacebook className="h-4 w-4 text-blue-600" /></Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox 
                      id="checkG" 
                      checked={formData.checkG} 
                      onCheckedChange={(checked) => setFormData({ ...formData, checkG: checked === true })}
                      data-testid="checkbox-g"
                    />
                    <Label htmlFor="checkG" className="cursor-pointer"><SiGoogle className="h-4 w-4 text-red-500" /></Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox 
                      id="checkL" 
                      checked={formData.checkL} 
                      onCheckedChange={(checked) => setFormData({ ...formData, checkL: checked === true })}
                      data-testid="checkbox-l"
                    />
                    <Label htmlFor="checkL" className="cursor-pointer"><SiLinkedin className="h-4 w-4 text-blue-700" /></Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox 
                      id="packWedoor" 
                      checked={formData.packWedoor} 
                      onCheckedChange={(checked) => setFormData({ ...formData, packWedoor: checked === true })}
                      data-testid="checkbox-pack-wedoor"
                    />
                    <Label htmlFor="packWedoor" className="cursor-pointer text-xs font-medium bg-gradient-to-r from-blue-500 to-yellow-400 bg-clip-text text-transparent">Pack Wedoor</Label>
                  </div>
                </div>
                <div>
                  <Label>Notes</Label>
                  <Textarea 
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Notes optionnelles..."
                    data-testid="input-notes"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Annuler</Button>
                <Button 
                  onClick={handleCreate} 
                  disabled={!formData.clientId || createMutation.isPending}
                  data-testid="button-confirm-create"
                >
                  {createMutation.isPending ? "Création..." : "Créer"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Volume à faire</span>
            </div>
            <p className="text-2xl font-bold" data-testid="text-kpi-total">{totalVolumeFiltered}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <span className="text-sm text-muted-foreground">À l'heure</span>
            </div>
            <p className="text-2xl font-bold text-green-600" data-testid="text-kpi-ontime">{kpis?.onTimePercentage || 0}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <span className="text-sm text-muted-foreground">En retard</span>
            </div>
            <p className="text-2xl font-bold text-red-600" data-testid="text-kpi-retard">{kpis?.inRetard || 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <UserIcon className="h-4 w-4 text-orange-600" />
              <span className="text-sm text-muted-foreground">Bloqué Client</span>
            </div>
            <p className="text-2xl font-bold text-orange-600" data-testid="text-kpi-blocked-client">{kpis?.blockedByClient || 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-blue-600" />
              <span className="text-sm text-muted-foreground">Délai validation</span>
            </div>
            <p className="text-2xl font-bold" data-testid="text-kpi-validation-time">{kpis?.avgValidationTimeHours || 0}h</p>
          </CardContent>
        </Card>
      </div>

      {/* Alerts Banner */}
      {alerts.length > 0 && (
        <Card className="border-orange-200 bg-orange-50 dark:bg-orange-950/30 dark:border-orange-800">
          <CardContent className="py-3">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-orange-600" />
              <span className="font-medium text-orange-800 dark:text-orange-200">
                {alerts.length} alerte(s) non lue(s)
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4" />
            <CardTitle className="text-base">Filtres</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            <div>
              <Label className="text-xs">Client</Label>
              <Select value={filterClient} onValueChange={setFilterClient}>
                <SelectTrigger className="h-9" data-testid="filter-client">
                  <SelectValue placeholder="Tous" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous</SelectItem>
                  {clients.map(c => (
                    <SelectItem key={c.id} value={c.id.toString()}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Mois</Label>
              <Select value={filterMonth} onValueChange={setFilterMonth}>
                <SelectTrigger className="h-9" data-testid="filter-month">
                  <SelectValue placeholder="Tous" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous</SelectItem>
                  {MONTHS.map(m => (
                    <SelectItem key={m.value} value={m.value.toString()}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Année</Label>
              <Select value={filterYear} onValueChange={setFilterYear}>
                <SelectTrigger className="h-9" data-testid="filter-year">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes</SelectItem>
                  {years.map(y => (
                    <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Statut</Label>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="h-9" data-testid="filter-status">
                  <SelectValue placeholder="Tous" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous</SelectItem>
                  {PUBLICATION_STATUSES.map(s => (
                    <SelectItem key={s} value={s}>{PUBLICATION_STATUS_LABELS[s]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Retard</Label>
              <Select value={filterRetard} onValueChange={setFilterRetard}>
                <SelectTrigger className="h-9" data-testid="filter-retard">
                  <SelectValue placeholder="Tous" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous</SelectItem>
                  <SelectItem value="true">En retard</SelectItem>
                  <SelectItem value="false">À l'heure</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Bloqué par</Label>
              <Select value={filterBloquePar} onValueChange={setFilterBloquePar}>
                <SelectTrigger className="h-9" data-testid="filter-bloque">
                  <SelectValue placeholder="Tous" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous</SelectItem>
                  <SelectItem value="client">Client</SelectItem>
                  <SelectItem value="agence">Agence</SelectItem>
                  <SelectItem value="none">Aucun</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Publications Table */}
      <Card>
        <CardHeader>
          <CardTitle>Publications ({filteredPublications.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingPubs ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredPublications.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Aucune publication trouvée
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-2 font-medium">Période</th>
                    <th className="text-left py-3 px-2 font-medium">Client</th>
                    <th className="text-center py-3 px-2 font-medium">Pack Wedoor</th>
                    <th className="text-left py-3 px-2 font-medium">Statut</th>
                    <th className="text-center py-3 px-2 font-medium">Nb</th>
                    <th className="text-center py-3 px-2 font-medium">Boost</th>
                    <th className="text-center py-3 px-1 font-medium"><SiInstagram className="h-4 w-4 mx-auto text-pink-500" /></th>
                    <th className="text-center py-3 px-1 font-medium"><SiFacebook className="h-4 w-4 mx-auto text-blue-600" /></th>
                    <th className="text-center py-3 px-1 font-medium"><SiGoogle className="h-4 w-4 mx-auto text-red-500" /></th>
                    <th className="text-center py-3 px-1 font-medium"><SiLinkedin className="h-4 w-4 mx-auto text-blue-700" /></th>
                    <th className="text-left py-3 px-2 font-medium">A faire le</th>
                    <th className="text-left py-3 px-2 font-medium">Assigné à</th>
                    <th className="text-left py-3 px-2 font-medium">Retard</th>
                    <th className="text-left py-3 px-2 font-medium">Bloqué par</th>
                    <th className="text-right py-3 px-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPublications.map(pub => (
                    <tr 
                      key={pub.id} 
                      className="border-b hover:bg-muted/50 cursor-pointer" 
                      data-testid={`row-publication-${pub.id}`}
                      onClick={() => handleEdit(pub)}
                    >
                      <td className="py-3 px-2">
                        <span className="font-medium">
                          {MONTHS.find(m => m.value === pub.periodMonth)?.label} {pub.periodYear}
                        </span>
                      </td>
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4 text-muted-foreground" />
                          <span>{pub.client?.name || `Client #${pub.clientId}`}</span>
                        </div>
                      </td>
                      <td className="py-3 px-2 text-center">
                        {pub.packWedoor && (
                          <Badge className="bg-gradient-to-r from-blue-500 to-yellow-400 text-white border-0 text-xs">
                            Pack Wedoor
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-2" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => handleStatusChange(pub)} className="hover:opacity-80">
                          {getStatusBadge(pub.statut)}
                        </button>
                      </td>
                      <td className="py-3 px-2 text-center">
                        <span className="font-medium">{pub.nb || 0}</span>
                      </td>
                      <td className="py-3 px-2 text-center">
                        <span className="font-medium">{pub.boost || 0}</span>
                      </td>
                      <td className="py-3 px-1 text-center">
                        {pub.checkI && <CheckCircle2 className="h-4 w-4 text-green-600 mx-auto" />}
                      </td>
                      <td className="py-3 px-1 text-center">
                        {pub.checkF && <CheckCircle2 className="h-4 w-4 text-green-600 mx-auto" />}
                      </td>
                      <td className="py-3 px-1 text-center">
                        {pub.checkG && <CheckCircle2 className="h-4 w-4 text-green-600 mx-auto" />}
                      </td>
                      <td className="py-3 px-1 text-center">
                        {pub.checkL && <CheckCircle2 className="h-4 w-4 text-green-600 mx-auto" />}
                      </td>
                      <td className="py-3 px-2">
                        {pub.dateEcheance ? (
                          <span className={pub.retard ? "text-red-600 font-medium" : ""}>
                            {new Date(pub.dateEcheance).toLocaleDateString("fr-FR")}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="py-3 px-2">
                        {pub.responsableAgenceId ? (
                          <span className="text-sm">
                            {users.find(u => u.id === pub.responsableAgenceId)?.firstName || "-"}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="py-3 px-2">
                        {pub.retard && (
                          <AlertTriangle className="h-4 w-4 text-red-600" />
                        )}
                      </td>
                      <td className="py-3 px-2">
                        {getBlockerBadge(pub.bloquePar)}
                      </td>
                      <td className="py-3 px-2 text-right" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" data-testid={`button-actions-${pub.id}`}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEdit(pub)}>
                              <Edit className="h-4 w-4 mr-2" />
                              Modifier
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusChange(pub)}>
                              <ArrowUpDown className="h-4 w-4 mr-2" />
                              Changer statut
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              onClick={() => deleteMutation.mutate(pub.id)}
                              className="text-destructive"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Supprimer
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Status Change Dialog */}
      <Dialog open={showStatusDialog} onOpenChange={setShowStatusDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Changer le statut</DialogTitle>
            <DialogDescription>
              Statut actuel: {selectedPublication && PUBLICATION_STATUS_LABELS[selectedPublication.statut]}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Nouveau statut</Label>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger data-testid="select-new-status">
                  <SelectValue placeholder="Sélectionner le nouveau statut" />
                </SelectTrigger>
                <SelectContent>
                  {PUBLICATION_STATUSES.filter(s => s !== selectedPublication?.statut).map(s => (
                    <SelectItem key={s} value={s}>{PUBLICATION_STATUS_LABELS[s]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Note (optionnelle)</Label>
              <Textarea 
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Ajouter une note sur ce changement..."
                data-testid="input-status-note"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowStatusDialog(false)}>Annuler</Button>
            <Button 
              onClick={confirmStatusChange}
              disabled={!newStatus || updateStatusMutation.isPending}
              data-testid="button-confirm-status"
            >
              {updateStatusMutation.isPending ? "Mise à jour..." : "Confirmer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={(open) => {
        setShowEditDialog(open);
        if (!open) {
          setSelectedPublication(null);
          resetForm();
        }
      }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Modifier la publication</DialogTitle>
            <DialogDescription>
              Modifiez les détails de la publication
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Client</Label>
                <Select value={formData.clientId} onValueChange={(v) => setFormData({ ...formData, clientId: v })}>
                  <SelectTrigger data-testid="edit-select-client">
                    <SelectValue placeholder="Sélectionner un client" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map(c => (
                      <SelectItem key={c.id} value={c.id.toString()}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Projet (optionnel)</Label>
                <Select value={formData.projectId || "none"} onValueChange={(v) => setFormData({ ...formData, projectId: v === "none" ? "" : v })}>
                  <SelectTrigger data-testid="edit-select-project">
                    <SelectValue placeholder="Sélectionner un projet" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucun</SelectItem>
                    {projects.filter(p => !formData.clientId || p.clientId === parseInt(formData.clientId)).map(p => (
                      <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Mois</Label>
                <Select value={formData.periodMonth.toString()} onValueChange={(v) => setFormData({ ...formData, periodMonth: parseInt(v) })}>
                  <SelectTrigger data-testid="edit-select-month">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTHS.map(m => (
                      <SelectItem key={m.value} value={m.value.toString()}>{m.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Année</Label>
                <Select value={formData.periodYear.toString()} onValueChange={(v) => setFormData({ ...formData, periodYear: parseInt(v) })}>
                  <SelectTrigger data-testid="edit-select-year">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[2024, 2025, 2026, 2027].map(y => (
                      <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Volume prévu</Label>
                <Input 
                  type="number" 
                  min={1}
                  value={formData.volumePrevu}
                  onChange={(e) => setFormData({ ...formData, volumePrevu: parseInt(e.target.value) || 1 })}
                  data-testid="edit-input-volume"
                />
              </div>
              <div>
                <Label>A faire le</Label>
                <Input 
                  type="date"
                  value={formData.dateEcheance}
                  onChange={(e) => setFormData({ ...formData, dateEcheance: e.target.value })}
                  data-testid="edit-input-echeance"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Heure de début</Label>
                <Input 
                  type="time"
                  value={formData.heureDebut}
                  onChange={(e) => setFormData({ ...formData, heureDebut: e.target.value })}
                  data-testid="edit-input-heure-debut"
                />
              </div>
              <div>
                <Label>Durée (minutes)</Label>
                <Input 
                  type="number" 
                  min={0}
                  value={formData.duree}
                  onChange={(e) => setFormData({ ...formData, duree: parseInt(e.target.value) || 0 })}
                  data-testid="edit-input-duree"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Assignée à</Label>
                <Select value={formData.responsableAgenceId || "none"} onValueChange={(v) => setFormData({ ...formData, responsableAgenceId: v === "none" ? "" : v })}>
                  <SelectTrigger data-testid="edit-select-responsable">
                    <SelectValue placeholder="Sélectionner" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucun</SelectItem>
                    {users.filter(u => u.role !== "client").map(u => (
                      <SelectItem key={u.id} value={u.id}>{u.firstName} {u.lastName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Bloqué par</Label>
                <Select value={formData.bloquePar} onValueChange={(v) => setFormData({ ...formData, bloquePar: v })}>
                  <SelectTrigger data-testid="edit-select-bloquepar">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucun</SelectItem>
                    <SelectItem value="client">Client</SelectItem>
                    <SelectItem value="agence">Agence</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Nb</Label>
                <Input 
                  type="number" 
                  min={0}
                  value={formData.nb}
                  onChange={(e) => setFormData({ ...formData, nb: parseInt(e.target.value) || 0 })}
                  data-testid="edit-input-nb"
                />
              </div>
              <div>
                <Label>Boost</Label>
                <Input 
                  type="number" 
                  min={0}
                  value={formData.boost}
                  onChange={(e) => setFormData({ ...formData, boost: parseInt(e.target.value) || 0 })}
                  data-testid="edit-input-boost"
                />
              </div>
            </div>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="editCheckI" 
                  checked={formData.checkI} 
                  onCheckedChange={(checked) => setFormData({ ...formData, checkI: checked === true })}
                  data-testid="edit-checkbox-i"
                />
                <Label htmlFor="editCheckI" className="cursor-pointer"><SiInstagram className="h-4 w-4 text-pink-500" /></Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="editCheckF" 
                  checked={formData.checkF} 
                  onCheckedChange={(checked) => setFormData({ ...formData, checkF: checked === true })}
                  data-testid="edit-checkbox-f"
                />
                <Label htmlFor="editCheckF" className="cursor-pointer"><SiFacebook className="h-4 w-4 text-blue-600" /></Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="editCheckG" 
                  checked={formData.checkG} 
                  onCheckedChange={(checked) => setFormData({ ...formData, checkG: checked === true })}
                  data-testid="edit-checkbox-g"
                />
                <Label htmlFor="editCheckG" className="cursor-pointer"><SiGoogle className="h-4 w-4 text-red-500" /></Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="editCheckL" 
                  checked={formData.checkL} 
                  onCheckedChange={(checked) => setFormData({ ...formData, checkL: checked === true })}
                  data-testid="edit-checkbox-l"
                />
                <Label htmlFor="editCheckL" className="cursor-pointer"><SiLinkedin className="h-4 w-4 text-blue-700" /></Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="editPackWedoor" 
                  checked={formData.packWedoor} 
                  onCheckedChange={(checked) => setFormData({ ...formData, packWedoor: checked === true })}
                  data-testid="edit-checkbox-pack-wedoor"
                />
                <Label htmlFor="editPackWedoor" className="cursor-pointer text-xs font-medium bg-gradient-to-r from-blue-500 to-yellow-400 bg-clip-text text-transparent">Pack Wedoor</Label>
              </div>
            </div>
            <div>
              <Label className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4" />
                Idées
              </Label>
              <Textarea 
                value={formData.idees}
                onChange={(e) => setFormData({ ...formData, idees: e.target.value })}
                placeholder="Vos idées pour cette publication..."
                className="min-h-[80px]"
                data-testid="edit-input-idees"
              />
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea 
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Notes optionnelles..."
                data-testid="edit-input-notes"
              />
            </div>

            {/* Comments Section */}
            {selectedPublication && (
              <div className="border-t pt-4">
                <Label className="text-muted-foreground text-xs mb-3 block">Commentaires</Label>
                
                {/* Comment List */}
                <div className="space-y-3 max-h-[150px] overflow-y-auto mb-4">
                  {loadingComments ? (
                    <div className="flex items-center justify-center py-4">
                      <RefreshCw className="h-4 w-4 animate-spin text-muted-foreground" />
                    </div>
                  ) : comments.length === 0 ? (
                    <p className="text-muted-foreground text-sm text-center py-2">Aucun commentaire</p>
                  ) : (
                    comments.map((comment: any) => (
                      <div key={comment.id} className="p-2 bg-muted/50 rounded-lg">
                        <div className="flex items-center gap-2 mb-1">
                          <UserIcon className="h-3 w-3 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">
                            {comment.user?.firstName || comment.user?.username || "Utilisateur"} - {new Date(comment.createdAt).toLocaleDateString("fr-FR")}
                          </span>
                        </div>
                        <p className="text-sm whitespace-pre-wrap">{comment.content}</p>
                      </div>
                    ))
                  )}
                </div>
                
                {/* Add Comment */}
                <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                  <Textarea 
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    onPointerDown={(e) => e.stopPropagation()}
                    placeholder="Ajouter un commentaire..."
                    className="min-h-[50px]"
                    data-testid="edit-input-new-comment"
                  />
                  <Button 
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAddComment();
                    }}
                    disabled={!newComment.trim() || createCommentMutation.isPending}
                    className="self-end"
                    size="sm"
                    data-testid="edit-button-add-comment"
                  >
                    {createCommentMutation.isPending ? "..." : "Envoyer"}
                  </Button>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>Annuler</Button>
            <Button 
              onClick={handleEditSubmit} 
              disabled={!formData.clientId || editMutation.isPending}
              data-testid="button-confirm-edit"
            >
              {editMutation.isPending ? "Enregistrement..." : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Details Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent 
          className="max-w-3xl max-h-[90vh] overflow-y-auto"
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Détails de la publication
            </DialogTitle>
            <DialogDescription>
              {selectedPublication && (
                <span>
                  {MONTHS.find(m => m.value === selectedPublication.periodMonth)?.label} {selectedPublication.periodYear} - {selectedPublication.client?.name}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          
          {selectedPublication && (
            <div className="space-y-6 py-4">
              {/* Publication Info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div>
                    <Label className="text-muted-foreground text-xs">Client</Label>
                    <div className="flex items-center gap-2 mt-1">
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">{selectedPublication.client?.name}</span>
                    </div>
                  </div>
                  <div>
                    <Label className="text-muted-foreground text-xs">Période</Label>
                    <p className="font-medium mt-1">
                      {MONTHS.find(m => m.value === selectedPublication.periodMonth)?.label} {selectedPublication.periodYear}
                    </p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground text-xs">Canal</Label>
                    <p className="mt-1">{selectedPublication.canal}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground text-xs">Statut</Label>
                    <div className="mt-1">{getStatusBadge(selectedPublication.statut)}</div>
                  </div>
                </div>
                <div className="space-y-3">
                  <div>
                    <Label className="text-muted-foreground text-xs">A faire le</Label>
                    <p className="mt-1">
                      {selectedPublication.dateEcheance 
                        ? new Date(selectedPublication.dateEcheance).toLocaleDateString("fr-FR")
                        : "-"}
                    </p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground text-xs">Heure de début</Label>
                    <p className="mt-1">{(selectedPublication as any).heureDebut || "-"}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground text-xs">Durée (min)</Label>
                    <p className="mt-1">{(selectedPublication as any).duree || "-"}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground text-xs">Assigné à</Label>
                    <p className="mt-1">
                      {selectedPublication.responsableAgenceId 
                        ? users.find(u => u.id === selectedPublication.responsableAgenceId)?.firstName || "-"
                        : "-"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Counters and Checks */}
              <div className="flex items-center gap-6 p-3 bg-muted/50 rounded-lg">
                <div className="text-center">
                  <Label className="text-muted-foreground text-xs">Nb</Label>
                  <p className="font-medium text-lg">{selectedPublication.nb || 0}</p>
                </div>
                <div className="text-center">
                  <Label className="text-muted-foreground text-xs">Boost</Label>
                  <p className="font-medium text-lg">{selectedPublication.boost || 0}</p>
                </div>
                <div className="flex items-center gap-4 ml-auto">
                  <div className="flex items-center gap-1">
                    <SiInstagram className="h-4 w-4 text-pink-500" />
                    {selectedPublication.checkI ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <XCircle className="h-4 w-4 text-muted-foreground" />}
                  </div>
                  <div className="flex items-center gap-1">
                    <SiFacebook className="h-4 w-4 text-blue-600" />
                    {selectedPublication.checkF ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <XCircle className="h-4 w-4 text-muted-foreground" />}
                  </div>
                  <div className="flex items-center gap-1">
                    <SiGoogle className="h-4 w-4 text-red-500" />
                    {selectedPublication.checkG ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <XCircle className="h-4 w-4 text-muted-foreground" />}
                  </div>
                  <div className="flex items-center gap-1">
                    <SiLinkedin className="h-4 w-4 text-blue-700" />
                    {selectedPublication.checkL ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <XCircle className="h-4 w-4 text-muted-foreground" />}
                  </div>
                </div>
              </div>

              {/* Idées */}
              <div>
                <Label className="text-muted-foreground text-xs flex items-center gap-2">
                  <Lightbulb className="h-4 w-4" />
                  Idées
                </Label>
                <Textarea 
                  value={(selectedPublication as any).idees || ""}
                  onChange={(e) => {
                    // Update local state for immediate feedback
                    setSelectedPublication({...selectedPublication, idees: e.target.value} as any);
                  }}
                  onBlur={(e) => {
                    // Save on blur using inline mutation (keeps dialog open)
                    if (selectedPublication) {
                      inlineEditMutation.mutate({
                        id: selectedPublication.id,
                        data: { idees: e.target.value }
                      });
                    }
                  }}
                  onPointerDown={(e) => e.stopPropagation()}
                  placeholder="Notez vos idées pour cette publication..."
                  className="mt-1 min-h-[100px]"
                  data-testid="textarea-idees"
                />
              </div>

              {/* Notes */}
              {selectedPublication.notes && (
                <div>
                  <Label className="text-muted-foreground text-xs">Notes</Label>
                  <p className="mt-1 p-3 bg-muted/50 rounded-lg whitespace-pre-wrap">{selectedPublication.notes}</p>
                </div>
              )}

              {/* Alerts */}
              {(selectedPublication.retard || selectedPublication.bloquePar !== "none") && (
                <div className="flex items-center gap-4 p-3 bg-destructive/10 rounded-lg">
                  {selectedPublication.retard && (
                    <div className="flex items-center gap-2 text-destructive">
                      <AlertTriangle className="h-4 w-4" />
                      <span className="font-medium">En retard</span>
                    </div>
                  )}
                  {selectedPublication.bloquePar !== "none" && (
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Bloqué par:</span>
                      {getBlockerBadge(selectedPublication.bloquePar)}
                    </div>
                  )}
                </div>
              )}

              {/* Comments Section */}
              <div className="border-t pt-4">
                <Label className="text-muted-foreground text-xs mb-3 block">Commentaires</Label>
                
                {/* Comment List */}
                <div className="space-y-3 max-h-[200px] overflow-y-auto mb-4">
                  {loadingComments ? (
                    <div className="flex items-center justify-center py-4">
                      <RefreshCw className="h-4 w-4 animate-spin text-muted-foreground" />
                    </div>
                  ) : comments.length === 0 ? (
                    <p className="text-muted-foreground text-sm text-center py-4">Aucun commentaire</p>
                  ) : (
                    comments.map((comment: any) => (
                      <div key={comment.id} className="p-3 bg-muted/50 rounded-lg">
                        <div className="flex items-center gap-2 mb-1">
                          <UserIcon className="h-3 w-3 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">
                            {comment.user?.firstName || comment.user?.username || "Utilisateur"} - {new Date(comment.createdAt).toLocaleDateString("fr-FR")}
                          </span>
                        </div>
                        <p className="text-sm whitespace-pre-wrap">{comment.content}</p>
                      </div>
                    ))
                  )}
                </div>
                
                {/* Add Comment */}
                <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                  <Textarea 
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    onPointerDown={(e) => e.stopPropagation()}
                    placeholder="Ajouter un commentaire..."
                    className="min-h-[60px]"
                    data-testid="input-new-comment"
                  />
                  <Button 
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAddComment();
                    }}
                    disabled={!newComment.trim() || createCommentMutation.isPending}
                    className="self-end"
                    data-testid="button-add-comment"
                  >
                    {createCommentMutation.isPending ? "..." : "Envoyer"}
                  </Button>
                </div>
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDetailsDialog(false)}>Fermer</Button>
            <Button onClick={() => {
              setShowDetailsDialog(false);
              if (selectedPublication) handleEdit(selectedPublication);
            }}>
              <Edit className="h-4 w-4 mr-2" />
              Modifier
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
