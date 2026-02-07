import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { 
  Link2, Plus, RefreshCw, AlertTriangle, CheckCircle, XCircle, 
  ExternalLink, Trash2, Bell, TrendingUp 
} from "lucide-react";
import type { Backlink, BacklinkAlert, Client } from "@shared/schema";

export default function BacklinksManager() {
  const { toast } = useToast();
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [filterLinkType, setFilterLinkType] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [newBacklink, setNewBacklink] = useState({
    sourceUrl: "",
    targetUrl: "",
    anchorText: "",
    domainAuthority: "",
    linkType: "dofollow",
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: backlinks, isLoading } = useQuery<Backlink[]>({
    queryKey: ["/api/backlinks", { clientId: selectedClientId }],
    queryFn: async () => {
      const url = selectedClientId 
        ? `/api/backlinks?clientId=${selectedClientId}` 
        : "/api/backlinks";
      const response = await fetch(url, { credentials: "include" });
      return response.json();
    },
  });

  const { data: stats } = useQuery({
    queryKey: ["/api/backlinks/stats", selectedClientId],
    queryFn: async () => {
      if (!selectedClientId) return null;
      const response = await fetch(`/api/backlinks/stats/${selectedClientId}`, { credentials: "include" });
      return response.json();
    },
    enabled: !!selectedClientId,
  });

  const { data: alerts } = useQuery<BacklinkAlert[]>({
    queryKey: ["/api/backlinks/alerts", { clientId: selectedClientId }],
    queryFn: async () => {
      const url = selectedClientId 
        ? `/api/backlinks/alerts?clientId=${selectedClientId}` 
        : "/api/backlinks/alerts";
      const response = await fetch(url, { credentials: "include" });
      return response.json();
    },
  });

  const addBacklinkMutation = useMutation({
    mutationFn: async (data: any) => apiRequest("POST", "/api/backlinks", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/backlinks"] });
      setIsAddDialogOpen(false);
      setNewBacklink({ sourceUrl: "", targetUrl: "", anchorText: "", domainAuthority: "", linkType: "dofollow" });
      toast({ title: "Backlink ajouté" });
    },
  });

  const deleteBacklinkMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/backlinks/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/backlinks"] });
      toast({ title: "Backlink supprimé" });
    },
  });

  const checkBacklinksMutation = useMutation({
    mutationFn: async (clientId: string) => apiRequest("POST", `/api/backlinks/check/${clientId}`),
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/backlinks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/backlinks/alerts"] });
      toast({ title: `${data.checkedCount} backlinks vérifiés`, description: `${data.alertsCreated} alertes créées` });
    },
  });

  const handleAddBacklink = () => {
    if (!selectedClientId) {
      toast({ title: "Erreur", description: "Veuillez sélectionner un client", variant: "destructive" });
      return;
    }
    addBacklinkMutation.mutate({
      clientId: parseInt(selectedClientId),
      ...newBacklink,
      domainAuthority: newBacklink.domainAuthority ? parseInt(newBacklink.domainAuthority) : null,
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-500"><CheckCircle className="w-3 h-3 mr-1" />Actif</Badge>;
      case "lost":
        return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" />Perdu</Badge>;
      case "broken":
        return <Badge variant="secondary"><AlertTriangle className="w-3 h-3 mr-1" />Cassé</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const filteredBacklinks = useMemo(() => {
    if (!backlinks) return [];
    return backlinks.filter(bl => {
      const matchType = filterLinkType === "all" || (bl.linkType || "dofollow") === filterLinkType;
      const matchStatus = filterStatus === "all" || (bl.status || "active") === filterStatus;
      return matchType && matchStatus;
    });
  }, [backlinks, filterLinkType, filterStatus]);

  const getLinkTypeBadge = (type: string) => {
    switch (type) {
      case "dofollow":
        return <Badge className="bg-blue-500">DoFollow</Badge>;
      case "nofollow":
        return <Badge variant="outline">NoFollow</Badge>;
      case "ugc":
        return <Badge variant="secondary">UGC</Badge>;
      case "sponsored":
        return <Badge className="bg-yellow-500">Sponsorisé</Badge>;
      default:
        return <Badge>{type}</Badge>;
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Link2 className="h-8 w-8" />
            Gestionnaire de Backlinks
          </h1>
          <p className="text-muted-foreground">Suivi et gestion des liens entrants</p>
        </div>
        <div className="flex gap-2">
          <Select value={selectedClientId} onValueChange={setSelectedClientId}>
            <SelectTrigger className="w-[200px]" data-testid="select-client">
              <SelectValue placeholder="Sélectionner un client" />
            </SelectTrigger>
            <SelectContent>
              {clients?.map((client) => (
                <SelectItem key={client.id} value={client.id.toString()}>
                  {client.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedClientId && (
            <Button 
              variant="outline"
              onClick={() => checkBacklinksMutation.mutate(selectedClientId)}
              disabled={checkBacklinksMutation.isPending}
              data-testid="button-check-backlinks"
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${checkBacklinksMutation.isPending ? 'animate-spin' : ''}`} />
              Vérifier les liens
            </Button>
          )}
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-backlink">
                <Plus className="w-4 h-4 mr-2" />
                Ajouter
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Ajouter un backlink</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>URL source</Label>
                  <Input 
                    placeholder="https://example.com/article"
                    value={newBacklink.sourceUrl}
                    onChange={(e) => setNewBacklink({ ...newBacklink, sourceUrl: e.target.value })}
                    data-testid="input-source-url"
                  />
                </div>
                <div>
                  <Label>URL cible</Label>
                  <Input 
                    placeholder="https://votre-site.com/page"
                    value={newBacklink.targetUrl}
                    onChange={(e) => setNewBacklink({ ...newBacklink, targetUrl: e.target.value })}
                    data-testid="input-target-url"
                  />
                </div>
                <div>
                  <Label>Texte d'ancre</Label>
                  <Input 
                    placeholder="Texte du lien"
                    value={newBacklink.anchorText}
                    onChange={(e) => setNewBacklink({ ...newBacklink, anchorText: e.target.value })}
                    data-testid="input-anchor-text"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Domain Authority</Label>
                    <Input 
                      type="number"
                      placeholder="0-100"
                      value={newBacklink.domainAuthority}
                      onChange={(e) => setNewBacklink({ ...newBacklink, domainAuthority: e.target.value })}
                      data-testid="input-domain-authority"
                    />
                  </div>
                  <div>
                    <Label>Type de lien</Label>
                    <Select 
                      value={newBacklink.linkType} 
                      onValueChange={(v) => setNewBacklink({ ...newBacklink, linkType: v })}
                    >
                      <SelectTrigger data-testid="select-link-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="dofollow">DoFollow</SelectItem>
                        <SelectItem value="nofollow">NoFollow</SelectItem>
                        <SelectItem value="ugc">UGC</SelectItem>
                        <SelectItem value="sponsored">Sponsorisé</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button 
                  className="w-full" 
                  onClick={handleAddBacklink}
                  disabled={addBacklinkMutation.isPending}
                  data-testid="button-submit-backlink"
                >
                  Ajouter le backlink
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">DoFollow</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-500">{stats.doFollow}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Actifs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-500">{stats.active}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Perdus</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-500">{stats.lost}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">DA moyen</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.avgDomainAuthority}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">PA moyen</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.avgPageAuthority}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {selectedClientId && (
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex flex-wrap gap-4 items-end">
              <div className="w-[150px]">
                <Label className="text-xs text-muted-foreground">Type de lien</Label>
                <Select value={filterLinkType} onValueChange={setFilterLinkType}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Tous" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les types</SelectItem>
                    <SelectItem value="dofollow">DoFollow</SelectItem>
                    <SelectItem value="nofollow">NoFollow</SelectItem>
                    <SelectItem value="ugc">UGC</SelectItem>
                    <SelectItem value="sponsored">Sponsorisé</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="w-[150px]">
                <Label className="text-xs text-muted-foreground">Statut</Label>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Tous" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les statuts</SelectItem>
                    <SelectItem value="active">Actif</SelectItem>
                    <SelectItem value="lost">Perdu</SelectItem>
                    <SelectItem value="broken">Cassé</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {(filterLinkType !== "all" || filterStatus !== "all") && (
                <Button variant="ghost" size="sm" onClick={() => { setFilterLinkType("all"); setFilterStatus("all"); }}>
                  <XCircle className="h-4 w-4 mr-1" />
                  Effacer filtres
                </Button>
              )}
              <Badge variant="secondary" className="ml-auto">
                {filteredBacklinks.length} backlink{filteredBacklinks.length !== 1 ? "s" : ""}
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="backlinks">
        <TabsList>
          <TabsTrigger value="backlinks" data-testid="tab-backlinks">
            <Link2 className="w-4 h-4 mr-2" />
            Backlinks
          </TabsTrigger>
          <TabsTrigger value="alerts" data-testid="tab-alerts">
            <Bell className="w-4 h-4 mr-2" />
            Alertes
            {alerts && alerts.filter(a => !a.isRead).length > 0 && (
              <Badge variant="destructive" className="ml-2">
                {alerts.filter(a => !a.isRead).length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="backlinks">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>URL Source</TableHead>
                    <TableHead>Ancre</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>DA</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Dernière vérification</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8">
                        Chargement...
                      </TableCell>
                    </TableRow>
                  ) : filteredBacklinks.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        Aucun backlink trouvé
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredBacklinks.map((backlink) => (
                      <TableRow key={backlink.id} data-testid={`row-backlink-${backlink.id}`}>
                        <TableCell className="max-w-[300px]">
                          <a 
                            href={backlink.sourceUrl} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-blue-500 hover:underline truncate"
                          >
                            {new URL(backlink.sourceUrl).hostname}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </TableCell>
                        <TableCell>{backlink.anchorText || "-"}</TableCell>
                        <TableCell>{getLinkTypeBadge(backlink.linkType || "dofollow")}</TableCell>
                        <TableCell>{backlink.domainAuthority || "-"}</TableCell>
                        <TableCell>{getStatusBadge(backlink.status || "active")}</TableCell>
                        <TableCell>
                          {backlink.lastCheckedAt 
                            ? new Date(backlink.lastCheckedAt).toLocaleDateString("fr-FR")
                            : "Jamais"}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteBacklinkMutation.mutate(backlink.id)}
                            data-testid={`button-delete-backlink-${backlink.id}`}
                          >
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="alerts">
          <Card>
            <CardContent className="p-6">
              {alerts?.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Aucune alerte
                </div>
              ) : (
                <div className="space-y-4">
                  {alerts?.map((alert) => (
                    <div 
                      key={alert.id} 
                      className={`p-4 rounded-lg border ${!alert.isRead ? 'bg-yellow-50 dark:bg-yellow-900/20' : ''}`}
                      data-testid={`alert-${alert.id}`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className={`w-5 h-5 ${
                            alert.alertType === 'lost' ? 'text-red-500' : 'text-yellow-500'
                          }`} />
                          <span className="font-medium">{alert.message}</span>
                        </div>
                        <span className="text-sm text-muted-foreground">
                          {new Date(alert.createdAt!).toLocaleDateString("fr-FR")}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
