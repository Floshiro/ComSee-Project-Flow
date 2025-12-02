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
import { Plus, Edit, Trash2, TrendingUp, DollarSign, MousePointer, Eye, Target, Filter, X } from "lucide-react";
import type { Client, GoogleAdsTracking } from "@shared/schema";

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

type TrackingWithClient = GoogleAdsTracking & { clientName: string };

export default function GoogleAdsTrackingPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  const [filterClient, setFilterClient] = useState<string>("all");
  const [filterYear, setFilterYear] = useState<number>(currentYear);
  const [filterMonth, setFilterMonth] = useState<string>("all");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TrackingWithClient | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    clientId: "",
    year: currentYear,
    month: currentMonth,
    spend: "",
    impressions: "",
    clicks: "",
    conversions: "",
    notes: "",
  });

  // Fetch clients with Google Ads product
  const { data: clients = [], isLoading: isLoadingClients } = useQuery<Client[]>({
    queryKey: ["/api/google-ads/clients"],
  });

  // Fetch tracking data
  const { data: trackingData = [], isLoading: isLoadingTracking } = useQuery<TrackingWithClient[]>({
    queryKey: ["/api/google-ads/tracking"],
  });

  // Create/Update mutation
  const saveMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest("POST", "/api/google-ads/tracking", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/google-ads/tracking"] });
      setIsAddModalOpen(false);
      setEditingEntry(null);
      resetForm();
      toast({
        title: "Succès",
        description: "Données enregistrées avec succès",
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

  // Delete mutation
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
      year: currentYear,
      month: currentMonth,
      spend: "",
      impressions: "",
      clicks: "",
      conversions: "",
      notes: "",
    });
  };

  const handleEdit = (entry: TrackingWithClient) => {
    setEditingEntry(entry);
    setFormData({
      clientId: entry.clientId.toString(),
      year: entry.year,
      month: entry.month,
      spend: entry.spend?.toString() || "",
      impressions: entry.impressions?.toString() || "",
      clicks: entry.clicks?.toString() || "",
      conversions: entry.conversions?.toString() || "",
      notes: entry.notes || "",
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

    const clicks = parseInt(formData.clicks) || 0;
    const impressions = parseInt(formData.impressions) || 0;
    const conversions = parseFloat(formData.conversions) || 0;
    const spend = parseFloat(formData.spend) || 0;

    const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
    const cpc = clicks > 0 ? spend / clicks : 0;
    const conversionRate = clicks > 0 ? (conversions / clicks) * 100 : 0;
    const costPerConversion = conversions > 0 ? spend / conversions : 0;

    saveMutation.mutate({
      clientId: parseInt(formData.clientId),
      year: formData.year,
      month: formData.month,
      spend: formData.spend || null,
      impressions: formData.impressions ? parseInt(formData.impressions) : null,
      clicks: formData.clicks ? parseInt(formData.clicks) : null,
      conversions: formData.conversions || null,
      ctr: ctr.toFixed(4),
      cpc: cpc.toFixed(4),
      conversionRate: conversionRate.toFixed(4),
      costPerConversion: costPerConversion.toFixed(2),
      notes: formData.notes || null,
    });
  };

  const handleDelete = (id: number) => {
    if (confirm("Êtes-vous sûr de vouloir supprimer cette entrée ?")) {
      deleteMutation.mutate(id);
    }
  };

  // Filter data
  const filteredData = useMemo(() => {
    return trackingData.filter(entry => {
      const matchClient = filterClient === "all" || entry.clientId.toString() === filterClient;
      const matchYear = entry.year === filterYear;
      const matchMonth = filterMonth === "all" || entry.month.toString() === filterMonth;
      return matchClient && matchYear && matchMonth;
    });
  }, [trackingData, filterClient, filterYear, filterMonth]);

  // Calculate totals
  const totals = useMemo(() => {
    return filteredData.reduce((acc, entry) => ({
      spend: acc.spend + (parseFloat(entry.spend?.toString() || "0") || 0),
      impressions: acc.impressions + (entry.impressions || 0),
      clicks: acc.clicks + (entry.clicks || 0),
      conversions: acc.conversions + (parseFloat(entry.conversions?.toString() || "0") || 0),
    }), { spend: 0, impressions: 0, clicks: 0, conversions: 0 });
  }, [filteredData]);

  const formatCurrency = (value: number | string | null | undefined) => {
    if (!value) return "-";
    const num = typeof value === "string" ? parseFloat(value) : value;
    return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(num);
  };

  const formatNumber = (value: number | string | null | undefined) => {
    if (!value && value !== 0) return "-";
    const num = typeof value === "string" ? parseFloat(value) : value;
    return new Intl.NumberFormat("fr-FR").format(num);
  };

  const formatPercent = (value: number | string | null | undefined) => {
    if (!value) return "-";
    const num = typeof value === "string" ? parseFloat(value) : value;
    return `${num.toFixed(2)}%`;
  };

  const clearFilters = () => {
    setFilterClient("all");
    setFilterYear(currentYear);
    setFilterMonth("all");
  };

  const years = Array.from({ length: 5 }, (_, i) => currentYear - 2 + i);

  const isLoading = isLoadingClients || isLoadingTracking;

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Suivi Google Ads</h1>
            <p className="text-muted-foreground">
              Suivi des performances des campagnes Google Ads par client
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
                Ajouter des données
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>
                  {editingEntry ? "Modifier les données" : "Ajouter des données"}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-3">
                    <Label>Client</Label>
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
                    <Label>Année</Label>
                    <Select
                      value={formData.year.toString()}
                      onValueChange={(value) => setFormData({ ...formData, year: parseInt(value) })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {years.map((year) => (
                          <SelectItem key={year} value={year.toString()}>
                            {year}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="col-span-2">
                    <Label>Mois</Label>
                    <Select
                      value={formData.month.toString()}
                      onValueChange={(value) => setFormData({ ...formData, month: parseInt(value) })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MONTHS.map((month) => (
                          <SelectItem key={month.value} value={month.value.toString()}>
                            {month.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Dépenses (€)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.spend}
                      onChange={(e) => setFormData({ ...formData, spend: e.target.value })}
                      placeholder="0.00"
                      data-testid="input-spend"
                    />
                  </div>
                  <div>
                    <Label>Impressions</Label>
                    <Input
                      type="number"
                      value={formData.impressions}
                      onChange={(e) => setFormData({ ...formData, impressions: e.target.value })}
                      placeholder="0"
                      data-testid="input-impressions"
                    />
                  </div>
                  <div>
                    <Label>Clics</Label>
                    <Input
                      type="number"
                      value={formData.clicks}
                      onChange={(e) => setFormData({ ...formData, clicks: e.target.value })}
                      placeholder="0"
                      data-testid="input-clicks"
                    />
                  </div>
                  <div>
                    <Label>Conversions</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.conversions}
                      onChange={(e) => setFormData({ ...formData, conversions: e.target.value })}
                      placeholder="0"
                      data-testid="input-conversions"
                    />
                  </div>
                </div>

                <div>
                  <Label>Notes</Label>
                  <Textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Commentaires sur les performances..."
                    data-testid="input-notes"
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

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-green-600" />
                <div>
                  <p className="text-sm text-muted-foreground">Dépenses totales</p>
                  <p className="text-2xl font-bold">{formatCurrency(totals.spend)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2">
                <Eye className="h-5 w-5 text-blue-600" />
                <div>
                  <p className="text-sm text-muted-foreground">Impressions</p>
                  <p className="text-2xl font-bold">{formatNumber(totals.impressions)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2">
                <MousePointer className="h-5 w-5 text-orange-600" />
                <div>
                  <p className="text-sm text-muted-foreground">Clics</p>
                  <p className="text-2xl font-bold">{formatNumber(totals.clicks)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2">
                <Target className="h-5 w-5 text-purple-600" />
                <div>
                  <p className="text-sm text-muted-foreground">Conversions</p>
                  <p className="text-2xl font-bold">{formatNumber(totals.conversions)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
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

              <div className="w-[120px]">
                <Label>Année</Label>
                <Select
                  value={filterYear.toString()}
                  onValueChange={(value) => setFilterYear(parseInt(value))}
                >
                  <SelectTrigger data-testid="filter-year">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((year) => (
                      <SelectItem key={year} value={year.toString()}>
                        {year}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="w-[150px]">
                <Label>Mois</Label>
                <Select value={filterMonth} onValueChange={setFilterMonth}>
                  <SelectTrigger data-testid="filter-month">
                    <SelectValue placeholder="Tous les mois" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les mois</SelectItem>
                    {MONTHS.map((month) => (
                      <SelectItem key={month.value} value={month.value.toString()}>
                        {month.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {(filterClient !== "all" || filterMonth !== "all") && (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  <X className="h-4 w-4 mr-1" />
                  Effacer filtres
                </Button>
              )}

              <div className="ml-auto">
                <Badge variant="secondary">
                  {filteredData.length} entrée{filteredData.length !== 1 ? "s" : ""}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Data Table */}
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
                  Assignez le produit "Gestion de campagne Google Ads" à vos clients pour commencer le suivi.
                </p>
              </div>
            ) : (
              <div className="border rounded-lg overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Client</TableHead>
                      <TableHead>Période</TableHead>
                      <TableHead className="text-right">Dépenses</TableHead>
                      <TableHead className="text-right">Impressions</TableHead>
                      <TableHead className="text-right">Clics</TableHead>
                      <TableHead className="text-right">CTR</TableHead>
                      <TableHead className="text-right">CPC</TableHead>
                      <TableHead className="text-right">Conv.</TableHead>
                      <TableHead className="text-right">Taux Conv.</TableHead>
                      <TableHead className="text-right">Coût/Conv.</TableHead>
                      <TableHead className="w-[100px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredData.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={11} className="text-center py-8 text-muted-foreground">
                          Aucune donnée pour cette période
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredData.map((entry) => (
                        <TableRow key={entry.id} data-testid={`row-tracking-${entry.id}`}>
                          <TableCell className="font-medium">
                            {entry.clientName}
                          </TableCell>
                          <TableCell>
                            {MONTHS.find(m => m.value === entry.month)?.label} {entry.year}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(entry.spend)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatNumber(entry.impressions)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatNumber(entry.clicks)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatPercent(entry.ctr)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(entry.cpc)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatNumber(entry.conversions)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatPercent(entry.conversionRate)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(entry.costPerConversion)}
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleEdit(entry)}
                                title="Modifier"
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDelete(entry.id)}
                                className="text-red-600 hover:text-red-700"
                                title="Supprimer"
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
