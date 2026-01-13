import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { 
  Globe, 
  Plus, 
  RefreshCw, 
  Settings, 
  Trash2, 
  Check, 
  X, 
  ExternalLink,
  FileText,
  Layers,
  Upload,
  Clock,
  AlertCircle,
  CheckCircle,
  Edit3,
  Save,
  ChevronRight,
  Building2,
  Search
} from "lucide-react";

interface WordPressSite {
  id: number;
  clientId: number | null;
  name: string;
  siteUrl: string;
  apiUrl: string;
  username: string | null;
  applicationPassword: string | null;
  isActive: boolean;
  lastSyncAt: string | null;
  syncStatus: string;
  syncError: string | null;
  createdAt: string;
  updatedAt: string;
}

interface WordPressContent {
  id: number;
  siteId: number;
  wpId: number;
  postType: string;
  title: string;
  slug: string | null;
  status: string;
  wpModified: string | null;
  acfFields: Record<string, any> | null;
  acfSchema: Record<string, any> | null;
  rawContent: string | null;
  lastSyncAt: string | null;
  syncStatus: string;
  createdAt: string;
  updatedAt: string;
}

interface PostType {
  id: number;
  siteId: number;
  slug: string;
  name: string;
  isBuiltin: boolean;
  restBase: string | null;
  supportsAcf: boolean;
}

interface Client {
  id: number;
  name: string;
}

export default function WordPressManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [selectedClientFilter, setSelectedClientFilter] = useState<string>("all");
  const [selectedSite, setSelectedSite] = useState<WordPressSite | null>(null);
  const [selectedPostType, setSelectedPostType] = useState<string>("all");
  const [selectedContent, setSelectedContent] = useState<WordPressContent | null>(null);
  const [editedAcfFields, setEditedAcfFields] = useState<Record<string, any>>({});
  const [searchTerm, setSearchTerm] = useState("");
  
  const [siteModalOpen, setSiteModalOpen] = useState(false);
  const [editingSite, setEditingSite] = useState<WordPressSite | null>(null);
  const [siteForm, setSiteForm] = useState({
    name: "",
    siteUrl: "",
    username: "",
    applicationPassword: "",
    clientId: ""
  });
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionResult, setConnectionResult] = useState<{ success: boolean; message: string } | null>(null);

  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: sites = [], isLoading: sitesLoading } = useQuery<WordPressSite[]>({
    queryKey: ["/api/wordpress-sites", selectedClientFilter],
    queryFn: async () => {
      const url = selectedClientFilter !== "all" 
        ? `/api/wordpress-sites?clientId=${selectedClientFilter}`
        : "/api/wordpress-sites";
      const res = await fetch(url, { credentials: "include" });
      return res.json();
    }
  });

  const { data: postTypes = [] } = useQuery<PostType[]>({
    queryKey: ["/api/wordpress-sites", selectedSite?.id, "post-types"],
    queryFn: async () => {
      if (!selectedSite) return [];
      const res = await fetch(`/api/wordpress-sites/${selectedSite.id}/post-types`, { credentials: "include" });
      return res.json();
    },
    enabled: !!selectedSite
  });

  const { data: contents = [], isLoading: contentsLoading } = useQuery<WordPressContent[]>({
    queryKey: ["/api/wordpress-sites", selectedSite?.id, "content", selectedPostType],
    queryFn: async () => {
      if (!selectedSite) return [];
      const url = selectedPostType !== "all"
        ? `/api/wordpress-sites/${selectedSite.id}/content?postType=${selectedPostType}`
        : `/api/wordpress-sites/${selectedSite.id}/content`;
      const res = await fetch(url, { credentials: "include" });
      return res.json();
    },
    enabled: !!selectedSite
  });

  const createSiteMutation = useMutation({
    mutationFn: async (data: typeof siteForm) => {
      const res = await apiRequest("POST", "/api/wordpress-sites", {
        ...data,
        clientId: data.clientId ? parseInt(data.clientId) : null
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wordpress-sites"] });
      toast({ title: "Site ajouté", description: "Le site WordPress a été ajouté avec succès" });
      closeSiteModal();
    },
    onError: () => {
      toast({ variant: "destructive", title: "Erreur", description: "Impossible d'ajouter le site" });
    }
  });

  const updateSiteMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: typeof siteForm }) => {
      const res = await apiRequest("PUT", `/api/wordpress-sites/${id}`, {
        ...data,
        clientId: data.clientId ? parseInt(data.clientId) : null
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wordpress-sites"] });
      toast({ title: "Site mis à jour", description: "Les modifications ont été enregistrées" });
      closeSiteModal();
    },
    onError: () => {
      toast({ variant: "destructive", title: "Erreur", description: "Impossible de mettre à jour le site" });
    }
  });

  const deleteSiteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/wordpress-sites/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wordpress-sites"] });
      if (selectedSite) setSelectedSite(null);
      toast({ title: "Site supprimé", description: "Le site a été supprimé" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Erreur", description: "Impossible de supprimer le site" });
    }
  });

  const syncSiteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("POST", `/api/wordpress-sites/${id}/sync`);
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/wordpress-sites"] });
      queryClient.invalidateQueries({ queryKey: ["/api/wordpress-sites", selectedSite?.id, "content"] });
      queryClient.invalidateQueries({ queryKey: ["/api/wordpress-sites", selectedSite?.id, "post-types"] });
      toast({ 
        title: data.success ? "Synchronisation réussie" : "Erreur", 
        description: data.message,
        variant: data.success ? "default" : "destructive"
      });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Erreur", description: "Erreur de synchronisation" });
    }
  });

  const updateContentMutation = useMutation({
    mutationFn: async ({ id, acfFields }: { id: number; acfFields: Record<string, any> }) => {
      const res = await apiRequest("PUT", `/api/wordpress-content/${id}`, { acfFields });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wordpress-sites", selectedSite?.id, "content"] });
      toast({ title: "Contenu mis à jour", description: "Les modifications ont été enregistrées localement" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Erreur", description: "Impossible de mettre à jour le contenu" });
    }
  });

  const pushContentMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("POST", `/api/wordpress-content/${id}/push`);
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/wordpress-sites", selectedSite?.id, "content"] });
      toast({ 
        title: data.success ? "Publication réussie" : "Erreur", 
        description: data.message,
        variant: data.success ? "default" : "destructive"
      });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Erreur", description: "Impossible de publier sur WordPress" });
    }
  });

  const openSiteModal = (site?: WordPressSite) => {
    if (site) {
      setEditingSite(site);
      setSiteForm({
        name: site.name,
        siteUrl: site.siteUrl,
        username: site.username || "",
        applicationPassword: "",
        clientId: site.clientId?.toString() || ""
      });
    } else {
      setEditingSite(null);
      setSiteForm({ name: "", siteUrl: "", username: "", applicationPassword: "", clientId: "" });
    }
    setConnectionResult(null);
    setSiteModalOpen(true);
  };

  const closeSiteModal = () => {
    setSiteModalOpen(false);
    setEditingSite(null);
    setSiteForm({ name: "", siteUrl: "", username: "", applicationPassword: "", clientId: "" });
    setConnectionResult(null);
  };

  const testConnection = async () => {
    setTestingConnection(true);
    setConnectionResult(null);
    try {
      const res = await apiRequest("POST", "/api/wordpress-sites/test-connection", {
        siteUrl: siteForm.siteUrl,
        username: siteForm.username,
        applicationPassword: siteForm.applicationPassword
      });
      const result = await res.json();
      setConnectionResult(result as { success: boolean; message: string });
    } catch (error) {
      setConnectionResult({ success: false, message: "Erreur de test de connexion" });
    }
    setTestingConnection(false);
  };

  const saveSite = () => {
    if (editingSite) {
      updateSiteMutation.mutate({ id: editingSite.id, data: siteForm });
    } else {
      createSiteMutation.mutate(siteForm);
    }
  };

  const selectContent = (content: WordPressContent) => {
    setSelectedContent(content);
    setEditedAcfFields(content.acfFields || {});
  };

  const saveAcfFields = () => {
    if (!selectedContent) return;
    updateContentMutation.mutate({ id: selectedContent.id, acfFields: editedAcfFields });
  };

  const pushToWordPress = () => {
    if (!selectedContent) return;
    pushContentMutation.mutate(selectedContent.id);
  };

  const getClientName = (clientId: number | null) => {
    if (!clientId) return "Aucun client";
    const client = clients.find(c => c.id === clientId);
    return client?.name || "Client inconnu";
  };

  const getSyncStatusBadge = (status: string) => {
    switch (status) {
      case "success":
      case "synced":
        return <Badge variant="default" className="bg-green-600"><CheckCircle className="w-3 h-3 mr-1" /> Synchronisé</Badge>;
      case "syncing":
        return <Badge variant="secondary"><RefreshCw className="w-3 h-3 mr-1 animate-spin" /> En cours</Badge>;
      case "modified":
        return <Badge variant="outline" className="border-orange-500 text-orange-600"><Edit3 className="w-3 h-3 mr-1" /> Modifié</Badge>;
      case "error":
        return <Badge variant="destructive"><AlertCircle className="w-3 h-3 mr-1" /> Erreur</Badge>;
      default:
        return <Badge variant="outline"><Clock className="w-3 h-3 mr-1" /> En attente</Badge>;
    }
  };

  const filteredContents = contents.filter(c => 
    c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.slug?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Globe className="w-8 h-8" />
            Gestionnaire WordPress
          </h1>
          <p className="text-muted-foreground mt-1">
            Gérez le contenu de vos sites WordPress avec les champs ACF
          </p>
        </div>
        <Button onClick={() => openSiteModal()}>
          <Plus className="w-4 h-4 mr-2" />
          Ajouter un site
        </Button>
      </div>

      <div className="flex gap-2 items-center">
        <Label className="whitespace-nowrap">Filtrer par client:</Label>
        <Select value={selectedClientFilter} onValueChange={setSelectedClientFilter}>
          <SelectTrigger className="w-64">
            <SelectValue placeholder="Tous les clients" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les clients</SelectItem>
            {clients.map(client => (
              <SelectItem key={client.id} value={client.id.toString()}>
                {client.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Sites WordPress</CardTitle>
              <CardDescription>{sites.length} site(s) configuré(s)</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[calc(100vh-320px)]">
                {sitesLoading ? (
                  <div className="p-4 text-center text-muted-foreground">Chargement...</div>
                ) : sites.length === 0 ? (
                  <div className="p-4 text-center text-muted-foreground">
                    Aucun site configuré
                  </div>
                ) : (
                  <div className="divide-y">
                    {sites.map(site => (
                      <div
                        key={site.id}
                        className={`p-4 cursor-pointer hover:bg-muted/50 transition-colors ${selectedSite?.id === site.id ? 'bg-muted' : ''}`}
                        onClick={() => setSelectedSite(site)}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <Globe className="w-4 h-4 text-primary flex-shrink-0" />
                              <span className="font-medium truncate">{site.name}</span>
                            </div>
                            <p className="text-xs text-muted-foreground truncate mt-1">
                              {site.siteUrl}
                            </p>
                            <div className="flex items-center gap-2 mt-2">
                              <Building2 className="w-3 h-3 text-muted-foreground" />
                              <span className="text-xs text-muted-foreground">
                                {getClientName(site.clientId)}
                              </span>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                        </div>
                        <div className="mt-2">
                          {getSyncStatusBadge(site.syncStatus)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        <div className="col-span-8">
          {selectedSite ? (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Globe className="w-5 h-5" />
                      {selectedSite.name}
                    </CardTitle>
                    <CardDescription className="flex items-center gap-2 mt-1">
                      <a href={selectedSite.siteUrl} target="_blank" rel="noopener noreferrer" className="hover:underline flex items-center gap-1">
                        {selectedSite.siteUrl}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => syncSiteMutation.mutate(selectedSite.id)}
                      disabled={syncSiteMutation.isPending}
                    >
                      <RefreshCw className={`w-4 h-4 mr-2 ${syncSiteMutation.isPending ? 'animate-spin' : ''}`} />
                      Synchroniser
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => openSiteModal(selectedSite)}>
                      <Settings className="w-4 h-4 mr-2" />
                      Configurer
                    </Button>
                    <Button 
                      variant="destructive" 
                      size="sm" 
                      onClick={() => deleteSiteMutation.mutate(selectedSite.id)}
                      disabled={deleteSiteMutation.isPending}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="content">
                  <TabsList>
                    <TabsTrigger value="content" className="flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      Contenu
                    </TabsTrigger>
                    <TabsTrigger value="types" className="flex items-center gap-2">
                      <Layers className="w-4 h-4" />
                      Types de contenu
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="content" className="mt-4">
                    <div className="flex gap-4 mb-4">
                      <Select value={selectedPostType} onValueChange={setSelectedPostType}>
                        <SelectTrigger className="w-48">
                          <SelectValue placeholder="Type de contenu" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Tous les types</SelectItem>
                          {postTypes.map(pt => (
                            <SelectItem key={pt.slug} value={pt.slug}>
                              {pt.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          placeholder="Rechercher..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="pl-10"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="border rounded-lg">
                        <div className="p-3 border-b bg-muted/50">
                          <span className="font-medium text-sm">{filteredContents.length} élément(s)</span>
                        </div>
                        <ScrollArea className="h-[400px]">
                          {contentsLoading ? (
                            <div className="p-4 text-center text-muted-foreground">Chargement...</div>
                          ) : filteredContents.length === 0 ? (
                            <div className="p-4 text-center text-muted-foreground">
                              Aucun contenu. Synchronisez le site pour récupérer le contenu.
                            </div>
                          ) : (
                            <div className="divide-y">
                              {filteredContents.map(content => (
                                <div
                                  key={content.id}
                                  className={`p-3 cursor-pointer hover:bg-muted/50 ${selectedContent?.id === content.id ? 'bg-muted' : ''}`}
                                  onClick={() => selectContent(content)}
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-medium text-sm truncate flex-1">{content.title}</span>
                                    {getSyncStatusBadge(content.syncStatus)}
                                  </div>
                                  <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                                    <Badge variant="outline" className="text-xs">{content.postType}</Badge>
                                    <span>/{content.slug}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </ScrollArea>
                      </div>

                      <div className="border rounded-lg">
                        <div className="p-3 border-b bg-muted/50 flex items-center justify-between">
                          <span className="font-medium text-sm">Champs ACF</span>
                          {selectedContent && (
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={saveAcfFields}
                                disabled={updateContentMutation.isPending}
                              >
                                <Save className="w-3 h-3 mr-1" />
                                Sauvegarder
                              </Button>
                              <Button
                                size="sm"
                                onClick={pushToWordPress}
                                disabled={pushContentMutation.isPending}
                              >
                                <Upload className="w-3 h-3 mr-1" />
                                Publier
                              </Button>
                            </div>
                          )}
                        </div>
                        <ScrollArea className="h-[400px] p-4">
                          {selectedContent ? (
                            Object.keys(editedAcfFields).length > 0 ? (
                              <div className="space-y-4">
                                {Object.entries(editedAcfFields).map(([key, value]) => (
                                  <div key={key}>
                                    <Label className="text-xs font-medium text-muted-foreground uppercase">
                                      {key.replace(/_/g, ' ')}
                                    </Label>
                                    {typeof value === 'string' && value.length > 100 ? (
                                      <Textarea
                                        value={value}
                                        onChange={(e) => setEditedAcfFields(prev => ({
                                          ...prev,
                                          [key]: e.target.value
                                        }))}
                                        className="mt-1"
                                        rows={4}
                                      />
                                    ) : typeof value === 'boolean' ? (
                                      <Select
                                        value={value ? "true" : "false"}
                                        onValueChange={(v) => setEditedAcfFields(prev => ({
                                          ...prev,
                                          [key]: v === "true"
                                        }))}
                                      >
                                        <SelectTrigger className="mt-1">
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                          <SelectItem value="true">Oui</SelectItem>
                                          <SelectItem value="false">Non</SelectItem>
                                        </SelectContent>
                                      </Select>
                                    ) : typeof value === 'object' ? (
                                      <Textarea
                                        value={JSON.stringify(value, null, 2)}
                                        onChange={(e) => {
                                          try {
                                            const parsed = JSON.parse(e.target.value);
                                            setEditedAcfFields(prev => ({ ...prev, [key]: parsed }));
                                          } catch {}
                                        }}
                                        className="mt-1 font-mono text-xs"
                                        rows={4}
                                      />
                                    ) : (
                                      <Input
                                        value={String(value || '')}
                                        onChange={(e) => setEditedAcfFields(prev => ({
                                          ...prev,
                                          [key]: e.target.value
                                        }))}
                                        className="mt-1"
                                      />
                                    )}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="text-center text-muted-foreground py-8">
                                Aucun champ ACF trouvé pour ce contenu
                              </div>
                            )
                          ) : (
                            <div className="text-center text-muted-foreground py-8">
                              Sélectionnez un contenu pour modifier ses champs ACF
                            </div>
                          )}
                        </ScrollArea>
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="types" className="mt-4">
                    <div className="grid grid-cols-3 gap-4">
                      {postTypes.map(pt => (
                        <Card key={pt.id} className="p-4">
                          <div className="flex items-center gap-2 mb-2">
                            <Layers className="w-4 h-4 text-primary" />
                            <span className="font-medium">{pt.name}</span>
                          </div>
                          <div className="text-xs text-muted-foreground space-y-1">
                            <p>Slug: {pt.slug}</p>
                            <p>REST: /{pt.restBase || pt.slug}</p>
                            <div className="flex gap-2 mt-2">
                              {pt.isBuiltin && <Badge variant="secondary">Natif</Badge>}
                              {pt.supportsAcf && <Badge variant="outline">ACF</Badge>}
                            </div>
                          </div>
                        </Card>
                      ))}
                      {postTypes.length === 0 && (
                        <div className="col-span-3 text-center text-muted-foreground py-8">
                          Synchronisez le site pour découvrir les types de contenu
                        </div>
                      )}
                    </div>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          ) : (
            <Card className="h-full flex items-center justify-center">
              <div className="text-center py-12">
                <Globe className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">Sélectionnez un site</h3>
                <p className="text-muted-foreground">
                  Cliquez sur un site dans la liste pour gérer son contenu
                </p>
              </div>
            </Card>
          )}
        </div>
      </div>

      <Dialog open={siteModalOpen} onOpenChange={setSiteModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingSite ? "Modifier le site" : "Ajouter un site WordPress"}
            </DialogTitle>
            <DialogDescription>
              Configurez les accès à l'API REST WordPress
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label>Nom du site</Label>
              <Input
                value={siteForm.name}
                onChange={(e) => setSiteForm(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Mon site WordPress"
              />
            </div>

            <div>
              <Label>URL du site</Label>
              <Input
                value={siteForm.siteUrl}
                onChange={(e) => setSiteForm(prev => ({ ...prev, siteUrl: e.target.value }))}
                placeholder="https://monsite.com"
              />
            </div>

            <div>
              <Label>Client associé</Label>
              <Select 
                value={siteForm.clientId || "none"} 
                onValueChange={(v) => setSiteForm(prev => ({ ...prev, clientId: v === "none" ? "" : v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Aucun client" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Aucun client</SelectItem>
                  {clients.map(client => (
                    <SelectItem key={client.id} value={client.id.toString()}>
                      {client.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Separator />

            <div>
              <Label>Nom d'utilisateur WordPress</Label>
              <Input
                value={siteForm.username}
                onChange={(e) => setSiteForm(prev => ({ ...prev, username: e.target.value }))}
                placeholder="admin"
              />
            </div>

            <div>
              <Label>Mot de passe d'application</Label>
              <Input
                type="password"
                value={siteForm.applicationPassword}
                onChange={(e) => setSiteForm(prev => ({ ...prev, applicationPassword: e.target.value }))}
                placeholder="xxxx xxxx xxxx xxxx"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Générez un mot de passe d'application dans WordPress : Utilisateurs → Profil → Mots de passe d'application
              </p>
            </div>

            {connectionResult && (
              <div className={`p-3 rounded-lg flex items-center gap-2 ${connectionResult.success ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400' : 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400'}`}>
                {connectionResult.success ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
                {connectionResult.message}
              </div>
            )}

            <Button
              type="button"
              variant="outline"
              onClick={testConnection}
              disabled={testingConnection || !siteForm.siteUrl || !siteForm.username || !siteForm.applicationPassword}
              className="w-full"
            >
              {testingConnection ? (
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Check className="w-4 h-4 mr-2" />
              )}
              Tester la connexion
            </Button>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeSiteModal}>
              Annuler
            </Button>
            <Button 
              onClick={saveSite}
              disabled={!siteForm.name || !siteForm.siteUrl || createSiteMutation.isPending || updateSiteMutation.isPending}
            >
              {editingSite ? "Enregistrer" : "Ajouter"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
