import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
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
import { 
  Image, Sparkles, Copy, Check, Wand2, RefreshCw,
  Square, RectangleHorizontal, RectangleVertical, Variable
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { ImagePromptTemplate } from "@shared/schema";
import { IMAGE_PROMPT_CATEGORIES } from "@shared/schema";

interface ImageGeneratorProps {
  onPromptGenerated?: (prompt: string, negativePrompt: string, aspectRatio: string) => void;
  defaultClientName?: string;
  defaultBrandName?: string;
}

export default function ImageGenerator({ 
  onPromptGenerated,
  defaultClientName = "",
  defaultBrandName = ""
}: ImageGeneratorProps) {
  const { toast } = useToast();
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null);
  const [variableValues, setVariableValues] = useState<Record<string, string>>({});
  const [generatedPrompt, setGeneratedPrompt] = useState("");
  const [copied, setCopied] = useState(false);

  const { data: templates = [], isLoading } = useQuery<ImagePromptTemplate[]>({
    queryKey: ["/api/image-prompts"],
  });

  const activeTemplates = templates.filter(t => t.isActive);

  const selectedTemplate = useMemo(() => {
    return activeTemplates.find(t => t.id === selectedTemplateId) || null;
  }, [activeTemplates, selectedTemplateId]);

  const detectedVariables = useMemo(() => {
    if (!selectedTemplate) return [];
    const regex = /\{\{([^}]+)\}\}/g;
    const variables = new Set<string>();
    let match;
    while ((match = regex.exec(selectedTemplate.promptTemplate)) !== null) {
      variables.add(match[1]);
    }
    return Array.from(variables);
  }, [selectedTemplate]);

  useEffect(() => {
    if (detectedVariables.length > 0) {
      const initialValues: Record<string, string> = {};
      detectedVariables.forEach(v => {
        if (v === "client" && defaultClientName) {
          initialValues[v] = defaultClientName;
        } else if (v === "marque" && defaultBrandName) {
          initialValues[v] = defaultBrandName;
        } else if (!variableValues[v]) {
          initialValues[v] = "";
        } else {
          initialValues[v] = variableValues[v];
        }
      });
      setVariableValues(initialValues);
    }
  }, [detectedVariables, defaultClientName, defaultBrandName]);

  const generatePrompt = () => {
    if (!selectedTemplate) return;
    
    let prompt = selectedTemplate.promptTemplate;
    
    for (const [key, value] of Object.entries(variableValues)) {
      const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
      prompt = prompt.replace(regex, value || `[${key}]`);
    }
    
    if (selectedTemplate.style) {
      prompt = `${selectedTemplate.style} style, ${prompt}`;
    }
    
    setGeneratedPrompt(prompt);
    
    if (onPromptGenerated) {
      onPromptGenerated(
        prompt, 
        selectedTemplate.negativePrompt || "", 
        selectedTemplate.aspectRatio || "1:1"
      );
    }
    
    toast({
      title: "Prompt généré",
      description: "Le prompt a été créé avec vos valeurs",
    });
  };

  const copyToClipboard = async () => {
    if (!generatedPrompt) return;
    await navigator.clipboard.writeText(generatedPrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({
      title: "Copié",
      description: "Le prompt a été copié dans le presse-papiers",
    });
  };

  const getAspectRatioIcon = (ratio: string | null) => {
    switch (ratio) {
      case "16:9":
      case "4:3":
        return RectangleHorizontal;
      case "9:16":
      case "3:4":
        return RectangleVertical;
      default:
        return Square;
    }
  };

  const groupedTemplates = IMAGE_PROMPT_CATEGORIES.map(cat => ({
    ...cat,
    templates: activeTemplates.filter(t => t.category === cat.value),
  })).filter(g => g.templates.length > 0);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48">
        <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (activeTemplates.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <Image className="h-12 w-12 text-muted-foreground/30 mb-4" />
          <h3 className="text-lg font-medium">Aucun template disponible</h3>
          <p className="text-muted-foreground text-sm mt-2">
            Créez des templates de prompts dans l'administration pour les utiliser ici.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center">
              <Wand2 className="h-5 w-5 text-white" />
            </div>
            <div>
              <CardTitle>Générateur d'images IA</CardTitle>
              <CardDescription>Sélectionnez un template et remplissez les variables</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label>Template de prompt</Label>
            <Select
              value={selectedTemplateId?.toString() || ""}
              onValueChange={(v) => {
                setSelectedTemplateId(parseInt(v));
                setGeneratedPrompt("");
                setVariableValues({});
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Choisir un template..." />
              </SelectTrigger>
              <SelectContent>
                {groupedTemplates.map(group => (
                  <div key={group.value}>
                    <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                      {group.label}
                    </div>
                    {group.templates.map(template => {
                      const Icon = getAspectRatioIcon(template.aspectRatio);
                      return (
                        <SelectItem key={template.id} value={template.id.toString()}>
                          <div className="flex items-center gap-2">
                            <Icon className="h-4 w-4" />
                            <span>{template.name}</span>
                            {template.style && (
                              <Badge variant="outline" className="text-xs ml-1">
                                {template.style}
                              </Badge>
                            )}
                          </div>
                        </SelectItem>
                      );
                    })}
                  </div>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedTemplate && (
            <>
              <div className="p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="secondary">{selectedTemplate.aspectRatio}</Badge>
                  {selectedTemplate.style && (
                    <Badge variant="outline">{selectedTemplate.style}</Badge>
                  )}
                  <Badge variant="outline" className="ml-auto">
                    <Variable className="h-3 w-3 mr-1" />
                    {detectedVariables.length} variable(s)
                  </Badge>
                </div>
                {selectedTemplate.description && (
                  <p className="text-sm text-muted-foreground">{selectedTemplate.description}</p>
                )}
              </div>

              {detectedVariables.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-blue-500" />
                    <Label className="text-base font-medium">Variables à remplir</Label>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {detectedVariables.map(variable => (
                      <div key={variable} className="space-y-1.5">
                        <Label htmlFor={variable} className="flex items-center gap-1">
                          <span className="capitalize">{variable.replace(/_/g, ' ')}</span>
                          <code className="text-xs text-muted-foreground ml-1">{`{{${variable}}}`}</code>
                        </Label>
                        <Input
                          id={variable}
                          value={variableValues[variable] || ""}
                          onChange={(e) => setVariableValues(prev => ({
                            ...prev,
                            [variable]: e.target.value
                          }))}
                          placeholder={`Valeur pour ${variable}...`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Separator />

              <div className="flex gap-2">
                <Button 
                  onClick={generatePrompt}
                  className="flex-1"
                  disabled={detectedVariables.some(v => !variableValues[v])}
                >
                  <Wand2 className="h-4 w-4 mr-2" />
                  Générer le prompt
                </Button>
              </div>
            </>
          )}

          {generatedPrompt && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Prompt généré</Label>
                  <Button variant="ghost" size="sm" onClick={copyToClipboard}>
                    {copied ? (
                      <Check className="h-4 w-4 mr-1 text-green-500" />
                    ) : (
                      <Copy className="h-4 w-4 mr-1" />
                    )}
                    {copied ? "Copié !" : "Copier"}
                  </Button>
                </div>
                <Textarea
                  value={generatedPrompt}
                  onChange={(e) => setGeneratedPrompt(e.target.value)}
                  className="min-h-[120px] font-mono text-sm"
                />
              </div>

              {selectedTemplate?.negativePrompt && (
                <div className="space-y-2">
                  <Label className="text-muted-foreground">Prompt négatif</Label>
                  <div className="p-3 bg-red-50 dark:bg-red-950 rounded-lg text-sm font-mono">
                    {selectedTemplate.negativePrompt}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
