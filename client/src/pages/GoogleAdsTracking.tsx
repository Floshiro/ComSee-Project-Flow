import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Plus, Edit, Trash2, TrendingUp, Filter, X, Calendar, Target, ListChecks, User } from "lucide-react";
import type { Client, GoogleAdsTracking } from "@shared/schema";

type TeamMember = {
  id: string;
  username: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  role: string;
};

const STATUS_OPTIONS = [
  { value: "pending", label: "En attente", color: "bg-gray-500" },
  { value: "in_progress", label: "En cours", color: "bg-blue-500" },
  { value: "done", label: "Terminé", color: "bg-green-500" },
];

const LEVEL_OPTIONS = [
  { value: "campagne", label: "Campagne" },
  { value: "groupe_annonce", label: "Groupe d'annonce" },
  { value: "annonces", label: "Annonces" },
];

const OBJECTIVE_OPTIONS = [
  { value: "lancement", label: "Lancement" },
  { value: "ctr_8", label: "CTR > 8%" },
  { value: "baisse_cpc", label: "Baisse du CPC" },
  { value: "nb_conversion", label: "Nb suffisant de conversion" },
  { value: "taux_conversion_10", label: "Taux de conversion > 10%" },
  { value: "baisse_cpa", label: "Baisse du CPA" },
];

type TrackingWithClient = GoogleAdsTracking & { 
  clientName: string;
  assigneeName?: string | null;
};

export default function GoogleAdsTrackingPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [filterClient, setFilterClient] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterMonth, setFilterMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TrackingWithClient | null>(null);

  const [formData, setFormData] = useState({
    clientId: "",
    campaign: "",
    date: "",
    month: "",
    adGroup: "",
    level: "",
    objective: "",
    referenceMetrics: "",
    actionToPut: "",
    deadline: "",
    status: "pending",
    metricsAfterAction: "",
    result: "",
    assigneeId: "",
  });

  const { data: clients = [], isLoading: isLoadingClients } = useQuery<Client[]>({
    queryKey: ["/api/google-ads/clients"],
  });

  const { data: trackingData = [], isLoading: isLoadingTracking } = useQuery<TrackingWithClient[]>({
    queryKey: ["/api/google-ads/tracking"],
  });

  const { data: teamMembers = [] } = useQuery<TeamMember[]>({
    queryKey: ["/api/google-ads/team-members"],
  });

  const saveMutation = useMutation({
    mutationFn: async (data: any) => {
      if (editingEntry) {
        return await apiRequest("PATCH", `/api/google-ads/tracking/${editingEntry.id}`, data);
      }
      return await apiRequest("POST", "/api/google-ads/tracking", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/google-ads/tracking"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      setIsAddModalOpen(false);
      setEditingEntry(null);
      resetForm();
      toast({
        title: "Succès",
        description: formData.assigneeId && !editingEntry?.generatedTaskId 
          ? "Données enregistrées et tâche créée avec succès" 
          : "Données enregistrées avec succès",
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
      return await apiRequest("DELETE", `/api/google-ads/tracking/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/google-ads/tracking"] });
      toast({
        title: "Succès",
        description: "Entrée supprimée",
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
      campaign: "",
      date: "",
      month: "",
      adGroup: "",
      level: "",
      objective: "",
      referenceMetrics: "",
      actionToPut: "",
      deadline: "",
      status: "pending",
      metricsAfterAction: "",
      result: "",
      assigneeId: "",
    });
  };

  const handleEdit = (entry: TrackingWithClient) => {
    setEditingEntry(entry);
    setFormData({
      clientId: entry.clientId.toString(),
      campaign: entry.campaign || "",
      date: entry.date ? new Date(entry.date).toISOString().split('T')[0] : "",
      month: entry.month || "",
      adGroup: entry.adGroup || "",
      level: entry.level || "",
      objective: entry.objective || "",
      referenceMetrics: entry.referenceMetrics || "",
      actionToPut: entry.actionToPut || "",
      deadline: entry.deadline ? new Date(entry.deadline).toISOString().split('T')[0] : "",
      status: entry.status || "pending",
      metricsAfterAction: entry.metricsAfterAction || "",
      result: entry.result || "",
      assigneeId: entry.assigneeId || "",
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

    saveMutation.mutate({
      clientId: parseInt(formData.clientId),
      campaign: formData.campaign || null,
      date: formData.date || null,
      month: formData.month || null,
      adGroup: formData.adGroup || null,
      level: formData.level || null,
      objective: formData.objective || null,
      referenceMetrics: formData.referenceMetrics || null,
      actionToPut: formData.actionToPut || null,
      deadline: formData.deadline || null,
      status: formData.status,
      metricsAfterAction: formData.metricsAfterAction || null,
      result: formData.result || null,
      assigneeId: formData.assigneeId || null,
    });
  };

  const handleDelete = (id: number) => {
    if (confirm("Êtes-vous sûr de vouloir supprimer cette entrée ?")) {
      deleteMutation.mutate(id);
    }
  };

  const filteredData = useMemo(() => {
    return trackingData.filter(entry => {
      const matchClient = filterClient === "all" || entry.clientId.toString() === filterClient;
      const matchStatus = filterStatus === "all" || entry.status === filterStatus;
      let matchMonth = true;
      if (filterMonth !== "all") {
        const entryMonth = entry.month;
        if (entryMonth) {
          matchMonth = entryMonth === filterMonth;
        } else if (entry.date) {
          const entryDate = new Date(entry.date);
          const derivedMonth = `${entryDate.getFullYear()}-${String(entryDate.getMonth() + 1).padStart(2, '0')}`;
          matchMonth = derivedMonth === filterMonth;
        } else {
          matchMonth = false;
        }
      }
      return matchClient && matchStatus && matchMonth;
    });
  }, [trackingData, filterClient, filterStatus, filterMonth]);

  const monthOptions = useMemo(() => {
    const months: { value: string; label: string }[] = [];
    const now = new Date();
    for (let i = -12; i <= 6; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const label = date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
      months.push({ value, label: label.charAt(0).toUpperCase() + label.slice(1) });
    }
    return months;
  }, []);

  const stats = useMemo(() => {
    const total = filteredData.length;
    const pending = filteredData.filter(e => e.status === "pending").length;
    const inProgress = filteredData.filter(e => e.status === "in_progress").length;
    const done = filteredData.filter(e => e.status === "done").length;
    return { total, pending, inProgress, done };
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

  const clearFilters = () => {
    setFilterClient("all");
    setFilterStatus("all");
    const now = new Date();
    setFilterMonth(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
  };

  const isLoading = isLoadingClients || isLoadingTracking;

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Suivi Google Ads</h1>
            <p className="text-muted-foreground">
              Suivi des actions et optimisations des campagnes Google Ads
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
              <Button data-testid="button-add-tracking">
                <Plus className="h-4 w-4 mr-2" />
                Ajouter une action
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingEntry ? "Modifier l'action" : "Ajouter une action"}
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
                      <SelectTrigger data-testid="select-client">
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
                  </div>

                  <div>
                    <Label>Campagne</Label>
                    <Input
                      value={formData.campaign}
                      onChange={(e) => setFormData({ ...formData, campaign: e.target.value })}
                      placeholder="Nom de la campagne"
                      data-testid="input-campaign"
                    />
                  </div>

                  <div>
                    <Label>Date</Label>
                    <Input
                      type="date"
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                      data-testid="input-date"
                    />
                  </div>

                  <div>
                    <Label>Mois</Label>
                    <Input
                      type="month"
                      value={formData.month}
                      onChange={(e) => setFormData({ ...formData, month: e.target.value })}
                      data-testid="input-month"
                    />
                  </div>

                  <div>
                    <Label>Groupe d'annonces</Label>
                    <Input
                      value={formData.adGroup}
                      onChange={(e) => setFormData({ ...formData, adGroup: e.target.value })}
                      placeholder="Groupe d'annonces"
                      data-testid="input-ad-group"
                    />
                  </div>

                  <div>
                    <Label>Niveau</Label>
                    <Select
                      value={formData.level}
                      onValueChange={(value) => setFormData({ ...formData, level: value })}
                    >
                      <SelectTrigger data-testid="select-level">
                        <SelectValue placeholder="Sélectionner un niveau" />
                      </SelectTrigger>
                      <SelectContent>
                        {LEVEL_OPTIONS.map((level) => (
                          <SelectItem key={level.value} value={level.value}>
                            {level.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label>Objectif</Label>
                  <Select
                    value={formData.objective}
                    onValueChange={(value) => setFormData({ ...formData, objective: value })}
                  >
                    <SelectTrigger data-testid="select-objective">
                      <SelectValue placeholder="Sélectionner un objectif" />
                    </SelectTrigger>
                    <SelectContent>
                      {OBJECTIVE_OPTIONS.map((obj) => (
                        <SelectItem key={obj.value} value={obj.value}>
                          {obj.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Métriques de référence</Label>
                  <Textarea
                    value={formData.referenceMetrics}
                    onChange={(e) => setFormData({ ...formData, referenceMetrics: e.target.value })}
                    placeholder="Métriques avant l'action (CTR, CPC, conversions...)"
                    data-testid="input-reference-metrics"
                  />
                </div>

                <div>
                  <Label>Action à mettre en place</Label>
                  <Textarea
                    value={formData.actionToPut}
                    onChange={(e) => setFormData({ ...formData, actionToPut: e.target.value })}
                    placeholder="Description de l'action à réaliser"
                    data-testid="input-action"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Délai</Label>
                    <Input
                      type="date"
                      value={formData.deadline}
                      onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                      data-testid="input-deadline"
                    />
                  </div>

                  <div>
                    <Label>Statut</Label>
                    <Select
                      value={formData.status}
                      onValueChange={(value) => setFormData({ ...formData, status: value })}
                    >
                      <SelectTrigger data-testid="select-status">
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
                      <SelectTrigger data-testid="select-assignee">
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
                  <Label>Métriques après action</Label>
                  <Textarea
                    value={formData.metricsAfterAction}
                    onChange={(e) => setFormData({ ...formData, metricsAfterAction: e.target.value })}
                    placeholder="Métriques après l'action (CTR, CPC, conversions...)"
                    data-testid="input-metrics-after"
                  />
                </div>

                <div>
                  <Label>Résultat</Label>
                  <Textarea
                    value={formData.result}
                    onChange={(e) => setFormData({ ...formData, result: e.target.value })}
                    placeholder="Résultat de l'action (amélioration, dégradation...)"
                    data-testid="input-result"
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
                    data-testid="button-save-tracking"
                  >
                    {saveMutation.isPending ? "Enregistrement..." : "Enregistrer"}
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
                <Calendar className="h-5 w-5 text-gray-600" />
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
                  <SelectTrigger data-testid="filter-client">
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
                <Label>Statut</Label>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger data-testid="filter-status">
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

              <div className="w-[180px]">
                <Label>Mois</Label>
                <Select value={filterMonth} onValueChange={setFilterMonth}>
                  <SelectTrigger data-testid="filter-month">
                    <SelectValue placeholder="Sélectionner un mois" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les mois</SelectItem>
                    {monthOptions.map((month) => (
                      <SelectItem key={month.value} value={month.value}>
                        {month.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {(filterClient !== "all" || filterStatus !== "all" || filterMonth !== (() => {
                const now = new Date();
                return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
              })()) && (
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
                <TrendingUp className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">Aucun client Google Ads</h3>
                <p className="text-muted-foreground">
                  Assignez le produit "Gestion des campagnes Google Ads" à vos clients pour commencer le suivi.
                </p>
              </div>
            ) : (
              <div className="border rounded-lg overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Client</TableHead>
                      <TableHead>Campagne</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Groupe d'annonces</TableHead>
                      <TableHead>Niveau</TableHead>
                      <TableHead>Objectif</TableHead>
                      <TableHead>Métriques réf.</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Délai</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Assigné</TableHead>
                      <TableHead>Métriques après</TableHead>
                      <TableHead>Résultat</TableHead>
                      <TableHead className="w-[100px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredData.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={13} className="text-center py-8 text-muted-foreground">
                          Aucune action enregistrée
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredData.map((entry) => (
                        <TableRow key={entry.id} data-testid={`row-tracking-${entry.id}`}>
                          <TableCell className="font-medium whitespace-nowrap">
                            {entry.clientName}
                          </TableCell>
                          <TableCell className="max-w-[150px] truncate" title={entry.campaign || ""}>
                            {entry.campaign || "-"}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {formatDate(entry.date)}
                          </TableCell>
                          <TableCell className="max-w-[120px] truncate" title={entry.adGroup || ""}>
                            {entry.adGroup || "-"}
                          </TableCell>
                          <TableCell>
                            {LEVEL_OPTIONS.find(l => l.value === entry.level)?.label || entry.level || "-"}
                          </TableCell>
                          <TableCell className="max-w-[150px] truncate" title={OBJECTIVE_OPTIONS.find(o => o.value === entry.objective)?.label || entry.objective || ""}>
                            {OBJECTIVE_OPTIONS.find(o => o.value === entry.objective)?.label || entry.objective || "-"}
                          </TableCell>
                          <TableCell className="max-w-[150px] truncate" title={entry.referenceMetrics || ""}>
                            {entry.referenceMetrics || "-"}
                          </TableCell>
                          <TableCell className="max-w-[150px] truncate" title={entry.actionToPut || ""}>
                            {entry.actionToPut || "-"}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {formatDate(entry.deadline)}
                          </TableCell>
                          <TableCell>
                            {getStatusBadge(entry.status)}
                          </TableCell>
                          <TableCell>
                            {entry.assigneeName ? (
                              <div className="flex items-center gap-1">
                                <User className="h-3 w-3 text-muted-foreground" />
                                <span className="text-sm">{entry.assigneeName}</span>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell className="max-w-[150px] truncate" title={entry.metricsAfterAction || ""}>
                            {entry.metricsAfterAction || "-"}
                          </TableCell>
                          <TableCell className="max-w-[150px] truncate" title={entry.result || ""}>
                            {entry.result || "-"}
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEdit(entry)}
                                data-testid={`button-edit-${entry.id}`}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDelete(entry.id)}
                                className="text-red-600 hover:text-red-700"
                                data-testid={`button-delete-${entry.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
