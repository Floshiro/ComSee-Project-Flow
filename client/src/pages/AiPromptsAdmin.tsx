import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Bot, Plus, Edit, Trash2, Save, X, Eye, MessageSquare, 
  Settings, Sparkles, FileText, Layout, Search, RefreshCw
} from "lucide-react";
import type { AiPrompt } from "@shared/schema";

const CATEGORIES = [
  { value: "seo", label: "SEO", icon: Search },
  { value: "contenu", label: "Contenu", icon: FileText },
  { value: "wireframe", label: "Wireframe", icon: Layout },
  { value: "général", label: "Général", icon: Bot },
];

const MODELS = [
  { value: "gpt-4o", label: "GPT-4o (Recommandé)" },
  { value: "gpt-4o-mini", label: "GPT-4o Mini (Économique)" },
  { value: "gpt-4-turbo", label: "GPT-4 Turbo" },
];

export default function AiPromptsAdmin() {
  const { toast } = useToast();
  const [selectedPrompt, setSelectedPrompt] = useState<AiPrompt | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  
  const [formData, setFormData] = useState({
    name: "",
    label: "",
    description: "",
    category: "general",
    systemPrompt: "",
    userPromptTemplate: "",
    model: "gpt-4o",
    temperature: "0.7",
    maxTokens: "",
    isActive: true,
  });

  const { data: prompts = [], isLoading } = useQuery<AiPrompt[]>({
    queryKey: ["/api/ai-prompts"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("POST", "/api/ai-prompts", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ai-prompts"] });
      toast({ title: "Prompt créé", description: "Le prompt a été créé avec succès" });
      resetForm();
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de créer le prompt", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      return apiRequest("PUT", `/api/ai-prompts/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ai-prompts"] });
      toast({ title: "Prompt modifié", description: "Le prompt a été modifié avec succès" });
      resetForm();
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de modifier le prompt", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/ai-prompts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ai-prompts"] });
      toast({ title: "Prompt supprimé", description: "Le prompt a été supprimé" });
      setSelectedPrompt(null);
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de supprimer le prompt", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      label: "",
      description: "",
      category: "general",
      systemPrompt: "",
      userPromptTemplate: "",
      model: "gpt-4o",
      temperature: "0.7",
      maxTokens: "",
      isActive: true,
    });
    setIsEditing(false);
    setIsCreating(false);
    setSelectedPrompt(null);
  };

  const handleEdit = (prompt: AiPrompt) => {
    setSelectedPrompt(prompt);
    setFormData({
      name: prompt.name,
      label: prompt.label,
      description: prompt.description || "",
      category: prompt.category,
      systemPrompt: prompt.systemPrompt,
      userPromptTemplate: prompt.userPromptTemplate,
      model: prompt.model,
      temperature: prompt.temperature?.toString() || "0.7",
      maxTokens: prompt.maxTokens?.toString() || "",
      isActive: prompt.isActive ?? true,
    });
    setIsEditing(true);
    setIsCreating(false);
  };

  const handleSave = () => {
    const data = {
      ...formData,
      temperature: formData.temperature,
      maxTokens: formData.maxTokens ? parseInt(formData.maxTokens) : null,
    };

    if (isCreating) {
      createMutation.mutate(data);
    } else if (selectedPrompt) {
      updateMutation.mutate({ id: selectedPrompt.id, data });
    }
  };

  const getCategoryIcon = (category: string) => {
    const cat = CATEGORIES.find(c => c.value === category);
    return cat ? cat.icon : Bot;
  };

  const getCategoryLabel = (category: string) => {
    const cat = CATEGORIES.find(c => c.value === category);
    return cat ? cat.label : category;
  };

  const groupedPrompts = CATEGORIES.map(cat => ({
    ...cat,
    prompts: prompts.filter(p => p.category === cat.value),
  }));

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
            <Bot className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Prompts ChatGPT</h1>
            <p className="text-muted-foreground">Gérez les prompts envoyés à l'IA</p>
          </div>
        </div>
        <Button 
          onClick={() => { resetForm(); setIsCreating(true); }}
          data-testid="button-create-prompt"
        >
          <Plus className="h-4 w-4 mr-2" />
          Nouveau Prompt
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Prompts par catégorie</CardTitle>
              <CardDescription>{prompts.length} prompt(s) configuré(s)</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[600px]">
                <Tabs defaultValue="seo" className="w-full">
                  <TabsList className="w-full grid grid-cols-4 h-auto p-1 mx-2" style={{ width: 'calc(100% - 16px)' }}>
                    {CATEGORIES.map(cat => (
                      <TabsTrigger key={cat.value} value={cat.value} className="text-xs py-2">
                        <cat.icon className="h-3 w-3 mr-1" />
                        {cat.label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                  {CATEGORIES.map(cat => (
                    <TabsContent key={cat.value} value={cat.value} className="mt-2 px-2">
                      {groupedPrompts.find(g => g.value === cat.value)?.prompts.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <cat.icon className="h-8 w-8 mx-auto mb-2 opacity-50" />
                          <p className="text-sm">Aucun prompt dans cette catégorie</p>
                        </div>
                      ) : (
                        <div className="space-y-2 pb-4">
                          {groupedPrompts.find(g => g.value === cat.value)?.prompts.map(prompt => (
                            <div
                              key={prompt.id}
                              className={`p-3 rounded-lg border cursor-pointer transition-all hover:border-primary/50 ${
                                selectedPrompt?.id === prompt.id ? 'border-primary bg-primary/5' : ''
                              }`}
                              onClick={() => handleEdit(prompt)}
                              data-testid={`prompt-item-${prompt.id}`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium truncate">{prompt.label}</span>
                                    {!prompt.isActive && (
                                      <Badge variant="outline" className="text-xs">Inactif</Badge>
                                    )}
                                  </div>
                                  <p className="text-xs text-muted-foreground mt-0.5 font-mono">
                                    {prompt.name}
                                  </p>
                                  {prompt.description && (
                                    <p className="text-xs text-blue-600 dark:text-blue-400 mt-1 line-clamp-2">
                                      {prompt.description}
                                    </p>
                                  )}
                                </div>
                                <Badge variant="secondary" className="text-xs shrink-0">
                                  {prompt.model}
                                </Badge>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </TabsContent>
                  ))}
                </Tabs>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          {(isEditing || isCreating) ? (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    {isCreating ? (
                      <>
                        <Plus className="h-5 w-5" />
                        Nouveau Prompt
                      </>
                    ) : (
                      <>
                        <Edit className="h-5 w-5" />
                        Modifier le Prompt
                      </>
                    )}
                  </CardTitle>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={resetForm}>
                      <X className="h-4 w-4 mr-1" />
                      Annuler
                    </Button>
                    <Button 
                      size="sm" 
                      onClick={handleSave}
                      disabled={createMutation.isPending || updateMutation.isPending}
                      data-testid="button-save-prompt"
                    >
                      <Save className="h-4 w-4 mr-1" />
                      Enregistrer
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Identifiant unique *</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="article_ideas"
                      data-testid="input-prompt-name"
                    />
                    <p className="text-xs text-muted-foreground">Utilisé dans le code pour appeler ce prompt</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="label">Nom affiché *</Label>
                    <Input
                      id="label"
                      value={formData.label}
                      onChange={(e) => setFormData({ ...formData, label: e.target.value })}
                      placeholder="Génération d'idées d'articles"
                      data-testid="input-prompt-label"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description / Où est-il utilisé ?</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Ex: Génère des idées d'articles. Utilisé dans: Outils SEO > Générateur d'articles > Bouton 'Générer des idées'"
                    className="min-h-[80px]"
                    data-testid="input-prompt-description"
                  />
                  <p className="text-xs text-blue-600 dark:text-blue-400">
                    Indiquez clairement où ce prompt est utilisé dans l'application pour faciliter la maintenance.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Catégorie</Label>
                    <Select
                      value={formData.category}
                      onValueChange={(v) => setFormData({ ...formData, category: v })}
                    >
                      <SelectTrigger data-testid="select-prompt-category">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map(cat => (
                          <SelectItem key={cat.value} value={cat.value}>
                            <div className="flex items-center gap-2">
                              <cat.icon className="h-4 w-4" />
                              {cat.label}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Modèle</Label>
                    <Select
                      value={formData.model}
                      onValueChange={(v) => setFormData({ ...formData, model: v })}
                    >
                      <SelectTrigger data-testid="select-prompt-model">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MODELS.map(model => (
                          <SelectItem key={model.value} value={model.value}>
                            {model.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="temperature">Température</Label>
                    <Input
                      id="temperature"
                      type="number"
                      step="0.1"
                      min="0"
                      max="2"
                      value={formData.temperature}
                      onChange={(e) => setFormData({ ...formData, temperature: e.target.value })}
                      data-testid="input-prompt-temperature"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <div>
                    <Label className="text-base">Prompt actif</Label>
                    <p className="text-sm text-muted-foreground">Désactivez pour empêcher l'utilisation</p>
                  </div>
                  <Switch
                    checked={formData.isActive}
                    onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                    data-testid="switch-prompt-active"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="systemPrompt">Prompt Système *</Label>
                    <Badge variant="outline" className="text-xs">
                      <MessageSquare className="h-3 w-3 mr-1" />
                      role: system
                    </Badge>
                  </div>
                  <Textarea
                    id="systemPrompt"
                    value={formData.systemPrompt}
                    onChange={(e) => setFormData({ ...formData, systemPrompt: e.target.value })}
                    placeholder="Tu es un expert SEO. Tu génères des idées d'articles..."
                    className="min-h-[200px] font-mono text-sm"
                    data-testid="textarea-system-prompt"
                  />
                  <p className="text-xs text-muted-foreground">Instructions données au modèle pour définir son comportement</p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="userPromptTemplate">Template Prompt Utilisateur *</Label>
                    <Badge variant="outline" className="text-xs">
                      <Sparkles className="h-3 w-3 mr-1" />
                      Variables: {"{{keyword}}"}, {"{{context}}"}, {"{{count}}"}
                    </Badge>
                  </div>
                  <Textarea
                    id="userPromptTemplate"
                    value={formData.userPromptTemplate}
                    onChange={(e) => setFormData({ ...formData, userPromptTemplate: e.target.value })}
                    placeholder="Génère {{count}} idées d'articles pour le mot-clé {{keyword}}..."
                    className="min-h-[150px] font-mono text-sm"
                    data-testid="textarea-user-prompt"
                  />
                  <p className="text-xs text-muted-foreground">
                    Utilisez {"{{variable}}"} pour les valeurs dynamiques. Ex: {"{{keyword}}"}, {"{{clientContext}}"}, {"{{numberOfIdeas}}"}
                  </p>
                </div>

                {selectedPrompt && !isCreating && (
                  <div className="flex justify-end pt-4 border-t">
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => deleteMutation.mutate(selectedPrompt.id)}
                      disabled={deleteMutation.isPending}
                      data-testid="button-delete-prompt"
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      Supprimer ce prompt
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card className="h-full">
              <CardContent className="flex flex-col items-center justify-center h-96 text-center">
                <Bot className="h-16 w-16 text-muted-foreground/30 mb-4" />
                <h3 className="text-lg font-medium">Sélectionnez un prompt</h3>
                <p className="text-muted-foreground text-sm max-w-md mt-2">
                  Cliquez sur un prompt dans la liste pour le modifier, ou créez-en un nouveau avec le bouton ci-dessus.
                </p>
                <Button 
                  className="mt-4"
                  onClick={() => { resetForm(); setIsCreating(true); }}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Créer un prompt
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Aperçu du Prompt</DialogTitle>
            <DialogDescription>Visualisation du prompt complet</DialogDescription>
          </DialogHeader>
          {selectedPrompt && (
            <div className="space-y-4">
              <div className="p-4 bg-blue-50 dark:bg-blue-950 rounded-lg">
                <Label className="text-blue-600 dark:text-blue-400">System Prompt</Label>
                <pre className="mt-2 text-sm whitespace-pre-wrap font-mono">{selectedPrompt.systemPrompt}</pre>
              </div>
              <div className="p-4 bg-green-50 dark:bg-green-950 rounded-lg">
                <Label className="text-green-600 dark:text-green-400">User Prompt Template</Label>
                <pre className="mt-2 text-sm whitespace-pre-wrap font-mono">{selectedPrompt.userPromptTemplate}</pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
