import { useState, useMemo } from "react";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Image, Plus, Edit, Trash2, Save, X, Eye, 
  Palette, Square, RectangleHorizontal, RectangleVertical, 
  RefreshCw, Sparkles, Variable
} from "lucide-react";
import type { ImagePromptTemplate } from "@shared/schema";
import { IMAGE_PROMPT_CATEGORIES, IMAGE_PROMPT_VARIABLES } from "@shared/schema";

const ASPECT_RATIOS = [
  { value: "1:1", label: "Carré (1:1)", icon: Square },
  { value: "16:9", label: "Paysage (16:9)", icon: RectangleHorizontal },
  { value: "9:16", label: "Portrait (9:16)", icon: RectangleVertical },
  { value: "4:3", label: "Standard (4:3)", icon: RectangleHorizontal },
  { value: "3:4", label: "Portrait (3:4)", icon: RectangleVertical },
];

const STYLES = [
  { value: "none", label: "Aucun (par défaut)" },
  { value: "realistic", label: "Réaliste" },
  { value: "cartoon", label: "Cartoon" },
  { value: "illustration", label: "Illustration" },
  { value: "minimalist", label: "Minimaliste" },
  { value: "3d", label: "3D" },
  { value: "vintage", label: "Vintage" },
  { value: "watercolor", label: "Aquarelle" },
];

export default function ImagePromptsAdmin() {
  const { toast } = useToast();
  const [selectedTemplate, setSelectedTemplate] = useState<ImagePromptTemplate | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  
  const [formData, setFormData] = useState({
    name: "",
    category: "general",
    description: "",
    promptTemplate: "",
    negativePrompt: "",
    aspectRatio: "1:1",
    style: "none",
    isActive: true,
  });

  const { data: templates = [], isLoading } = useQuery<ImagePromptTemplate[]>({
    queryKey: ["/api/image-prompts"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("POST", "/api/image-prompts", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/image-prompts"] });
      toast({ title: "Template créé", description: "Le template a été créé avec succès" });
      resetForm();
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de créer le template", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      return apiRequest("PUT", `/api/image-prompts/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/image-prompts"] });
      toast({ title: "Template modifié", description: "Le template a été modifié avec succès" });
      resetForm();
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de modifier le template", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/image-prompts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/image-prompts"] });
      toast({ title: "Template supprimé", description: "Le template a été supprimé" });
      setSelectedTemplate(null);
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de supprimer le template", variant: "destructive" });
    },
  });

  const detectedVariables = useMemo(() => {
    const regex = /\{\{([^}]+)\}\}/g;
    const variables = new Set<string>();
    let match;
    while ((match = regex.exec(formData.promptTemplate)) !== null) {
      variables.add(match[1]);
    }
    return Array.from(variables);
  }, [formData.promptTemplate]);

  const resetForm = () => {
    setFormData({
      name: "",
      category: "general",
      description: "",
      promptTemplate: "",
      negativePrompt: "",
      aspectRatio: "1:1",
      style: "none",
      isActive: true,
    });
    setIsEditing(false);
    setIsCreating(false);
    setSelectedTemplate(null);
  };

  const handleEdit = (template: ImagePromptTemplate) => {
    setSelectedTemplate(template);
    setFormData({
      name: template.name,
      category: template.category,
      description: template.description || "",
      promptTemplate: template.promptTemplate,
      negativePrompt: template.negativePrompt || "",
      aspectRatio: template.aspectRatio || "1:1",
      style: template.style || "none",
      isActive: template.isActive ?? true,
    });
    setIsEditing(true);
    setIsCreating(false);
  };

  const handleSave = () => {
    if (!formData.name.trim()) {
      toast({ title: "Erreur", description: "Le nom est obligatoire", variant: "destructive" });
      return;
    }
    if (!formData.promptTemplate.trim()) {
      toast({ title: "Erreur", description: "Le template de prompt est obligatoire", variant: "destructive" });
      return;
    }
    if (!formData.category) {
      toast({ title: "Erreur", description: "La catégorie est obligatoire", variant: "destructive" });
      return;
    }
    const validRatios = ["1:1", "16:9", "9:16", "4:3", "3:4"];
    if (!validRatios.includes(formData.aspectRatio)) {
      toast({ title: "Erreur", description: "Format invalide", variant: "destructive" });
      return;
    }

    const data = { ...formData };

    if (isCreating) {
      createMutation.mutate(data);
    } else if (selectedTemplate) {
      updateMutation.mutate({ id: selectedTemplate.id, data });
    }
  };

  const insertVariable = (variable: string) => {
    setFormData(prev => ({
      ...prev,
      promptTemplate: prev.promptTemplate + variable
    }));
  };

  const getCategoryLabel = (category: string) => {
    const cat = IMAGE_PROMPT_CATEGORIES.find(c => c.value === category);
    return cat ? cat.label : category;
  };

  const groupedTemplates = IMAGE_PROMPT_CATEGORIES.map(cat => ({
    ...cat,
    templates: templates.filter(t => t.category === cat.value),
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
          <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center">
            <Image className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Prompts Images IA</h1>
            <p className="text-muted-foreground">Gérez les templates de prompts pour la génération d'images</p>
          </div>
        </div>
        <Button 
          onClick={() => { resetForm(); setIsCreating(true); }}
          data-testid="button-create-image-prompt"
        >
          <Plus className="h-4 w-4 mr-2" />
          Nouveau Template
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Templates par catégorie</CardTitle>
              <CardDescription>{templates.length} template(s) configuré(s)</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[600px]">
                <Tabs defaultValue="general" className="w-full">
                  <TabsList className="w-full flex flex-wrap h-auto p-1 mx-2 gap-1" style={{ width: 'calc(100% - 16px)' }}>
                    {IMAGE_PROMPT_CATEGORIES.map(cat => (
                      <TabsTrigger key={cat.value} value={cat.value} className="text-xs py-1.5 px-2">
                        {cat.label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                  {IMAGE_PROMPT_CATEGORIES.map(cat => (
                    <TabsContent key={cat.value} value={cat.value} className="mt-2 px-2">
                      {groupedTemplates.find(g => g.value === cat.value)?.templates.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <Image className="h-8 w-8 mx-auto mb-2 opacity-50" />
                          <p className="text-sm">Aucun template dans cette catégorie</p>
                        </div>
                      ) : (
                        <div className="space-y-2 pb-4">
                          {groupedTemplates.find(g => g.value === cat.value)?.templates.map(template => (
                            <div
                              key={template.id}
                              className={`p-3 rounded-lg border cursor-pointer transition-all hover:border-primary/50 ${
                                selectedTemplate?.id === template.id ? 'border-primary bg-primary/5' : ''
                              }`}
                              onClick={() => handleEdit(template)}
                              data-testid={`template-item-${template.id}`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium truncate">{template.name}</span>
                                    {!template.isActive && (
                                      <Badge variant="outline" className="text-xs">Inactif</Badge>
                                    )}
                                  </div>
                                  {template.description && (
                                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                      {template.description}
                                    </p>
                                  )}
                                </div>
                                <Badge variant="secondary" className="text-xs shrink-0">
                                  {template.aspectRatio}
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
                        Nouveau Template
                      </>
                    ) : (
                      <>
                        <Edit className="h-5 w-5" />
                        Modifier le Template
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
                      data-testid="button-save-image-prompt"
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
                    <Label htmlFor="name">Nom du template *</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Logo moderne minimaliste"
                      data-testid="input-image-prompt-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Catégorie</Label>
                    <Select
                      value={formData.category}
                      onValueChange={(v) => setFormData({ ...formData, category: v })}
                    >
                      <SelectTrigger data-testid="select-image-prompt-category">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {IMAGE_PROMPT_CATEGORIES.map(cat => (
                          <SelectItem key={cat.value} value={cat.value}>
                            {cat.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Décrivez l'utilisation de ce template..."
                    className="min-h-[60px]"
                    data-testid="input-image-prompt-description"
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Format</Label>
                    <Select
                      value={formData.aspectRatio}
                      onValueChange={(v) => setFormData({ ...formData, aspectRatio: v })}
                    >
                      <SelectTrigger data-testid="select-aspect-ratio">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ASPECT_RATIOS.map(ratio => (
                          <SelectItem key={ratio.value} value={ratio.value}>
                            <div className="flex items-center gap-2">
                              <ratio.icon className="h-4 w-4" />
                              {ratio.label}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Style</Label>
                    <Select
                      value={formData.style}
                      onValueChange={(v) => setFormData({ ...formData, style: v })}
                    >
                      <SelectTrigger data-testid="select-style">
                        <SelectValue placeholder="Aucun" />
                      </SelectTrigger>
                      <SelectContent>
                        {STYLES.map(style => (
                          <SelectItem key={style.value} value={style.value}>
                            {style.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2 flex flex-col justify-end">
                    <div className="flex items-center gap-2 p-2 bg-muted/50 rounded-lg h-10">
                      <Switch
                        checked={formData.isActive}
                        onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                        data-testid="switch-image-prompt-active"
                      />
                      <Label className="text-sm">Actif</Label>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="promptTemplate">Template du Prompt *</Label>
                    <div className="flex items-center gap-1">
                      <Badge variant="outline" className="text-xs">
                        <Variable className="h-3 w-3 mr-1" />
                        Variables détectées: {detectedVariables.length}
                      </Badge>
                    </div>
                  </div>
                  <Textarea
                    id="promptTemplate"
                    value={formData.promptTemplate}
                    onChange={(e) => setFormData({ ...formData, promptTemplate: e.target.value })}
                    placeholder="A modern {{style}} logo for {{marque}}, featuring {{sujet}}, with {{couleurs}} color palette, {{ambiance}} atmosphere, professional design, high quality"
                    className="min-h-[150px] font-mono text-sm"
                    data-testid="textarea-prompt-template"
                  />
                  
                  <div className="flex flex-wrap gap-1 mt-2">
                    <span className="text-xs text-muted-foreground mr-2">Insérer une variable:</span>
                    {IMAGE_PROMPT_VARIABLES.map(v => (
                      <Button
                        key={v.key}
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-6 text-xs px-2"
                        onClick={() => insertVariable(v.key)}
                        title={v.description}
                      >
                        {v.key}
                      </Button>
                    ))}
                  </div>

                  {detectedVariables.length > 0 && (
                    <div className="p-3 bg-blue-50 dark:bg-blue-950 rounded-lg mt-2">
                      <div className="flex items-center gap-2 mb-2">
                        <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        <span className="text-sm font-medium text-blue-600 dark:text-blue-400">
                          Variables détectées automatiquement
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {detectedVariables.map(v => (
                          <Badge key={v} variant="secondary" className="text-xs">
                            {`{{${v}}}`}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="negativePrompt">Prompt Négatif (optionnel)</Label>
                  <Textarea
                    id="negativePrompt"
                    value={formData.negativePrompt}
                    onChange={(e) => setFormData({ ...formData, negativePrompt: e.target.value })}
                    placeholder="blurry, low quality, distorted, ugly, bad anatomy..."
                    className="min-h-[80px] font-mono text-sm"
                    data-testid="textarea-negative-prompt"
                  />
                  <p className="text-xs text-muted-foreground">
                    Éléments à éviter dans l'image générée
                  </p>
                </div>

                {selectedTemplate && !isCreating && (
                  <div className="flex justify-end pt-4 border-t">
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => deleteMutation.mutate(selectedTemplate.id)}
                      disabled={deleteMutation.isPending}
                      data-testid="button-delete-image-prompt"
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      Supprimer ce template
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card className="h-full">
              <CardContent className="flex flex-col items-center justify-center h-96 text-center">
                <Image className="h-16 w-16 text-muted-foreground/30 mb-4" />
                <h3 className="text-lg font-medium">Sélectionnez un template</h3>
                <p className="text-muted-foreground text-sm max-w-md mt-2">
                  Cliquez sur un template dans la liste pour le modifier, ou créez-en un nouveau avec le bouton ci-dessus.
                </p>
                <Button 
                  className="mt-4"
                  onClick={() => { resetForm(); setIsCreating(true); }}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Créer un template
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Variable className="h-5 w-5" />
            Variables disponibles
          </CardTitle>
          <CardDescription>
            Utilisez ces variables dans vos templates pour créer des prompts dynamiques
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Variable</TableHead>
                <TableHead>Label</TableHead>
                <TableHead>Description</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {IMAGE_PROMPT_VARIABLES.map(v => (
                <TableRow key={v.key}>
                  <TableCell className="font-mono text-sm">{v.key}</TableCell>
                  <TableCell className="font-medium">{v.label}</TableCell>
                  <TableCell className="text-muted-foreground">{v.description}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
