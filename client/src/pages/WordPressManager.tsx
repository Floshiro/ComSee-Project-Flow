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
  Search,
  FileJson,
  Database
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

  // ACF Schema query and import
  const { data: acfSchema } = useQuery<Record<string, any>>({
    queryKey: ["/api/wordpress-sites", selectedSite?.id, "acf-schema"],
    queryFn: async () => {
      if (!selectedSite) return null;
      const res = await fetch(`/api/wordpress-sites/${selectedSite.id}/acf-schema`, { credentials: "include" });
      return res.json();
    },
    enabled: !!selectedSite
  });

  const importAcfSchemaMutation = useMutation({
    mutationFn: async ({ siteId, schema }: { siteId: number; schema: any }) => {
      const res = await apiRequest("POST", `/api/wordpress-sites/${siteId}/import-acf-schema`, { schema });
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/wordpress-sites", selectedSite?.id, "acf-schema"] });
      toast({ 
        title: data.success ? "Schéma ACF importé" : "Erreur", 
        description: data.message,
        variant: data.success ? "default" : "destructive"
      });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Erreur", description: "Impossible d'importer le schéma ACF" });
    }
  });

  const [uploadingField, setUploadingField] = useState<string | null>(null);
  
  const uploadImageMutation = useMutation({
    mutationFn: async ({ siteId, file, fieldName }: { siteId: number; file: File; fieldName: string }) => {
      const formData = new FormData();
      formData.append('file', file);
      
      const res = await fetch(`/api/wordpress-sites/${siteId}/upload-media`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      
      if (!res.ok) {
        throw new Error('Upload failed');
      }
      
      return { fieldName, data: await res.json() };
    },
    onSuccess: ({ fieldName, data }) => {
      if (data.success && data.mediaId) {
        setEditedAcfFields(prev => ({
          ...prev,
          [fieldName]: data.mediaId
        }));
        toast({ 
          title: "Image uploadée", 
          description: `ID média: ${data.mediaId}` 
        });
      } else {
        toast({ 
          variant: "destructive", 
          title: "Erreur", 
          description: data.message || "Erreur d'upload" 
        });
      }
      setUploadingField(null);
    },
    onError: () => {
      toast({ variant: "destructive", title: "Erreur", description: "Impossible d'uploader l'image" });
      setUploadingField(null);
    }
  });

  const handleImageUpload = (fieldName: string, file: File) => {
    if (!selectedSite) return;
    setUploadingField(fieldName);
    uploadImageMutation.mutate({ siteId: selectedSite.id, file, fieldName });
  };

  const handleAcfSchemaImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedSite) return;
    
    try {
      const text = await file.text();
      const schema = JSON.parse(text);
      importAcfSchemaMutation.mutate({ siteId: selectedSite.id, schema });
    } catch (error) {
      toast({ variant: "destructive", title: "Erreur", description: "Fichier JSON invalide" });
    }
    e.target.value = '';
  };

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
    const acfFields = content.acfFields || {};
    
    // Recursive function to initialize repeater/group fields
    const initializeFields = (fields: any[], target: Record<string, any>) => {
      fields.forEach((field: any) => {
        if (field.type === 'repeater') {
          if (!(field.name in target)) {
            target[field.name] = [];
          }
        } else if (field.type === 'group') {
          if (!(field.name in target)) {
            target[field.name] = {};
          }
          // Recursively initialize subFields within groups
          if (field.subFields && Array.isArray(field.subFields)) {
            initializeFields(field.subFields, target[field.name]);
          }
        }
      });
    };
    
    // Initialize repeater/group fields from schema with empty values if missing
    const siteSchema = (selectedSite as any)?.acfSchema;
    if (siteSchema) {
      try {
        const schema = typeof siteSchema === 'string' 
          ? JSON.parse(siteSchema) 
          : siteSchema;
        
        if (Array.isArray(schema)) {
          schema.forEach((group: any) => {
            if (group.fields && Array.isArray(group.fields)) {
              initializeFields(group.fields, acfFields);
            }
          });
        } else if (typeof schema === 'object') {
          // Handle schema as object with group keys
          Object.values(schema).forEach((group: any) => {
            if (group.fields && Array.isArray(group.fields)) {
              initializeFields(group.fields, acfFields);
            }
          });
        }
      } catch (e) {
        console.error('Error parsing ACF schema for field initialization:', e);
      }
    }
    
    setEditedAcfFields(acfFields);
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
                    <TabsTrigger value="acf-schema" className="flex items-center gap-2">
                      <Database className="w-4 h-4" />
                      Schéma ACF
                      {acfSchema && Object.keys(acfSchema).length > 0 && (
                        <Badge variant="secondary" className="ml-1 px-1.5 py-0">
                          {Object.keys(acfSchema).length}
                        </Badge>
                      )}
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
                        <ScrollArea className="h-[500px] p-4">
                          {selectedContent ? (
                            (() => {
                              const schemaFields: Array<{name: string; label: string; type: string; groupTitle: string; subFields?: any[]}> = [];
                              if (acfSchema && Object.keys(acfSchema).length > 0) {
                                for (const groupKey of Object.keys(acfSchema)) {
                                  const group = acfSchema[groupKey];
                                  for (const field of group.fields || []) {
                                    schemaFields.push({
                                      name: field.name,
                                      label: field.label || field.name,
                                      type: field.type,
                                      groupTitle: group.title,
                                      subFields: field.subFields
                                    });
                                  }
                                }
                              }
                              
                              const hasSchemaFields = schemaFields.length > 0;
                              const hasApiFields = Object.keys(editedAcfFields).length > 0;
                              
                              if (!hasSchemaFields && !hasApiFields) {
                                return (
                                  <div className="text-center text-muted-foreground py-8">
                                    <p>Aucun champ ACF trouvé</p>
                                    <p className="text-sm mt-2">Importez un schéma ACF dans l'onglet "Schéma ACF" pour définir les champs attendus</p>
                                  </div>
                                );
                              }
                              
                              const fieldsToRender = hasSchemaFields ? schemaFields : 
                                Object.keys(editedAcfFields).map(k => {
                                  const val = editedAcfFields[k];
                                  let inferredType = 'text';
                                  if (Array.isArray(val)) {
                                    inferredType = 'repeater';
                                  } else if (typeof val === 'object' && val !== null) {
                                    inferredType = 'group';
                                  } else if (typeof val === 'boolean') {
                                    inferredType = 'true_false';
                                  } else if (typeof val === 'number') {
                                    inferredType = 'number';
                                  }
                                  return { name: k, label: k.replace(/_/g, ' '), type: inferredType, groupTitle: '' };
                                });
                              
                              let currentGroup = '';
                              
                              const renderNestedRepeater = (subField: any, parentValue: any, parentPath: string) => {
                                const fullPath = `${parentPath}.${subField.name}`;
                                const rows = Array.isArray(parentValue?.[subField.name]) ? parentValue[subField.name] : [];
                                
                                const addNestedRow = () => {
                                  const emptyRow: Record<string, any> = {};
                                  if (subField.subFields?.length) {
                                    subField.subFields.forEach((sf: any) => {
                                      emptyRow[sf.name] = sf.type === 'image' ? null : '';
                                    });
                                  }
                                  const pathParts = fullPath.split('.');
                                  setEditedAcfFields(prev => {
                                    const newFields = JSON.parse(JSON.stringify(prev));
                                    let current: any = newFields;
                                    for (let i = 0; i < pathParts.length - 1; i++) {
                                      if (!current[pathParts[i]]) current[pathParts[i]] = {};
                                      current = current[pathParts[i]];
                                    }
                                    const currentArray = Array.isArray(current[pathParts[pathParts.length - 1]]) 
                                      ? current[pathParts[pathParts.length - 1]] 
                                      : [];
                                    current[pathParts[pathParts.length - 1]] = [...currentArray, emptyRow];
                                    return newFields;
                                  });
                                };
                                
                                const deleteNestedRow = (index: number) => {
                                  const pathParts = fullPath.split('.');
                                  setEditedAcfFields(prev => {
                                    const newFields = JSON.parse(JSON.stringify(prev));
                                    let current: any = newFields;
                                    for (let i = 0; i < pathParts.length - 1; i++) {
                                      if (!current[pathParts[i]]) current[pathParts[i]] = {};
                                      current = current[pathParts[i]];
                                    }
                                    const currentArray = Array.isArray(current[pathParts[pathParts.length - 1]]) 
                                      ? current[pathParts[pathParts.length - 1]] 
                                      : [];
                                    current[pathParts[pathParts.length - 1]] = currentArray.filter((_: any, i: number) => i !== index);
                                    return newFields;
                                  });
                                };
                                
                                const updateNestedRowField = (rowIndex: number, fieldName: string, newValue: any) => {
                                  const pathParts = fullPath.split('.');
                                  setEditedAcfFields(prev => {
                                    const newFields = JSON.parse(JSON.stringify(prev));
                                    let current: any = newFields;
                                    for (let i = 0; i < pathParts.length - 1; i++) {
                                      if (!current[pathParts[i]]) current[pathParts[i]] = {};
                                      current = current[pathParts[i]];
                                    }
                                    if (!Array.isArray(current[pathParts[pathParts.length - 1]])) {
                                      current[pathParts[pathParts.length - 1]] = [];
                                    }
                                    if (!current[pathParts[pathParts.length - 1]][rowIndex]) {
                                      current[pathParts[pathParts.length - 1]][rowIndex] = {};
                                    }
                                    current[pathParts[pathParts.length - 1]][rowIndex][fieldName] = newValue;
                                    return newFields;
                                  });
                                };
                                
                                return (
                                  <div className="space-y-2 border-l-2 border-primary/20 pl-3">
                                    {rows.length === 0 ? (
                                      <div className="text-xs text-muted-foreground italic p-2 border rounded bg-muted/20">
                                        Aucun élément
                                      </div>
                                    ) : (
                                      rows.map((row: any, index: number) => (
                                        <div key={index} className="border rounded-lg p-3 bg-muted/20 relative">
                                          <div className="flex items-center justify-between mb-2">
                                            <Badge variant="secondary" className="text-xs">
                                              Élément {index + 1}
                                            </Badge>
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="sm"
                                              className="h-6 w-6 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                                              onClick={() => deleteNestedRow(index)}
                                            >
                                              <Trash2 className="w-3 h-3" />
                                            </Button>
                                          </div>
                                          {subField.subFields?.length ? (
                                            <div className="grid grid-cols-2 gap-2">
                                              {subField.subFields.map((sf: any) => {
                                                const sfValue = row[sf.name];
                                                return (
                                                  <div key={sf.key || sf.name} className={`space-y-1 ${sf.type === 'image' || sf.type === 'textarea' || sf.type === 'wysiwyg' ? 'col-span-2' : ''}`}>
                                                    <Label className="text-[10px] text-muted-foreground flex items-center gap-1">
                                                      {sf.label || sf.name}
                                                      <span className="text-[8px] opacity-50">({sf.type})</span>
                                                    </Label>
                                                    {sf.type === 'textarea' || sf.type === 'wysiwyg' ? (
                                                      <Textarea
                                                        value={typeof sfValue === 'string' ? sfValue : ''}
                                                        onChange={(e) => updateNestedRowField(index, sf.name, e.target.value)}
                                                        className="text-xs"
                                                        rows={2}
                                                      />
                                                    ) : sf.type === 'image' ? (
                                                      <div className="flex items-center gap-2">
                                                        <Input
                                                          value={typeof sfValue === 'number' ? `ID: ${sfValue}` : (typeof sfValue === 'string' ? sfValue : '')}
                                                          className="text-xs h-8 flex-1"
                                                          onChange={(e) => {
                                                            const inputVal = e.target.value.replace(/^ID:\s*/, '');
                                                            const numVal = parseInt(inputVal);
                                                            updateNestedRowField(index, sf.name, !isNaN(numVal) ? numVal : inputVal);
                                                          }}
                                                          placeholder="ID média ou URL"
                                                        />
                                                        {typeof sfValue === 'number' && (
                                                          <Badge variant="outline" className="text-[10px]">ID: {sfValue}</Badge>
                                                        )}
                                                        {(sfValue?.url || (typeof sfValue === 'string' && sfValue.startsWith('http'))) && (
                                                          <img 
                                                            src={typeof sfValue === 'string' ? sfValue : sfValue.url} 
                                                            alt="" 
                                                            className="w-8 h-8 object-cover rounded"
                                                          />
                                                        )}
                                                        <Button 
                                                          type="button" 
                                                          variant="outline" 
                                                          size="sm" 
                                                          className="h-8 px-2" 
                                                          disabled={uploadingField === `${fullPath}.${index}.${sf.name}`}
                                                          onClick={() => {
                                                            const fieldPath = `${fullPath}.${index}.${sf.name}`;
                                                            const input = document.createElement('input');
                                                            input.type = 'file';
                                                            input.accept = 'image/*';
                                                            input.onchange = async (e: any) => {
                                                              const file = e.target.files?.[0];
                                                              if (file && selectedSite) {
                                                                setUploadingField(fieldPath);
                                                                try {
                                                                  const formData = new FormData();
                                                                  formData.append('file', file);
                                                                  const res = await fetch(`/api/wordpress-sites/${selectedSite.id}/upload-media`, {
                                                                    method: 'POST',
                                                                    body: formData,
                                                                    credentials: 'include',
                                                                  });
                                                                  if (!res.ok) throw new Error('Upload failed');
                                                                  const data = await res.json();
                                                                  if (data.success && data.mediaId) {
                                                                    updateNestedRowField(index, sf.name, data.mediaId);
                                                                    toast({ title: "Image uploadée", description: `ID: ${data.mediaId}` });
                                                                  } else {
                                                                    toast({ variant: "destructive", title: "Erreur", description: data.message || "Erreur d'upload" });
                                                                  }
                                                                } catch (err) {
                                                                  toast({ variant: "destructive", title: "Erreur", description: "Impossible d'uploader l'image" });
                                                                } finally {
                                                                  setUploadingField(null);
                                                                }
                                                              }
                                                            };
                                                            input.click();
                                                          }}
                                                        >
                                                          {uploadingField === `${fullPath}.${index}.${sf.name}` ? (
                                                            <RefreshCw className="w-3 h-3 animate-spin" />
                                                          ) : (
                                                            <Upload className="w-3 h-3" />
                                                          )}
                                                        </Button>
                                                      </div>
                                                    ) : (
                                                      <Input
                                                        value={typeof sfValue === 'string' || typeof sfValue === 'number' ? String(sfValue) : ''}
                                                        onChange={(e) => updateNestedRowField(index, sf.name, e.target.value)}
                                                        className="text-xs h-8"
                                                      />
                                                    )}
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          ) : (
                                            <Textarea
                                              value={typeof row === 'object' ? JSON.stringify(row, null, 2) : String(row)}
                                              onChange={(e) => {
                                                try {
                                                  const parsed = JSON.parse(e.target.value);
                                                  updateNestedRowField(index, '', parsed);
                                                } catch {
                                                  // Keep as string if not valid JSON
                                                }
                                              }}
                                              className="font-mono text-xs"
                                              rows={3}
                                            />
                                          )}
                                        </div>
                                      ))
                                    )}
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      className="w-full mt-2"
                                      onClick={addNestedRow}
                                    >
                                      <Plus className="w-3 h-3 mr-1" /> Ajouter un élément
                                    </Button>
                                  </div>
                                );
                              };
                              
                              const renderSubField = (subField: any, parentValue: any, parentPath: string) => {
                                const subValue = parentValue?.[subField.name];
                                const fullPath = `${parentPath}.${subField.name}`;
                                
                                // Handle nested repeater fields
                                if (subField.type === 'repeater') {
                                  return (
                                    <div key={fullPath} className="space-y-1 col-span-2">
                                      <Label className="text-xs text-muted-foreground flex items-center gap-1">
                                        {subField.label || subField.name}
                                        <Badge variant="outline" className="text-[9px] px-0.5">{subField.type}</Badge>
                                      </Label>
                                      {renderNestedRepeater(subField, parentValue, parentPath)}
                                    </div>
                                  );
                                }
                                
                                return (
                                  <div key={fullPath} className="space-y-1">
                                    <Label className="text-xs text-muted-foreground flex items-center gap-1">
                                      {subField.label || subField.name}
                                      <Badge variant="outline" className="text-[9px] px-0.5">{subField.type}</Badge>
                                    </Label>
                                    {subField.type === 'wysiwyg' || subField.type === 'textarea' ? (
                                      <Textarea
                                        value={typeof subValue === 'string' ? subValue : ''}
                                        onChange={(e) => {
                                          const pathParts = fullPath.split('.');
                                          setEditedAcfFields(prev => {
                                            const newFields = { ...prev };
                                            let current: any = newFields;
                                            for (let i = 0; i < pathParts.length - 1; i++) {
                                              if (!current[pathParts[i]]) current[pathParts[i]] = {};
                                              current = current[pathParts[i]];
                                            }
                                            current[pathParts[pathParts.length - 1]] = e.target.value;
                                            return newFields;
                                          });
                                        }}
                                        rows={3}
                                        className="text-sm"
                                      />
                                    ) : subField.type === 'image' ? (
                                      <div className="space-y-2">
                                        <div className="flex items-center gap-2">
                                          <Input
                                            value={typeof subValue === 'number' ? `ID: ${subValue}` : (typeof subValue === 'string' ? subValue : (subValue?.id ? `ID: ${subValue.id}` : ''))}
                                            className="text-sm flex-1"
                                            onChange={(e) => {
                                              const inputVal = e.target.value.replace(/^ID:\s*/, '');
                                              const numVal = parseInt(inputVal);
                                              const pathParts = fullPath.split('.');
                                              setEditedAcfFields(prev => {
                                                const newFields = { ...prev };
                                                let current: any = newFields;
                                                for (let i = 0; i < pathParts.length - 1; i++) {
                                                  if (!current[pathParts[i]]) current[pathParts[i]] = {};
                                                  current = current[pathParts[i]];
                                                }
                                                current[pathParts[pathParts.length - 1]] = !isNaN(numVal) ? numVal : inputVal;
                                                return newFields;
                                              });
                                            }}
                                            placeholder="ID média"
                                          />
                                          {typeof subValue === 'number' && (
                                            <Badge variant="outline" className="text-xs">ID: {subValue}</Badge>
                                          )}
                                          {(subValue?.url || (typeof subValue === 'string' && subValue.startsWith('http'))) && (
                                            <img 
                                              src={typeof subValue === 'string' ? subValue : subValue.url} 
                                              alt="" 
                                              className="w-10 h-10 object-cover rounded"
                                            />
                                          )}
                                        </div>
                                        <Button 
                                          type="button" 
                                          variant="outline" 
                                          size="sm" 
                                          disabled={uploadingField === fullPath}
                                          onClick={() => {
                                            const input = document.createElement('input');
                                            input.type = 'file';
                                            input.accept = 'image/*';
                                            input.onchange = async (e: any) => {
                                              const file = e.target.files?.[0];
                                              if (file && selectedSite) {
                                                setUploadingField(fullPath);
                                                try {
                                                  const formData = new FormData();
                                                  formData.append('file', file);
                                                  const res = await fetch(`/api/wordpress-sites/${selectedSite.id}/upload-media`, {
                                                    method: 'POST',
                                                    body: formData,
                                                    credentials: 'include',
                                                  });
                                                  if (!res.ok) throw new Error('Upload failed');
                                                  const data = await res.json();
                                                  if (data.success && data.mediaId) {
                                                    const pathParts = fullPath.split('.');
                                                    setEditedAcfFields(prev => {
                                                      const newFields = { ...prev };
                                                      let current: any = newFields;
                                                      for (let i = 0; i < pathParts.length - 1; i++) {
                                                        if (!current[pathParts[i]]) current[pathParts[i]] = {};
                                                        current = current[pathParts[i]];
                                                      }
                                                      current[pathParts[pathParts.length - 1]] = data.mediaId;
                                                      return newFields;
                                                    });
                                                    toast({ title: "Image uploadée", description: `ID: ${data.mediaId}` });
                                                  } else {
                                                    toast({ variant: "destructive", title: "Erreur", description: data.message || "Erreur d'upload" });
                                                  }
                                                } catch (err) {
                                                  toast({ variant: "destructive", title: "Erreur", description: "Impossible d'uploader l'image" });
                                                } finally {
                                                  setUploadingField(null);
                                                }
                                              }
                                            };
                                            input.click();
                                          }}
                                        >
                                          {uploadingField === fullPath ? (
                                            <><RefreshCw className="w-3 h-3 mr-1 animate-spin" /> Upload...</>
                                          ) : (
                                            <><Upload className="w-3 h-3 mr-1" /> Upload</>
                                          )}
                                        </Button>
                                      </div>
                                    ) : (
                                      <Input
                                        value={typeof subValue === 'string' || typeof subValue === 'number' ? String(subValue) : ''}
                                        onChange={(e) => {
                                          const pathParts = fullPath.split('.');
                                          setEditedAcfFields(prev => {
                                            const newFields = { ...prev };
                                            let current: any = newFields;
                                            for (let i = 0; i < pathParts.length - 1; i++) {
                                              if (!current[pathParts[i]]) current[pathParts[i]] = {};
                                              current = current[pathParts[i]];
                                            }
                                            current[pathParts[pathParts.length - 1]] = e.target.value;
                                            return newFields;
                                          });
                                        }}
                                        className="text-sm"
                                      />
                                    )}
                                  </div>
                                );
                              };
                              
                              const renderGroupField = (field: any, value: any) => {
                                if (!field.subFields?.length) {
                                  return (
                                    <Textarea
                                      value={value ? JSON.stringify(value, null, 2) : ''}
                                      onChange={(e) => {
                                        try {
                                          const parsed = JSON.parse(e.target.value);
                                          setEditedAcfFields(prev => ({ ...prev, [field.name]: parsed }));
                                        } catch {}
                                      }}
                                      className="font-mono text-xs"
                                      rows={4}
                                    />
                                  );
                                }
                                
                                return (
                                  <div className="border rounded-lg p-3 bg-muted/30 space-y-3">
                                    {field.subFields.map((sf: any) => renderSubField(sf, value, field.name))}
                                  </div>
                                );
                              };
                              
                              const renderRepeaterField = (field: any, value: any) => {
                                const rows = Array.isArray(value) ? value : [];
                                
                                const addRow = () => {
                                  const emptyRow: Record<string, any> = {};
                                  if (field.subFields?.length) {
                                    field.subFields.forEach((sf: any) => {
                                      emptyRow[sf.name] = sf.type === 'image' ? null : '';
                                    });
                                  }
                                  setEditedAcfFields(prev => ({
                                    ...prev,
                                    [field.name]: [...rows, emptyRow]
                                  }));
                                };
                                
                                const deleteRow = (index: number) => {
                                  setEditedAcfFields(prev => ({
                                    ...prev,
                                    [field.name]: rows.filter((_: any, i: number) => i !== index)
                                  }));
                                };
                                
                                const updateRowField = (index: number, sfName: string, newValue: any) => {
                                  setEditedAcfFields(prev => {
                                    const newFields = { ...prev };
                                    if (!Array.isArray(newFields[field.name])) {
                                      newFields[field.name] = [...rows];
                                    }
                                    if (!newFields[field.name][index]) {
                                      newFields[field.name][index] = { ...rows[index] };
                                    }
                                    newFields[field.name][index] = {
                                      ...newFields[field.name][index],
                                      [sfName]: newValue
                                    };
                                    return newFields;
                                  });
                                };
                                
                                const hasSubFields = field.subFields?.length > 0;
                                
                                const inferSubFieldsFromRow = (row: any): any[] => {
                                  if (!row || typeof row !== 'object') return [];
                                  return Object.keys(row).map(key => {
                                    const val = row[key];
                                    let inferredType = 'text';
                                    if (typeof val === 'number' || (typeof val === 'object' && val?.id)) {
                                      if (key.toLowerCase().includes('image') || key.toLowerCase().includes('photo') || key.toLowerCase().includes('img') || key.toLowerCase().includes('media')) {
                                        inferredType = 'image';
                                      }
                                    }
                                    if (typeof val === 'string' && (val.startsWith('http') && (val.includes('.jpg') || val.includes('.png') || val.includes('.webp') || val.includes('.jpeg')))) {
                                      inferredType = 'image';
                                    }
                                    if (typeof val === 'boolean') inferredType = 'true_false';
                                    if (typeof val === 'number' && !key.toLowerCase().includes('image')) inferredType = 'number';
                                    if (typeof val === 'string' && val.length > 100) inferredType = 'textarea';
                                    return { name: key, label: key, type: inferredType, key: key };
                                  });
                                };
                                
                                const effectiveSubFields = hasSubFields ? field.subFields : (rows.length > 0 ? inferSubFieldsFromRow(rows[0]) : []);
                                const hasEffectiveSubFields = effectiveSubFields.length > 0;
                                
                                return (
                                  <div className="space-y-2">
                                    {rows.length === 0 ? (
                                      <div className="text-xs text-muted-foreground italic p-2 border rounded bg-muted/20">
                                        Aucun élément
                                      </div>
                                    ) : !hasEffectiveSubFields ? (
                                      rows.map((row: any, index: number) => (
                                        <div key={index} className="border rounded-lg p-3 bg-muted/20 relative">
                                          <div className="flex items-center justify-between mb-2">
                                            <Badge variant="secondary" className="text-xs">
                                              Élément {index + 1}
                                            </Badge>
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="sm"
                                              className="h-6 w-6 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                                              onClick={() => deleteRow(index)}
                                            >
                                              <Trash2 className="w-3 h-3" />
                                            </Button>
                                          </div>
                                          <Textarea
                                            value={typeof row === 'object' ? JSON.stringify(row, null, 2) : String(row)}
                                            onChange={(e) => {
                                              try {
                                                const parsed = JSON.parse(e.target.value);
                                                setEditedAcfFields(prev => {
                                                  const newRows = [...rows];
                                                  newRows[index] = parsed;
                                                  return { ...prev, [field.name]: newRows };
                                                });
                                              } catch {
                                                setEditedAcfFields(prev => {
                                                  const newRows = [...rows];
                                                  newRows[index] = e.target.value;
                                                  return { ...prev, [field.name]: newRows };
                                                });
                                              }
                                            }}
                                            className="font-mono text-xs"
                                            rows={3}
                                          />
                                        </div>
                                      ))
                                    ) : (
                                      rows.map((row: any, index: number) => (
                                        <div key={index} className="border rounded-lg p-3 bg-muted/20 relative">
                                          <div className="flex items-center justify-between mb-2">
                                            <Badge variant="secondary" className="text-xs">
                                              Élément {index + 1}
                                            </Badge>
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="sm"
                                              className="h-6 w-6 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                                              onClick={() => deleteRow(index)}
                                            >
                                              <Trash2 className="w-3 h-3" />
                                            </Button>
                                          </div>
                                          <div className="grid grid-cols-2 gap-2">
                                            {effectiveSubFields.map((sf: any) => {
                                              const sfValue = row[sf.name];
                                              const fieldPath = `${field.name}.${index}.${sf.name}`;
                                              
                                              return (
                                                <div key={sf.key || sf.name} className={`space-y-1 ${sf.type === 'image' || sf.type === 'textarea' || sf.type === 'wysiwyg' ? 'col-span-2' : ''}`}>
                                                  <Label className="text-[10px] text-muted-foreground flex items-center gap-1">
                                                    {sf.label || sf.name}
                                                    <span className="text-[8px] opacity-50">({sf.type})</span>
                                                  </Label>
                                                  
                                                  {sf.type === 'image' ? (
                                                    <div className="flex items-center gap-2">
                                                      <Input
                                                        value={typeof sfValue === 'number' ? `ID: ${sfValue}` : (typeof sfValue === 'string' ? sfValue : (sfValue?.id ? `ID: ${sfValue.id}` : ''))}
                                                        className="text-xs h-8 flex-1"
                                                        onChange={(e) => {
                                                          const inputVal = e.target.value.replace(/^ID:\s*/, '');
                                                          const numVal = parseInt(inputVal);
                                                          updateRowField(index, sf.name, !isNaN(numVal) ? numVal : inputVal);
                                                        }}
                                                        placeholder="ID média ou URL"
                                                      />
                                                      {typeof sfValue === 'number' && (
                                                        <Badge variant="outline" className="text-[10px]">ID: {sfValue}</Badge>
                                                      )}
                                                      {(sfValue?.url || (typeof sfValue === 'string' && sfValue.startsWith('http'))) && (
                                                        <img 
                                                          src={typeof sfValue === 'string' ? sfValue : sfValue.url} 
                                                          alt="" 
                                                          className="w-8 h-8 object-cover rounded"
                                                        />
                                                      )}
                                                      <Button 
                                                        type="button" 
                                                        variant="outline" 
                                                        size="sm" 
                                                        className="h-8 px-2" 
                                                        disabled={uploadingField === fieldPath}
                                                        onClick={() => {
                                                          const input = document.createElement('input');
                                                          input.type = 'file';
                                                          input.accept = 'image/*';
                                                          input.onchange = async (e: any) => {
                                                            const file = e.target.files?.[0];
                                                            if (file && selectedSite) {
                                                              setUploadingField(fieldPath);
                                                              try {
                                                                const formData = new FormData();
                                                                formData.append('file', file);
                                                                const res = await fetch(`/api/wordpress-sites/${selectedSite.id}/upload-media`, {
                                                                  method: 'POST',
                                                                  body: formData,
                                                                  credentials: 'include',
                                                                });
                                                                if (!res.ok) throw new Error('Upload failed');
                                                                const data = await res.json();
                                                                if (data.success && data.mediaId) {
                                                                  updateRowField(index, sf.name, data.mediaId);
                                                                  toast({ title: "Image uploadée", description: `ID: ${data.mediaId}` });
                                                                } else {
                                                                  toast({ variant: "destructive", title: "Erreur", description: data.message || "Erreur d'upload" });
                                                                }
                                                              } catch (err) {
                                                                toast({ variant: "destructive", title: "Erreur", description: "Impossible d'uploader l'image" });
                                                              } finally {
                                                                setUploadingField(null);
                                                              }
                                                            }
                                                          };
                                                          input.click();
                                                        }}
                                                      >
                                                        {uploadingField === fieldPath ? (
                                                          <RefreshCw className="w-3 h-3 animate-spin" />
                                                        ) : (
                                                          <Upload className="w-3 h-3" />
                                                        )}
                                                      </Button>
                                                    </div>
                                                  ) : sf.type === 'textarea' || sf.type === 'wysiwyg' ? (
                                                    <Textarea
                                                      value={typeof sfValue === 'string' ? sfValue : ''}
                                                      onChange={(e) => updateRowField(index, sf.name, e.target.value)}
                                                      className="text-xs"
                                                      rows={2}
                                                    />
                                                  ) : sf.type === 'true_false' ? (
                                                    <Select
                                                      value={sfValue === true ? "true" : sfValue === false ? "false" : "empty"}
                                                      onValueChange={(v) => updateRowField(index, sf.name, v === "empty" ? null : v === "true")}
                                                    >
                                                      <SelectTrigger className="h-8 text-xs">
                                                        <SelectValue placeholder="..." />
                                                      </SelectTrigger>
                                                      <SelectContent>
                                                        <SelectItem value="empty">Non défini</SelectItem>
                                                        <SelectItem value="true">Oui</SelectItem>
                                                        <SelectItem value="false">Non</SelectItem>
                                                      </SelectContent>
                                                    </Select>
                                                  ) : sf.type === 'number' ? (
                                                    <Input
                                                      type="number"
                                                      value={typeof sfValue === 'number' ? sfValue : (typeof sfValue === 'string' ? sfValue : '')}
                                                      onChange={(e) => {
                                                        const val = e.target.value;
                                                        updateRowField(index, sf.name, val === '' ? '' : Number(val));
                                                      }}
                                                      className="text-xs h-8"
                                                    />
                                                  ) : sf.type === 'url' ? (
                                                    <Input
                                                      type="url"
                                                      value={typeof sfValue === 'string' ? sfValue : ''}
                                                      onChange={(e) => updateRowField(index, sf.name, e.target.value)}
                                                      className="text-xs h-8"
                                                      placeholder="https://..."
                                                    />
                                                  ) : (
                                                    <Input
                                                      value={typeof sfValue === 'string' || typeof sfValue === 'number' ? String(sfValue) : ''}
                                                      onChange={(e) => updateRowField(index, sf.name, e.target.value)}
                                                      className="text-xs h-8"
                                                    />
                                                  )}
                                                </div>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      ))
                                    )}
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      className="w-full mt-2"
                                      onClick={addRow}
                                    >
                                      <Plus className="w-3 h-3 mr-1" /> Ajouter un élément
                                    </Button>
                                  </div>
                                );
                              };
                              
                              return (
                                <div className="space-y-4">
                                  {fieldsToRender.map((field) => {
                                    const value = editedAcfFields[field.name];
                                    const showGroupHeader = hasSchemaFields && field.groupTitle !== currentGroup;
                                    if (showGroupHeader) currentGroup = field.groupTitle;
                                    
                                    return (
                                      <div key={field.name}>
                                        {showGroupHeader && (
                                          <div className="border-b pb-2 mb-3 mt-4 first:mt-0">
                                            <span className="text-xs font-semibold text-primary uppercase">{field.groupTitle}</span>
                                          </div>
                                        )}
                                        <div className="space-y-1">
                                          <Label className="text-xs font-medium text-muted-foreground flex items-center gap-2">
                                            {field.label}
                                            <Badge variant="outline" className="text-[10px] px-1">{field.type}</Badge>
                                          </Label>
                                          
                                          {field.type === 'group' ? (
                                            renderGroupField(field, value)
                                          ) : field.type === 'repeater' ? (
                                            renderRepeaterField(field, value)
                                          ) : field.type === 'wysiwyg' || field.type === 'textarea' || (typeof value === 'string' && value.length > 100) ? (
                                            <Textarea
                                              value={typeof value === 'string' ? value : ''}
                                              onChange={(e) => setEditedAcfFields(prev => ({
                                                ...prev,
                                                [field.name]: e.target.value
                                              }))}
                                              rows={4}
                                              placeholder={`Entrez ${field.label}...`}
                                            />
                                          ) : field.type === 'true_false' || typeof value === 'boolean' ? (
                                            <Select
                                              value={value === true ? "true" : value === false ? "false" : "empty"}
                                              onValueChange={(v) => setEditedAcfFields(prev => ({
                                                ...prev,
                                                [field.name]: v === "empty" ? null : v === "true"
                                              }))}
                                            >
                                              <SelectTrigger>
                                                <SelectValue placeholder="Sélectionner..." />
                                              </SelectTrigger>
                                              <SelectContent>
                                                <SelectItem value="empty">Non défini</SelectItem>
                                                <SelectItem value="true">Oui</SelectItem>
                                                <SelectItem value="false">Non</SelectItem>
                                              </SelectContent>
                                            </Select>
                                          ) : Array.isArray(value) ? (
                                            renderRepeaterField(field, value)
                                          ) : typeof value === 'object' && value !== null ? (
                                            <Textarea
                                              value={JSON.stringify(value, null, 2)}
                                              onChange={(e) => {
                                                try {
                                                  const parsed = JSON.parse(e.target.value);
                                                  setEditedAcfFields(prev => ({ ...prev, [field.name]: parsed }));
                                                } catch {}
                                              }}
                                              className="font-mono text-xs"
                                              rows={4}
                                            />
                                          ) : field.type === 'url' ? (
                                            <Input
                                              type="url"
                                              value={String(value || '')}
                                              onChange={(e) => setEditedAcfFields(prev => ({
                                                ...prev,
                                                [field.name]: e.target.value
                                              }))}
                                              placeholder="https://..."
                                            />
                                          ) : field.type === 'number' ? (
                                            <Input
                                              type="number"
                                              value={String(value || '')}
                                              onChange={(e) => setEditedAcfFields(prev => ({
                                                ...prev,
                                                [field.name]: e.target.value ? Number(e.target.value) : ''
                                              }))}
                                              placeholder="0"
                                            />
                                          ) : field.type === 'image' ? (
                                            <div className="space-y-2">
                                              <div className="flex items-center gap-2">
                                                <Input
                                                  value={typeof value === 'number' ? `ID: ${value}` : (typeof value === 'string' ? value : (value?.id ? `ID: ${value.id}` : ''))}
                                                  onChange={(e) => {
                                                    const inputVal = e.target.value.replace(/^ID:\s*/, '');
                                                    const numVal = parseInt(inputVal);
                                                    setEditedAcfFields(prev => ({
                                                      ...prev,
                                                      [field.name]: !isNaN(numVal) ? numVal : inputVal
                                                    }));
                                                  }}
                                                  placeholder="ID média ou URL"
                                                  className="flex-1"
                                                />
                                                {(value?.url || (typeof value === 'string' && value.startsWith('http'))) && (
                                                  <img 
                                                    src={typeof value === 'string' ? value : value.url} 
                                                    alt="" 
                                                    className="w-12 h-12 object-cover rounded"
                                                  />
                                                )}
                                              </div>
                                              <div className="flex items-center gap-2">
                                                <label className="cursor-pointer">
                                                  <input
                                                    type="file"
                                                    accept="image/*"
                                                    className="hidden"
                                                    onChange={(e) => {
                                                      const file = e.target.files?.[0];
                                                      if (file) handleImageUpload(field.name, file);
                                                    }}
                                                    disabled={uploadingField === field.name}
                                                  />
                                                  <Button 
                                                    type="button" 
                                                    variant="outline" 
                                                    size="sm"
                                                    disabled={uploadingField === field.name}
                                                    asChild
                                                  >
                                                    <span>
                                                      {uploadingField === field.name ? (
                                                        <><RefreshCw className="w-3 h-3 mr-1 animate-spin" /> Upload...</>
                                                      ) : (
                                                        <><Upload className="w-3 h-3 mr-1" /> Uploader une image</>
                                                      )}
                                                    </span>
                                                  </Button>
                                                </label>
                                                <span className="text-xs text-muted-foreground">
                                                  L'image sera uploadée vers WordPress
                                                </span>
                                              </div>
                                            </div>
                                          ) : (
                                            <Input
                                              value={String(value || '')}
                                              onChange={(e) => setEditedAcfFields(prev => ({
                                                ...prev,
                                                [field.name]: e.target.value
                                              }))}
                                              placeholder={`Entrez ${field.label}...`}
                                            />
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              );
                            })()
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

                  <TabsContent value="acf-schema" className="mt-4">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/30">
                        <div>
                          <h4 className="font-medium flex items-center gap-2">
                            <FileJson className="w-4 h-4" />
                            Importer un schéma ACF
                          </h4>
                          <p className="text-sm text-muted-foreground mt-1">
                            Importez le fichier JSON exporté depuis ACF → Outils → Exporter les groupes de champs
                          </p>
                        </div>
                        <div>
                          <input
                            type="file"
                            id="acf-schema-import"
                            accept=".json"
                            className="hidden"
                            onChange={handleAcfSchemaImport}
                          />
                          <Button
                            variant="outline"
                            onClick={() => document.getElementById('acf-schema-import')?.click()}
                            disabled={importAcfSchemaMutation.isPending}
                          >
                            <Upload className="w-4 h-4 mr-2" />
                            {importAcfSchemaMutation.isPending ? 'Import...' : 'Importer JSON'}
                          </Button>
                        </div>
                      </div>

                      {acfSchema && Object.keys(acfSchema).length > 0 ? (
                        <div className="space-y-4">
                          <h4 className="font-medium">Groupes de champs importés</h4>
                          {Object.entries(acfSchema).map(([groupKey, group]: [string, any]) => (
                            <Card key={groupKey} className="p-4">
                              <div className="flex items-center gap-2 mb-3">
                                <Database className="w-4 h-4 text-primary" />
                                <span className="font-medium">{group.title}</span>
                                <Badge variant="secondary">{group.fields?.length || 0} champs</Badge>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                {(group.fields || []).map((field: any) => (
                                  <div key={field.key} className="text-xs p-2 bg-muted/50 rounded flex items-center justify-between">
                                    <div>
                                      <span className="font-medium">{field.label || field.name}</span>
                                      <span className="text-muted-foreground ml-2">({field.name})</span>
                                    </div>
                                    <Badge variant="outline" className="text-[10px]">{field.type}</Badge>
                                  </div>
                                ))}
                              </div>
                              {(group.fields || []).some((f: any) => f.subFields?.length > 0) && (
                                <div className="mt-3 pt-3 border-t">
                                  <span className="text-xs text-muted-foreground">Sous-champs (groupes/repeaters):</span>
                                  {(group.fields || []).filter((f: any) => f.subFields?.length > 0).map((field: any) => (
                                    <div key={field.key} className="mt-2 ml-4">
                                      <span className="text-xs font-medium">{field.label}:</span>
                                      <div className="grid grid-cols-3 gap-1 mt-1">
                                        {field.subFields.map((sf: any) => (
                                          <div key={sf.key} className="text-[10px] p-1 bg-muted rounded">
                                            {sf.label || sf.name}
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </Card>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-12 text-muted-foreground">
                          <FileJson className="w-12 h-12 mx-auto mb-4 opacity-50" />
                          <p>Aucun schéma ACF importé</p>
                          <p className="text-sm mt-2">
                            Importez un fichier JSON pour définir les champs attendus
                          </p>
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
