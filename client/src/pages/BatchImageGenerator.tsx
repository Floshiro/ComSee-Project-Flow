import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  Image, Plus, Trash2, Copy, Check, Wand2, RefreshCw, Download, Upload,
  FileSpreadsheet, Eye, List, Grid, Settings, Layers, ChevronDown, ChevronUp
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import * as XLSX from "xlsx";

interface ConfigParams {
  format: string;
  basePrompt: string;
  negativePrompt: string;
}

interface TemplateConfig {
  id: string;
  name: string;
  description: string;
  basePrompt: string;
}

const DEFAULT_TEMPLATES: TemplateConfig[] = [
  { 
    id: "A", 
    name: "Soins visage non invasifs",
    description: "Hydrafacial, Peeling, LED, Microneedling",
    basePrompt: "Portrait of a beautiful elegant woman in a premium aesthetic clinic, natural glowing skin, minimal makeup, serene expression. Non-invasive facial treatment atmosphere, gentle and relaxing. The environment is luxurious, minimalist interior, soft lighting. Cinematic photography, 8k, masterpiece."
  },
  { 
    id: "B", 
    name: "Injections et soins ciblés",
    description: "Acide hyaluronique, Skinbooster, Lèvres",
    basePrompt: "Portrait of a beautiful elegant woman in a premium aesthetic clinic, natural glowing skin, minimal makeup, serene expression. Focus on targeted treatment areas without visible needles or syringes. Luxurious clinical environment, soft white and warm beige tones. Professional medical aesthetics photography, 8k, masterpiece."
  },
  { 
    id: "C", 
    name: "Traitements technologiques",
    description: "Laser, HIFU, Radiofréquence, Fils tenseurs",
    basePrompt: "Portrait of a beautiful elegant woman in a premium aesthetic clinic receiving advanced technology treatment. Medical device visible but non-threatening, professional and modern. High-tech clinical environment, sleek and premium. Professional medical photography, 8k, masterpiece."
  },
  { 
    id: "D", 
    name: "Soins corps",
    description: "Emsculpt, HIFU corps, Remodelage",
    basePrompt: "Professional body treatment photography in a premium aesthetic clinic. Patient in neutral athletic wear, tasteful and non-suggestive. Focus on treatment area (abdomen, arms, legs). Modern clinical environment, luxury spa atmosphere. Professional medical photography, 8k, masterpiece."
  },
];

interface Composition {
  id: number;
  description: string;
}

interface Theme {
  id: string;
  name: string;
  template: string;
  zone: string;
  subject: string;
  notes: string;
  selected: boolean;
}

interface GeneratedPrompt {
  id: string;
  theme: string;
  variante: number;
  composition: string;
  zone: string;
  subject: string;
  prompt: string;
  status: "pending" | "generating" | "done" | "error";
}

const DEFAULT_COMPOSITIONS: Composition[] = [
  { id: 1, description: "Portrait près de la zone. Cadrage face/3-4, espace négatif." },
  { id: 2, description: "Macro clean sur la zone en bord cadre, ambiance clinique premium." },
  { id: 3, description: "Consultation premium: zoom sur la zone, clinique moderne." },
  { id: 4, description: "Still-life premium: arrière-plan clinique flou, rendu luxe." },
];

const DEFAULT_CONFIG: ConfigParams = {
  format: "1:1",
  basePrompt: "Portrait of a beautiful elegant woman in a premium aesthetic clinic, natural glowing skin, minimal makeup, serene expression. The environment is luxurious, minimalist interior, marble and wood textures, soft white and warm beige color palette. Cinematic lighting, soft shadows, depth of field, photorealistic, Vogue editorial style, 8k, masterpiece.",
  negativePrompt: "no Text, no watermark, no copyright, no painting, no illustration, no cartoon, no low quality, no blurry, no noise, no grain, no distorted features, no bad anatomy, no bad hands, no dark shadows, no harsh contrast",
};

export default function BatchImageGenerator() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("config");
  const [config, setConfig] = useState<ConfigParams>(DEFAULT_CONFIG);
  const [templates, setTemplates] = useState<TemplateConfig[]>(DEFAULT_TEMPLATES);
  const [compositions, setCompositions] = useState<Composition[]>(DEFAULT_COMPOSITIONS);
  const [themes, setThemes] = useState<Theme[]>([]);
  const [generatedPrompts, setGeneratedPrompts] = useState<GeneratedPrompt[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [expandedTemplate, setExpandedTemplate] = useState<string | null>(null);

  const updateTemplate = (id: string, field: keyof TemplateConfig, value: string) => {
    setTemplates(templates.map(t => t.id === id ? { ...t, [field]: value } : t));
  };

  const getTemplatePrompt = (templateId: string): string => {
    const template = templates.find(t => t.id === templateId);
    return template?.basePrompt || config.basePrompt;
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);

      let importedThemesCount = 0;
      let importedCompositionsCount = 0;
      let importedTemplatesCount = 0;

      if (workbook.SheetNames.includes("Templates")) {
        const templatesSheet = workbook.Sheets["Templates"];
        const templatesData = XLSX.utils.sheet_to_json<any[]>(templatesSheet, { header: 1 });
        const newTemplates: TemplateConfig[] = [...templates];
        templatesData.slice(1).forEach((row: any[]) => {
          if (row[0]) {
            const templateId = String(row[0]).toUpperCase();
            const existingIdx = newTemplates.findIndex(t => t.id === templateId);
            const templateData: TemplateConfig = {
              id: templateId,
              name: row[1] || `Template ${templateId}`,
              description: row[2] || "",
              basePrompt: row[3] || "",
            };
            if (existingIdx >= 0) {
              newTemplates[existingIdx] = templateData;
            } else {
              newTemplates.push(templateData);
            }
            importedTemplatesCount++;
          }
        });
        setTemplates(newTemplates);
      }

      if (workbook.SheetNames.includes("Config")) {
        const configSheet = workbook.Sheets["Config"];
        const configData = XLSX.utils.sheet_to_json<string[]>(configSheet, { header: 1 });
        const configMap: Record<string, string> = {};
        configData.forEach((row: string[]) => {
          if (row[0] && row[1]) {
            configMap[row[0]] = row[1];
          }
        });
        
        let basePrompt = configMap["Base prompt (commun)"];
        if (!basePrompt) {
          const parts: string[] = [];
          if (configMap["Style"]) parts.push(configMap["Style"]);
          if (configMap["Fond"]) parts.push(configMap["Fond"]);
          if (configMap["Lumière"]) parts.push(configMap["Lumière"]);
          basePrompt = parts.join(" ") || DEFAULT_CONFIG.basePrompt;
        }
        
        setConfig({
          format: configMap["Format"] || "1:1",
          basePrompt,
          negativePrompt: configMap["Négatifs (commun)"] || DEFAULT_CONFIG.negativePrompt,
        });
      }

      if (workbook.SheetNames.includes("Compositions")) {
        const compSheet = workbook.Sheets["Compositions"];
        const compData = XLSX.utils.sheet_to_json<any[]>(compSheet, { header: 1 });
        const newCompositions: Composition[] = [];
        compData.slice(1).forEach((row: any[]) => {
          if (row[0] && row[1]) {
            newCompositions.push({
              id: parseInt(row[0]) || newCompositions.length + 1,
              description: row[1],
            });
          }
        });
        if (newCompositions.length > 0) {
          setCompositions(newCompositions);
          importedCompositionsCount = newCompositions.length;
        }
      }

      if (workbook.SheetNames.includes("Themes") || workbook.SheetNames.includes("Thèmes")) {
        const themesSheet = workbook.Sheets["Themes"] || workbook.Sheets["Thèmes"];
        const themesData = XLSX.utils.sheet_to_json<any[]>(themesSheet, { header: 1 });
        const newThemes: Theme[] = [];
        themesData.slice(1).forEach((row: any[], idx) => {
          if (row[0]) {
            newThemes.push({
              id: `theme-${idx + 1}`,
              name: row[0],
              template: row[1] || "A",
              zone: row[2] || "",
              subject: row[3] || "",
              notes: row[4] || "",
              selected: true,
            });
          }
        });
        setThemes(newThemes);
        importedThemesCount = newThemes.length;
      }

      const parts = [];
      if (importedThemesCount > 0) parts.push(`${importedThemesCount} thèmes`);
      if (importedCompositionsCount > 0) parts.push(`${importedCompositionsCount} compositions`);
      if (importedTemplatesCount > 0) parts.push(`${importedTemplatesCount} templates`);
      
      toast({
        title: "Import réussi",
        description: parts.length > 0 ? parts.join(", ") + " importés" : "Fichier traité",
      });
    } catch (error) {
      console.error("Error importing Excel:", error);
      toast({
        title: "Erreur d'import",
        description: "Impossible de lire le fichier Excel",
        variant: "destructive",
      });
    }
  };

  const addTheme = () => {
    const newId = `theme-${Date.now()}`;
    setThemes([...themes, {
      id: newId,
      name: "",
      template: "A",
      zone: "",
      subject: "",
      notes: "",
      selected: true,
    }]);
  };

  const updateTheme = (id: string, field: keyof Theme, value: string | boolean) => {
    setThemes(themes.map(t => t.id === id ? { ...t, [field]: value } : t));
  };

  const deleteTheme = (id: string) => {
    setThemes(themes.filter(t => t.id !== id));
  };

  const addComposition = () => {
    const newId = Math.max(...compositions.map(c => c.id), 0) + 1;
    setCompositions([...compositions, { id: newId, description: "" }]);
  };

  const updateComposition = (id: number, description: string) => {
    setCompositions(compositions.map(c => c.id === id ? { ...c, description } : c));
  };

  const deleteComposition = (id: number) => {
    setCompositions(compositions.filter(c => c.id !== id));
  };

  const generatePrompts = () => {
    const selectedThemes = themes.filter(t => t.selected && t.name.trim());
    const prompts: GeneratedPrompt[] = [];

    selectedThemes.forEach((theme, themeIdx) => {
      compositions.forEach((comp, compIdx) => {
        const id = String((themeIdx * compositions.length) + compIdx + 1).padStart(3, "0");
        const templatePrompt = getTemplatePrompt(theme.template);
        let promptText = `${templatePrompt}
Thème: ${theme.name}
Template: ${theme.template}
Zone: ${theme.zone}
Sujet: ${theme.subject}
Composition: ${comp.description}`;
        if (theme.notes) {
          promptText += `\nNotes: ${theme.notes}`;
        }
        promptText += `\n${config.negativePrompt}`;

        prompts.push({
          id,
          theme: theme.name,
          variante: comp.id,
          composition: comp.description,
          zone: theme.zone,
          subject: theme.subject,
          prompt: promptText,
          status: "pending",
        });
      });
    });

    setGeneratedPrompts(prompts);
    setActiveTab("preview");

    toast({
      title: "Prompts générés",
      description: `${prompts.length} prompts créés (${selectedThemes.length} thèmes × ${compositions.length} compositions)`,
    });
  };

  const copyPrompt = async (prompt: string, id: string) => {
    await navigator.clipboard.writeText(prompt);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const exportToCSV = () => {
    const headers = ["ID", "Thème", "Variante", "Composition", "Zone", "Sujet", "Format", "Prompt", "Status"];
    const rows = generatedPrompts.map(p => [
      p.id, p.theme, p.variante, p.composition, p.zone, p.subject, config.format, p.prompt, p.status
    ]);
    
    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `prompts_batch_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportToExcel = () => {
    const ws = XLSX.utils.json_to_sheet(generatedPrompts.map(p => ({
      ID: p.id,
      Thème: p.theme,
      Variante: p.variante,
      Composition: p.composition,
      Zone: p.zone,
      Sujet: p.subject,
      Format: config.format,
      Prompt: p.prompt,
      Status: p.status,
    })));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Prompts");
    XLSX.writeFile(wb, `prompts_batch_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const selectedCount = themes.filter(t => t.selected && t.name.trim()).length;
  const totalPrompts = selectedCount * compositions.length;

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
            <Layers className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Génération d'images en lot</h1>
            <p className="text-muted-foreground">Créez plusieurs prompts uniques à partir de vos configurations</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <label className="cursor-pointer">
            <input 
              type="file" 
              accept=".xlsx,.xls" 
              className="hidden" 
              onChange={handleImportExcel}
            />
            <Button variant="outline" asChild>
              <span>
                <Upload className="h-4 w-4 mr-2" />
                Importer Excel
              </span>
            </Button>
          </label>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="config" className="flex items-center gap-2">
            <Settings className="h-4 w-4" />
            Configuration
          </TabsTrigger>
          <TabsTrigger value="templates" className="flex items-center gap-2">
            <Layers className="h-4 w-4" />
            Templates ({templates.length})
          </TabsTrigger>
          <TabsTrigger value="themes" className="flex items-center gap-2">
            <List className="h-4 w-4" />
            Thèmes ({themes.length})
          </TabsTrigger>
          <TabsTrigger value="compositions" className="flex items-center gap-2">
            <Grid className="h-4 w-4" />
            Compositions ({compositions.length})
          </TabsTrigger>
          <TabsTrigger value="preview" className="flex items-center gap-2">
            <Eye className="h-4 w-4" />
            Aperçu ({generatedPrompts.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="config" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Paramètres globaux</CardTitle>
              <CardDescription>Ces valeurs seront appliquées à tous les prompts générés</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Format d'image</Label>
                  <Select value={config.format} onValueChange={v => setConfig({ ...config, format: v })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1:1">Carré (1:1)</SelectItem>
                      <SelectItem value="16:9">Paysage (16:9)</SelectItem>
                      <SelectItem value="9:16">Portrait (9:16)</SelectItem>
                      <SelectItem value="4:3">Standard (4:3)</SelectItem>
                      <SelectItem value="3:4">Portrait (3:4)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Prompt de base (commun à toutes les images)</Label>
                <Textarea 
                  value={config.basePrompt}
                  onChange={e => setConfig({ ...config, basePrompt: e.target.value })}
                  className="min-h-[150px] font-mono text-sm"
                  placeholder="Décrivez le style, l'ambiance et les éléments communs..."
                />
              </div>

              <div className="space-y-2">
                <Label>Prompt négatif (éléments à éviter)</Label>
                <Textarea 
                  value={config.negativePrompt}
                  onChange={e => setConfig({ ...config, negativePrompt: e.target.value })}
                  className="min-h-[80px] font-mono text-sm"
                  placeholder="no watermark, no text, no blurry..."
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="templates" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Prompts par Template</CardTitle>
              <CardDescription>
                Chaque template (A, B, C, D) peut avoir son propre style de base. 
                Les thèmes utiliseront le prompt de leur template assigné.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {templates.map((template) => (
                <div key={template.id} className="border rounded-lg overflow-hidden">
                  <div 
                    className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50"
                    onClick={() => setExpandedTemplate(expandedTemplate === template.id ? null : template.id)}
                  >
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="text-lg font-bold px-3 py-1">
                        {template.id}
                      </Badge>
                      <div>
                        <div className="font-medium">{template.name}</div>
                        <div className="text-sm text-muted-foreground">{template.description}</div>
                      </div>
                    </div>
                    {expandedTemplate === template.id ? (
                      <ChevronUp className="h-5 w-5 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                  {expandedTemplate === template.id && (
                    <div className="p-4 pt-0 space-y-3 border-t bg-muted/30">
                      <div className="space-y-2">
                        <Label>Nom du template</Label>
                        <Input
                          value={template.name}
                          onChange={(e) => updateTemplate(template.id, "name", e.target.value)}
                          placeholder="Ex: Soins visage non invasifs"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Description</Label>
                        <Input
                          value={template.description}
                          onChange={(e) => updateTemplate(template.id, "description", e.target.value)}
                          placeholder="Ex: Hydrafacial, Peeling, LED..."
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Prompt de base spécifique à ce template</Label>
                        <Textarea
                          value={template.basePrompt}
                          onChange={(e) => updateTemplate(template.id, "basePrompt", e.target.value)}
                          className="min-h-[150px] font-mono text-sm"
                          placeholder="Décrivez le style spécifique pour ce type de traitement..."
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="themes" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Liste des thèmes</CardTitle>
                  <CardDescription>Chaque thème génèrera {compositions.length} images (une par composition)</CardDescription>
                </div>
                <Button onClick={addTheme} size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Ajouter un thème
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {themes.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <FileSpreadsheet className="h-12 w-12 mx-auto mb-4 opacity-30" />
                  <p>Aucun thème configuré</p>
                  <p className="text-sm">Importez un fichier Excel ou ajoutez des thèmes manuellement</p>
                </div>
              ) : (
                <ScrollArea className="h-[500px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10">
                          <Checkbox 
                            checked={themes.every(t => t.selected)}
                            onCheckedChange={(checked) => {
                              setThemes(themes.map(t => ({ ...t, selected: !!checked })));
                            }}
                          />
                        </TableHead>
                        <TableHead>Nom du thème</TableHead>
                        <TableHead className="w-20">Template</TableHead>
                        <TableHead>Zone</TableHead>
                        <TableHead>Sujet</TableHead>
                        <TableHead>Notes</TableHead>
                        <TableHead className="w-10"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {themes.map((theme) => (
                        <TableRow key={theme.id} className={!theme.selected ? "opacity-50" : ""}>
                          <TableCell>
                            <Checkbox 
                              checked={theme.selected}
                              onCheckedChange={(checked) => updateTheme(theme.id, "selected", !!checked)}
                            />
                          </TableCell>
                          <TableCell>
                            <Input 
                              value={theme.name}
                              onChange={e => updateTheme(theme.id, "name", e.target.value)}
                              placeholder="Ex: Hydrafacial"
                              className="h-8"
                            />
                          </TableCell>
                          <TableCell>
                            <Select value={theme.template} onValueChange={v => updateTheme(theme.id, "template", v)}>
                              <SelectTrigger className="h-8">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="A">A</SelectItem>
                                <SelectItem value="B">B</SelectItem>
                                <SelectItem value="C">C</SelectItem>
                                <SelectItem value="D">D</SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <Input 
                              value={theme.zone}
                              onChange={e => updateTheme(theme.id, "zone", e.target.value)}
                              placeholder="Ex: Visage"
                              className="h-8"
                            />
                          </TableCell>
                          <TableCell>
                            <Input 
                              value={theme.subject}
                              onChange={e => updateTheme(theme.id, "subject", e.target.value)}
                              placeholder="Ex: Femme 30-40 ans"
                              className="h-8"
                            />
                          </TableCell>
                          <TableCell>
                            <Input 
                              value={theme.notes}
                              onChange={e => updateTheme(theme.id, "notes", e.target.value)}
                              placeholder="Notes..."
                              className="h-8"
                            />
                          </TableCell>
                          <TableCell>
                            <Button 
                              variant="ghost" 
                              size="icon"
                              className="h-8 w-8 text-destructive"
                              onClick={() => deleteTheme(theme.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              )}
            </CardContent>
            <CardFooter className="justify-between border-t pt-4">
              <div className="text-sm text-muted-foreground">
                {selectedCount} thème(s) sélectionné(s) × {compositions.length} compositions = <strong>{totalPrompts} prompts</strong>
              </div>
              <Button onClick={generatePrompts} disabled={selectedCount === 0}>
                <Wand2 className="h-4 w-4 mr-2" />
                Générer les prompts
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="compositions" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Compositions / Variations</CardTitle>
                  <CardDescription>Chaque thème sera décliné selon ces compositions</CardDescription>
                </div>
                <Button onClick={addComposition} size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Ajouter une composition
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {compositions.map((comp, idx) => (
                <div key={comp.id} className="flex items-start gap-4 p-4 border rounded-lg">
                  <div className="flex items-center justify-center h-10 w-10 rounded-full bg-primary/10 text-primary font-bold">
                    {idx + 1}
                  </div>
                  <div className="flex-1">
                    <Textarea 
                      value={comp.description}
                      onChange={e => updateComposition(comp.id, e.target.value)}
                      placeholder="Décrivez la composition/cadrage..."
                      className="min-h-[60px]"
                    />
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon"
                    className="text-destructive"
                    onClick={() => deleteComposition(comp.id)}
                    disabled={compositions.length <= 1}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="preview" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Aperçu des prompts générés</CardTitle>
                  <CardDescription>{generatedPrompts.length} prompts prêts à l'export</CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={exportToCSV} disabled={generatedPrompts.length === 0}>
                    <Download className="h-4 w-4 mr-2" />
                    Exporter CSV
                  </Button>
                  <Button variant="outline" onClick={exportToExcel} disabled={generatedPrompts.length === 0}>
                    <FileSpreadsheet className="h-4 w-4 mr-2" />
                    Exporter Excel
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {generatedPrompts.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Image className="h-12 w-12 mx-auto mb-4 opacity-30" />
                  <p>Aucun prompt généré</p>
                  <p className="text-sm">Configurez vos actes et compositions, puis cliquez sur "Générer"</p>
                </div>
              ) : (
                <ScrollArea className="h-[600px]">
                  <div className="space-y-4">
                    {generatedPrompts.map((p) => (
                      <div key={p.id} className="border rounded-lg p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Badge>{p.id}</Badge>
                            <span className="font-medium">{p.theme}</span>
                            <Badge variant="outline">Variante {p.variante}</Badge>
                          </div>
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => copyPrompt(p.prompt, p.id)}
                          >
                            {copied === p.id ? (
                              <Check className="h-4 w-4 text-green-500" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                        <div className="flex gap-2 text-sm text-muted-foreground">
                          <span>Zone: {p.zone}</span>
                          <Separator orientation="vertical" className="h-4" />
                          <span>Sujet: {p.subject}</span>
                        </div>
                        <div className="p-3 bg-muted rounded-lg text-sm font-mono whitespace-pre-wrap max-h-[200px] overflow-auto">
                          {p.prompt}
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
