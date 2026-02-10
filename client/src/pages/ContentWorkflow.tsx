import { useState, useEffect, useRef, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useRoute } from "wouter";
import html2canvas from "html2canvas";
import { 
  Search, FileText, Layout, ChevronRight, ChevronLeft, 
  Check, Loader2, Lightbulb, List, ArrowRight, Sparkles,
  Save, Eye, Wand2, Download, Square, Type, Image as ImageIcon,
  LayoutGrid, Menu, ListIcon, CheckSquare, Link2, Circle,
  Minus, FormInput, Film, Plus, RefreshCw, Settings, TrendingUp
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { SeoAudit, Client, Project, Wireframe, ContentWorkflow as ContentWorkflowType, Task } from "@shared/schema";
import RichTextEditor from "@/components/RichTextEditor";

function extractHeadingsFromHtml(html: string): string[] {
  if (!html) return [];
  const headings: string[] = [];
  const regex = /<(h[1-3])[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = regex.exec(html)) !== null) {
    const tag = m[1].toUpperCase();
    const text = m[2].replace(/<[^>]+>/g, '').trim();
    if (text) {
      const indent = tag === 'H1' ? '' : tag === 'H2' ? '  ' : '    ';
      headings.push(`${indent}${tag}: ${text}`);
    }
  }
  return headings;
}

const STEPS = [
  { id: 1, title: "Audit de Contenu", icon: Search, description: "Analyser la SERP" },
  { id: 2, title: "Wireframe", icon: Layout, description: "Créer la structure" },
  { id: 3, title: "Rédaction", icon: FileText, description: "Rédiger le contenu" },
  { id: 4, title: "Révision", icon: Eye, description: "Réviser et exporter" },
];

interface WireframeWithPages extends Wireframe {
  pages?: Array<{ id: number; name: string; elements?: any[] }>;
}

function WireframePreview({ wireframe, previewRef, recurringElements = [] }: { 
  wireframe: WireframeWithPages; 
  previewRef: React.RefObject<HTMLDivElement>;
  recurringElements?: string[];
}) {
  const wfWidth = wireframe.width || 800;
  const wfHeight = wireframe.height || 600;
  const maxPreviewWidth = 1000; // Larger for landscape PDF export
  const scale = maxPreviewWidth / wfWidth;
  const scaledHeight = wfHeight * scale;
  const elements = wireframe.pages?.[0]?.elements || [];

  const getIcon = (type: string) => {
    switch(type) {
      case 'heading': return <Type className="w-4 h-4" />;
      case 'paragraph': case 'text': return <FileText className="w-4 h-4" />;
      case 'image': return <ImageIcon className="w-4 h-4" />;
      case 'button': case 'cta': return <Square className="w-4 h-4" />;
      case 'header': return <LayoutGrid className="w-4 h-4" />;
      case 'footer': return <LayoutGrid className="w-4 h-4" />;
      case 'list': return <ListIcon className="w-4 h-4" />;
      case 'menu': return <Menu className="w-4 h-4" />;
      case 'faq': return <ListIcon className="w-4 h-4" />;
      case 'testimonial': return <FileText className="w-4 h-4" />;
      case 'gallery': return <ImageIcon className="w-4 h-4" />;
      case 'map': return <Square className="w-4 h-4" />;
      default: return <Square className="w-4 h-4" />;
    }
  };

  const getBgColor = (type: string) => {
    switch(type) {
      case 'heading': return '#e8f5e9';
      case 'paragraph': case 'text': return '#fafafa';
      case 'image': return '#fce4ec';
      case 'button': case 'cta': return '#ede7f6';
      case 'header': return '#e3f2fd';
      case 'footer': return '#f5f5f5';
      case 'hero': return '#fff3e0';
      case 'section': return '#e8eaf6';
      case 'faq': return '#fff8e1';
      case 'testimonial': return '#e1f5fe';
      case 'gallery': return '#fce4ec';
      case 'map': return '#e8f5e9';
      default: return '#f5f5f5';
    }
  };

  const getBorderColor = (type: string) => {
    switch(type) {
      case 'heading': return '#4caf50';
      case 'paragraph': case 'text': return '#bdbdbd';
      case 'image': return '#e91e63';
      case 'button': case 'cta': return '#673ab7';
      case 'header': return '#2196f3';
      case 'footer': return '#9e9e9e';
      case 'hero': return '#ff9800';
      case 'section': return '#3f51b5';
      case 'faq': return '#ffc107';
      case 'testimonial': return '#03a9f4';
      case 'gallery': return '#e91e63';
      case 'map': return '#4caf50';
      default: return '#9e9e9e';
    }
  };

  // Check if element matches any recurring element
  const isRecurringElement = (el: any): boolean => {
    if (!recurringElements || recurringElements.length === 0) return false;
    const label = (el.label || el.type || '').toLowerCase();
    const type = (el.type || '').toLowerCase();
    const notes = (el.notes || '').toLowerCase();
    
    return recurringElements.some(recurring => {
      const recurringLower = recurring.toLowerCase();
      return label.includes(recurringLower) || 
             type.includes(recurringLower) || 
             notes.includes(recurringLower) ||
             recurringLower.includes(type);
    });
  };

  return (
    <div className="mt-4">
      <Label className="text-sm font-medium mb-2 block">Aperçu du Wireframe (utilisé pour le PDF)</Label>
      {recurringElements && recurringElements.length > 0 && (
        <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-block w-3 h-3 bg-amber-400 border-2 border-amber-600 rounded"></span>
          <span>= Élément récurrent identifié dans l'audit</span>
        </div>
      )}
      <div 
        ref={previewRef}
        className="relative bg-white border rounded-lg overflow-hidden"
        style={{
          width: maxPreviewWidth,
          height: scaledHeight,
        }}
      >
        <div 
          style={{
            width: wfWidth,
            height: wfHeight,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            position: 'absolute',
            top: 0,
            left: 0,
          }}
        >
          {elements.map((el: any) => {
            const isRecurring = isRecurringElement(el);
            return (
              <div
                key={el.id}
                className={`absolute flex flex-col items-center justify-center text-center p-2 ${isRecurring ? 'ring-4 ring-amber-400 ring-offset-1' : ''}`}
                style={{
                  left: el.x,
                  top: el.y,
                  width: el.width,
                  height: el.height,
                  backgroundColor: isRecurring ? '#fef3c7' : (el.backgroundColor || getBgColor(el.type)),
                  border: `2px solid ${isRecurring ? '#f59e0b' : (el.borderColor || getBorderColor(el.type))}`,
                  borderRadius: el.borderRadius || 4,
                  fontSize: Math.max(12, Math.min(el.fontSize || 14, 16)),
                  zIndex: el.zIndex || 1,
                }}
              >
                {isRecurring && (
                  <span className="absolute -top-2 -right-2 bg-amber-500 text-white text-[8px] px-1 rounded-full font-bold">
                    REC
                  </span>
                )}
                {getIcon(el.type)}
                <span 
                  className="w-full mt-1 text-center leading-tight"
                  style={{ 
                    color: el.textColor || '#333',
                    fontSize: 'inherit',
                    wordBreak: 'break-word',
                    hyphens: 'auto',
                  }}
                >
                  {el.label || el.type}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function ContentWorkflow() {
  const [, params] = useRoute("/content-workflow/:auditId?");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedAuditId, setSelectedAuditId] = useState<number | null>(
    params?.auditId ? parseInt(params.auditId) : null
  );
  const [contentDraft, setContentDraft] = useState({
    title: "",
    metaTitle: "",
    metaDescription: "",
    content: "",
    h2Suggestions: [] as string[],
  });
  const [generatedWireframeId, setGeneratedWireframeId] = useState<number | null>(null);
  const [workflowId, setWorkflowId] = useState<number | null>(null);
  const [workflowName, setWorkflowName] = useState("");
  const wireframePreviewRef = useRef<HTMLDivElement>(null);
  
  // Task dialog states
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [taskMode, setTaskMode] = useState<"create" | "update">("create");
  const [selectedProjectForTask, setSelectedProjectForTask] = useState<number | null>(null);
  const [selectedTaskForUpdate, setSelectedTaskForUpdate] = useState<number | null>(null);
  const [selectedParentTask, setSelectedParentTask] = useState<number | null>(null);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [isCreatingTask, setIsCreatingTask] = useState(false);
  
  // Step 4: Revision editable data
  const [revisionData, setRevisionData] = useState({
    recommendations: [] as string[],
    suggestedStructure: [] as string[],
    suggestedContentTypes: [] as string[],
    keyDifferentiators: [] as string[],
    seoTips: [] as string[],
  });

  const { data: audits, isLoading: auditsLoading } = useQuery<SeoAudit[]>({
    queryKey: ["/api/audit/list"],
  });

  const { data: selectedAudit, isLoading: auditLoading } = useQuery<SeoAudit & { results?: any[] }>({
    queryKey: [`/api/audit/${selectedAuditId}`],
    enabled: !!selectedAuditId,
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: projects } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const { data: generatedWireframe, isLoading: isLoadingWireframe } = useQuery<WireframeWithPages>({
    queryKey: [`/api/wireframes/${generatedWireframeId}`],
    enabled: !!generatedWireframeId,
  });

  const { data: allWireframes } = useQuery<Wireframe[]>({
    queryKey: ["/api/wireframes"],
  });

  // Get client ID for ACF mapping navigation
  const clientId = selectedAudit?.clientId;
  
  // ACF Generator states
  const [acfMappings, setAcfMappings] = useState<Record<string, { label?: string; name?: string; type?: string }>>({});
  const [excludedElements, setExcludedElements] = useState<Set<string>>(new Set());
  const [showAcfMapping, setShowAcfMapping] = useState(false);
  const acfMappingSectionRef = useRef<HTMLDivElement>(null);

  // Helper: slugify text for ACF field names
  const slugify = (text: string): string => {
    return text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
  };

  // Helper: get default ACF type based on wireframe element type
  const getDefaultAcfType = (elementType: string): string => {
    const typeMap: Record<string, string> = {
      heading: 'text',
      paragraph: 'wysiwyg',
      text: 'textarea',
      image: 'image',
      button: 'group',
      link: 'link',
      list: 'repeater',
      card: 'group',
      video: 'oembed',
      icon: 'text',
      sidebar: 'wysiwyg',
      menu: 'repeater',
      breadcrumb: 'repeater',
      tabs: 'repeater',
      input: 'group',
      select: 'group',
      checkbox: 'true_false',
      textarea: 'textarea',
    };
    return typeMap[elementType] || 'text';
  };

  // Export ACF JSON file
  const handleExportAcfJson = () => {
    const elements = getAcfExportElements();
    const fields: any[] = [];
    
    elements.forEach((el: any, index: number) => {
      const elementId = el.id || `el_${index}`;
      const mapping = acfMappings[elementId] || {};
      const label = mapping.label || el.label || getElementLabel(el.type);
      const name = mapping.name || slugify(el.label || getElementLabel(el.type));
      const type = mapping.type || getDefaultAcfType(el.type);
      
      const field: any = {
        key: `field_${name}_${index}`,
        label,
        name,
        type,
        wireframe_element: el.type,
        instructions: "",
        required: 0,
      };
      
      // Add sub_fields for group/repeater types
      if (type === 'group' || type === 'repeater') {
        if (el.type === 'card') {
          field.sub_fields = [
            { key: `field_${name}_titre`, label: "Titre", name: "titre", type: "text" },
            { key: `field_${name}_contenu`, label: "Contenu", name: "contenu", type: "textarea" },
            { key: `field_${name}_image`, label: "Image", name: "image", type: "image", return_format: "url" },
          ];
        } else if (el.type === 'button') {
          field.sub_fields = [
            { key: `field_${name}_texte`, label: "Texte", name: "texte", type: "text" },
            { key: `field_${name}_url`, label: "URL", name: "url", type: "url" },
          ];
        } else if (el.type === 'list' || el.type === 'menu' || el.type === 'breadcrumb') {
          field.sub_fields = [
            { key: `field_${name}_item`, label: "Élément", name: "item", type: "text" },
          ];
        } else if (el.type === 'tabs') {
          field.sub_fields = [
            { key: `field_${name}_titre`, label: "Titre", name: "titre", type: "text" },
            { key: `field_${name}_contenu`, label: "Contenu", name: "contenu", type: "wysiwyg" },
          ];
        } else {
          field.sub_fields = [
            { key: `field_${name}_valeur`, label: "Valeur", name: "valeur", type: "text" },
          ];
        }
      }
      
      // Add type-specific properties
      if (type === 'image') {
        field.return_format = "url";
        field.preview_size = "medium";
      } else if (type === 'link') {
        field.return_format = "array";
      } else if (type === 'wysiwyg') {
        field.tabs = "all";
        field.toolbar = "full";
      }
      
      fields.push(field);
    });
    
    const acfExport = [{
      key: `group_wireframe_${Date.now()}`,
      title: `Contenu Wireframe - ${generatedWireframe?.name || 'Export'}`,
      fields,
      location: [[{
        param: "post_type",
        operator: "==",
        value: "page"
      }]],
      active: true
    }];
    
    const blob = new Blob([JSON.stringify(acfExport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `acf-wireframe-${slugify(generatedWireframe?.name || 'export')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast({
      title: "Fichier ACF exporté",
      description: `${fields.length} champ(s) exporté(s). Importez ce fichier dans ACF > Outils > Importer.`
    });
  };

  // Get wireframe elements filtered (exclude header, section, footer and user-excluded elements)
  const getFilteredWireframeElements = () => {
    const elements = generatedWireframe?.pages?.[0]?.elements || [];
    const excludedTypes = ['header', 'section', 'footer'];
    return elements.filter((el: any) => !excludedTypes.includes(el.type));
  };
  
  // Get elements for ACF export (excluding user-removed elements)
  const getAcfExportElements = () => {
    return getFilteredWireframeElements().filter((el: any, index: number) => {
      const elementId = el.id || `el_${index}`;
      return !excludedElements.has(elementId);
    });
  };

  // Compute recurring elements from audit for wireframe highlighting
  // Includes: SERP contentTags (CTA, FAQ, etc.) + AI-detected elements + manual elements
  const auditRecurringElements = useMemo(() => {
    const elements: string[] = [];
    
    // 1. Get SERP contentTags from audit results (CTA, FAQ, Formulaire, etc.)
    if (selectedAudit?.results && selectedAudit.results.length > 0) {
      const tagCounts: Record<string, number> = {};
      selectedAudit.results.forEach((result: any) => {
        (result.contentTags || []).forEach((tag: string) => {
          tagCounts[tag] = (tagCounts[tag] || 0) + 1;
        });
      });
      // Add tags with their frequency (sorted by most common)
      const serpTags = Object.entries(tagCounts)
        .sort((a, b) => b[1] - a[1])
        .map(([tag, count]) => `${tag} (${count}/${selectedAudit.results!.length})`);
      elements.push(...serpTags);
    }
    
    // 2. Get AI-detected + manual elements from summaryInsights
    if (selectedAudit?.summaryInsights) {
      const insights = selectedAudit.summaryInsights as any;
      elements.push(
        ...(insights?.recurringElements || []),
        ...(insights?.manualRecurringElements || []),
        ...(insights?.commonStructures || []),
      );
    }
    
    return Array.from(new Set(elements)) as string[];
  }, [selectedAudit?.summaryInsights, selectedAudit?.results]);

  // Get display label for wireframe element type
  const getElementLabel = (type: string) => {
    const labels: Record<string, string> = {
      heading: 'Titre',
      card: 'Carte',
      paragraph: 'Paragraphe',
      list: 'Liste',
      button: 'Bouton',
      link: 'Lien',
      image: 'Image',
      icon: 'Icône',
      video: 'Vidéo',
      sidebar: 'Barre latérale',
      menu: 'Menu',
      breadcrumb: 'Fil d\'Ariane',
      tabs: 'Onglets',
      input: 'Champ de saisie',
      select: 'Menu déroulant',
      checkbox: 'Case à cocher',
      textarea: 'Zone de texte',
    };
    return labels[type] || type;
  };

  // Fetch tasks for the selected project (for parent task selection)
  const { data: projectTasks, isLoading: tasksLoading } = useQuery<Task[]>({
    queryKey: ["/api/projects", selectedProjectForTask, "tasks"],
    queryFn: async () => {
      if (!selectedProjectForTask) return [];
      const res = await fetch(`/api/projects/${selectedProjectForTask}/tasks`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedProjectForTask,
  });
  
  // Get parent tasks (tasks that are not subtasks) for the selected project
  const parentTasksForProject = (projectTasks || []).filter(t => !t.parentTaskId);

  // Load existing workflow when audit is selected (don't auto-navigate, stay on step 1 to show details)
  useEffect(() => {
    if (selectedAuditId) {
      fetch(`/api/seo/workflows/by-audit/${selectedAuditId}`)
        .then(res => {
          if (res.ok) return res.json();
          return null;
        })
        .then((existingWorkflow: ContentWorkflowType | null) => {
          if (existingWorkflow) {
            setWorkflowId(existingWorkflow.id);
            setWorkflowName(existingWorkflow.name || "");
            // Don't auto-navigate - let user see audit details first
            // Store the saved step for reference but stay on current step
            setContentDraft({
              title: existingWorkflow.contentTitle || "",
              metaTitle: existingWorkflow.contentMetaTitle || "",
              metaDescription: existingWorkflow.contentMetaDescription || "",
              content: existingWorkflow.contentBody || "",
              h2Suggestions: [],
            });
            if (existingWorkflow.wireframeId) {
              setGeneratedWireframeId(existingWorkflow.wireframeId);
            }
            toast({ 
              title: "Workflow chargé", 
              description: `Progression restaurée (étape ${existingWorkflow.currentStep || 1})` 
            });
          } else {
            // Reset for new audit without existing workflow
            setWorkflowId(null);
            setWorkflowName("");
          }
        })
        .catch(() => {
          // No existing workflow, that's fine
          setWorkflowId(null);
          setWorkflowName("");
        });
    }
  }, [selectedAuditId]);

  const generateWireframeMutation = useMutation({
    mutationFn: async (auditId: number) => {
      const response = await apiRequest("POST", "/api/wireframes/generate-from-audit", { 
        auditId,
        contentDraft: {
          title: contentDraft.title,
          metaTitle: contentDraft.metaTitle,
          metaDescription: contentDraft.metaDescription,
          content: contentDraft.content,
        },
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({ title: "Wireframe généré", description: "Structure créée avec le contenu et éléments récurrents" });
      setGeneratedWireframeId(data.id);
    },
    onError: (error: Error) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const duplicateWireframeMutation = useMutation({
    mutationFn: async (wireframeId: number) => {
      const response = await apiRequest("POST", `/api/wireframes/${wireframeId}/duplicate`);
      return response.json();
    },
    onSuccess: (data) => {
      toast({ title: "Wireframe dupliqué", description: "Une copie a été créée pour ce workflow" });
      setGeneratedWireframeId(data.id);
      queryClient.invalidateQueries({ queryKey: ["/api/wireframes"] });
    },
    onError: (error: Error) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const generateContentMutation = useMutation({
    mutationFn: async () => {
      if (!selectedAudit) throw new Error("Audit non sélectionné");
      
      const wireframeData = generatedWireframe ? {
        name: generatedWireframe.name,
        description: generatedWireframe.description,
        pages: generatedWireframe.pages?.map(page => ({
          name: page.name,
          elements: page.elements?.map(el => ({
            type: el.type,
            label: el.label,
          })) || [],
        })) || [],
      } : null;
      
      const response = await apiRequest("POST", "/api/seo/generate-content-from-audit", {
        keyword: selectedAudit.keyword,
        recommendations: [],
        suggestedStructure: [],
        suggestedSections: [],
        suggestedContentTypes: [],
        keyDifferentiators: [],
        seoTips: [],
        averageWordCount: insights?.averageWordCount || 800,
        wireframeData,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setContentDraft({
        title: data.title || "",
        metaTitle: data.metaTitle || "",
        metaDescription: data.metaDescription || "",
        content: data.content || "",
        h2Suggestions: insights?.pageConstructionRecommendations?.suggestedSections || [],
      });
      toast({ 
        title: "Contenu généré", 
        description: "Le contenu SEO a été généré par notre expert IA" 
      });
    },
    onError: (error: Error) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  // Save workflow mutation
  const saveWorkflowMutation = useMutation({
    mutationFn: async () => {
      if (!selectedAuditId) throw new Error("Aucun audit sélectionné");
      
      const workflowData = {
        name: workflowName || selectedAudit?.keyword || "Nouveau workflow",
        seoAuditId: selectedAuditId,
        clientId: selectedAudit?.clientId || null,
        projectId: selectedAudit?.projectId || null,
        currentStep,
        contentTitle: contentDraft.title || null,
        contentMetaTitle: contentDraft.metaTitle || null,
        contentMetaDescription: contentDraft.metaDescription || null,
        contentBody: contentDraft.content || null,
        wireframeId: generatedWireframeId || null,
        status: currentStep === 3 ? "completed" : "in_progress",
      };

      if (workflowId) {
        // Update existing workflow
        const response = await apiRequest("PATCH", `/api/seo/workflows/${workflowId}`, workflowData);
        return response.json();
      } else {
        // Create new workflow
        const response = await apiRequest("POST", "/api/seo/workflows", workflowData);
        return response.json();
      }
    },
    onSuccess: (data) => {
      setWorkflowId(data.id);
      setWorkflowName(data.name);
      toast({ 
        title: "Sauvegardé", 
        description: `Étape ${currentStep} sauvegardée avec succès` 
      });
      queryClient.invalidateQueries({ queryKey: ["/api/seo/workflows"] });
    },
    onError: (error: Error) => {
      toast({ title: "Erreur de sauvegarde", description: error.message, variant: "destructive" });
    },
  });

  const handleSaveWorkflow = () => {
    saveWorkflowMutation.mutate();
  };

  // Save manual recurring elements
  const saveManualElementsMutation = useMutation({
    mutationFn: async (elements: string[]) => {
      if (!selectedAuditId) throw new Error("Aucun audit sélectionné");
      const response = await apiRequest("PATCH", `/api/audit/${selectedAuditId}/manual-recurring-elements`, {
        manualRecurringElements: elements,
      });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Éléments sauvegardés" });
      queryClient.invalidateQueries({ queryKey: ["/api/audit", selectedAuditId] });
    },
    onError: (error: Error) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const insights = selectedAudit?.summaryInsights as {
    dominantContentTypes?: { type: string; count: number }[];
    averageWordCount?: number;
    averageH2Count?: number;
    recommendations?: string[];
    recurringElements?: string[];
    manualRecurringElements?: string[];
    commonStructures?: string[];
    pageConstructionRecommendations?: {
      suggestedStructure?: string[];
      suggestedSections?: string[];
      suggestedContentTypes?: string[];
      keyDifferentiators?: string[];
      seoTips?: string[];
    };
  } | null;

  useEffect(() => {
    if (insights?.pageConstructionRecommendations?.suggestedSections) {
      setContentDraft(prev => ({
        ...prev,
        h2Suggestions: insights.pageConstructionRecommendations?.suggestedSections || [],
      }));
    }
  }, [insights]);

  const completedAudits = audits?.filter(a => a.status === "completed") || [];

  const canGoNext = () => {
    if (currentStep === 1) return !!selectedAuditId && selectedAudit?.status === "completed";
    if (currentStep === 2) return true;
    if (currentStep === 3) return contentDraft.title.trim().length > 0;
    return false;
  };

  const goToStep = (step: number) => {
    if (step < currentStep || canGoNext()) {
      setCurrentStep(step);
    }
  };

  const handleNext = () => {
    if (currentStep < 4 && canGoNext()) {
      // Initialize revision data when going to step 4 (from step 3 rédaction)
      if (currentStep === 3) {
        const pageConstruction = insights?.pageConstructionRecommendations || {};
        const extractedHeadings = extractHeadingsFromHtml(contentDraft.content);
        setRevisionData({
          recommendations: insights?.recommendations || [],
          suggestedStructure: extractedHeadings.length > 0 ? extractedHeadings : (pageConstruction.suggestedStructure || []),
          suggestedContentTypes: pageConstruction.suggestedContentTypes || [],
          keyDifferentiators: pageConstruction.keyDifferentiators || [],
          seoTips: pageConstruction.seoTips || [],
        });
      }
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleGenerateWireframe = () => {
    if (selectedAuditId) {
      generateWireframeMutation.mutate(selectedAuditId);
    }
  };

  const [isExporting, setIsExporting] = useState(false);

  const handleExportPdf = async () => {
    console.log("handleExportPdf called - selectedAuditId:", selectedAuditId, "generatedWireframeId:", generatedWireframeId);
    if (!selectedAuditId) {
      console.log("No selectedAuditId, aborting export");
      return;
    }
    
    setIsExporting(true);
    try {
      let wireframeImages: string[] = [];
      
      // Capture wireframe preview in slices for multi-page PDF
      // Use element boundaries to avoid cutting text in the middle
      console.log("wireframePreviewRef.current:", wireframePreviewRef.current);
      if (wireframePreviewRef.current && generatedWireframeId && generatedWireframe?.pages?.[0]?.elements) {
        try {
          console.log("Capturing wireframe with html2canvas...");
          const element = wireframePreviewRef.current;
          const fullCanvas = await html2canvas(element, {
            backgroundColor: '#ffffff',
            scale: 3, // Higher quality for better PDF readability
            useCORS: true,
            logging: false,
          });
          
          const fullWidth = fullCanvas.width;
          const fullHeight = fullCanvas.height;
          
          // Get wireframe dimensions and scale factor used in preview
          const wfWidth = generatedWireframe.width || 800;
          const wfHeight = generatedWireframe.height || 600;
          const maxPreviewWidth = 1000; // Match WireframePreview component
          const previewScale = maxPreviewWidth / wfWidth;
          const canvasScale = 3; // html2canvas scale (matches scale setting above)
          const combinedScale = previewScale * canvasScale;
          
          // Get element bottom positions in canvas coordinates, sorted
          const elements = generatedWireframe.pages[0].elements;
          const elementBottoms = elements
            .map((el: any) => ((el.y || 0) + (el.height || 50)) * combinedScale)
            .sort((a: number, b: number) => a - b);
          
          // Target slice height for landscape pages
          const sliceHeightTarget = 1800;
          
          // Find smart cut points that don't cut through elements
          const cutPoints: number[] = [0];
          let currentY = 0;
          
          while (currentY < fullHeight) {
            const targetY = currentY + sliceHeightTarget;
            
            if (targetY >= fullHeight) {
              cutPoints.push(fullHeight);
              break;
            }
            
            // Find the best cut point: the largest element bottom that's <= targetY
            // This ensures we cut AFTER an element ends, not in the middle
            let bestCut = targetY;
            for (let i = elementBottoms.length - 1; i >= 0; i--) {
              const bottom = elementBottoms[i];
              if (bottom > currentY + 200 && bottom <= targetY) {
                bestCut = bottom;
                break;
              }
            }
            
            // If no good cut found, just use target (fallback)
            cutPoints.push(Math.min(bestCut, fullHeight));
            currentY = bestCut;
          }
          
          console.log(`Wireframe dimensions: ${fullWidth}x${fullHeight}, cut points:`, cutPoints);
          
          // Create slices based on smart cut points
          for (let i = 0; i < cutPoints.length - 1; i++) {
            const yStart = cutPoints[i];
            const yEnd = cutPoints[i + 1];
            const sliceHeight = yEnd - yStart;
            
            if (sliceHeight <= 0) continue;
            
            const sliceCanvas = document.createElement('canvas');
            sliceCanvas.width = fullWidth;
            sliceCanvas.height = sliceHeight;
            const ctx = sliceCanvas.getContext('2d');
            
            if (ctx) {
              ctx.drawImage(
                fullCanvas,
                0, yStart, fullWidth, sliceHeight,
                0, 0, fullWidth, sliceHeight
              );
              const sliceDataUrl = sliceCanvas.toDataURL('image/jpeg', 0.9);
              wireframeImages.push(sliceDataUrl);
              console.log(`Slice ${i + 1}/${cutPoints.length - 1} captured (y: ${yStart}-${yEnd}), size: ${sliceDataUrl.length}`);
            }
          }
        } catch (captureError) {
          console.error('Wireframe capture failed:', captureError);
        }
      } else if (wireframePreviewRef.current && generatedWireframeId) {
        // Fallback: simple slicing without element awareness
        try {
          const element = wireframePreviewRef.current;
          const fullCanvas = await html2canvas(element, {
            backgroundColor: '#ffffff',
            scale: 2,
            useCORS: true,
            logging: false,
          });
          
          const fullWidth = fullCanvas.width;
          const fullHeight = fullCanvas.height;
          const sliceHeightTarget = 1400;
          const numSlices = Math.ceil(fullHeight / sliceHeightTarget);
          
          for (let i = 0; i < numSlices; i++) {
            const yStart = i * sliceHeightTarget;
            const sliceHeight = Math.min(sliceHeightTarget, fullHeight - yStart);
            
            const sliceCanvas = document.createElement('canvas');
            sliceCanvas.width = fullWidth;
            sliceCanvas.height = sliceHeight;
            const ctx = sliceCanvas.getContext('2d');
            
            if (ctx) {
              ctx.drawImage(fullCanvas, 0, yStart, fullWidth, sliceHeight, 0, 0, fullWidth, sliceHeight);
              wireframeImages.push(sliceCanvas.toDataURL('image/jpeg', 0.9));
            }
          }
        } catch (captureError) {
          console.error('Wireframe capture failed:', captureError);
        }
      }

      console.log("Sending PDF export request with", wireframeImages.length, "wireframe slices...");
      const response = await fetch("/api/seo/export-workflow-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          auditId: selectedAuditId,
          contentDraft: {
            title: contentDraft.title,
            metaTitle: contentDraft.metaTitle,
            metaDescription: contentDraft.metaDescription,
            content: contentDraft.content,
          },
          wireframeId: generatedWireframeId,
          wireframeImages: wireframeImages,
          // Send revision data (editable in step 4)
          revisionData: {
            recommendations: revisionData.recommendations,
            suggestedStructure: revisionData.suggestedStructure,
            suggestedContentTypes: revisionData.suggestedContentTypes,
            keyDifferentiators: revisionData.keyDifferentiators,
            seoTips: revisionData.seoTips,
          },
        }),
      });

      if (!response.ok) throw new Error("Erreur lors de l'export");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `rapport-seo-${selectedAudit?.keyword?.replace(/[^a-z0-9]/gi, '-') || 'export'}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      
      toast({ title: "PDF exporté", description: "Le rapport a été téléchargé avec succès" });
    } catch (error) {
      toast({ title: "Erreur", description: "Impossible d'exporter le PDF", variant: "destructive" });
    } finally {
      setIsExporting(false);
    }
  };

  // Helper function to capture wireframe images
  const captureWireframeImages = async (): Promise<string[]> => {
    let wireframeImages: string[] = [];
    
    if (wireframePreviewRef.current && generatedWireframeId && generatedWireframe?.pages?.[0]?.elements) {
      try {
        const element = wireframePreviewRef.current;
        const fullCanvas = await html2canvas(element, {
          backgroundColor: '#ffffff',
          scale: 3,
          useCORS: true,
          logging: false,
        });
        
        const fullWidth = fullCanvas.width;
        const fullHeight = fullCanvas.height;
        
        const wfWidth = generatedWireframe.width || 800;
        const maxPreviewWidth = 1000; // Match WireframePreview component
        const previewScale = maxPreviewWidth / wfWidth;
        const canvasScale = 3;
        const combinedScale = previewScale * canvasScale;
        
        const elements = generatedWireframe.pages[0].elements;
        const elementBottoms = elements
          .map((el: any) => ((el.y || 0) + (el.height || 50)) * combinedScale)
          .sort((a: number, b: number) => a - b);
        
        const sliceHeightTarget = 1800; // Smaller slices for landscape pages
        const cutPoints: number[] = [0];
        let currentY = 0;
        
        while (currentY < fullHeight) {
          const targetY = currentY + sliceHeightTarget;
          if (targetY >= fullHeight) {
            cutPoints.push(fullHeight);
            break;
          }
          
          let bestCut = targetY;
          for (let i = elementBottoms.length - 1; i >= 0; i--) {
            const bottom = elementBottoms[i];
            if (bottom > currentY + 200 && bottom <= targetY) {
              bestCut = bottom;
              break;
            }
          }
          
          cutPoints.push(Math.min(bestCut, fullHeight));
          currentY = bestCut;
        }
        
        for (let i = 0; i < cutPoints.length - 1; i++) {
          const yStart = cutPoints[i];
          const yEnd = cutPoints[i + 1];
          const sliceHeight = yEnd - yStart;
          
          if (sliceHeight <= 0) continue;
          
          const sliceCanvas = document.createElement('canvas');
          sliceCanvas.width = fullWidth;
          sliceCanvas.height = sliceHeight;
          const ctx = sliceCanvas.getContext('2d');
          
          if (ctx) {
            ctx.drawImage(fullCanvas, 0, yStart, fullWidth, sliceHeight, 0, 0, fullWidth, sliceHeight);
            wireframeImages.push(sliceCanvas.toDataURL('image/jpeg', 0.9));
          }
        }
      } catch (captureError) {
        console.error('Wireframe capture failed:', captureError);
      }
    }
    
    return wireframeImages;
  };

  // Handle creating or updating task with PDF
  const handleCreateOrUpdateTask = async () => {
    if (!selectedAuditId) return;
    
    if (taskMode === "create" && !selectedProjectForTask) {
      toast({ title: "Erreur", description: "Veuillez sélectionner un projet", variant: "destructive" });
      return;
    }
    
    if (taskMode === "update" && !selectedTaskForUpdate) {
      toast({ title: "Erreur", description: "Veuillez sélectionner une tâche", variant: "destructive" });
      return;
    }
    
    setIsCreatingTask(true);
    try {
      const wireframeImages = await captureWireframeImages();
      
      const response = await fetch("/api/seo/create-task-with-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          auditId: selectedAuditId,
          contentDraft: {
            title: contentDraft.title,
            metaTitle: contentDraft.metaTitle,
            metaDescription: contentDraft.metaDescription,
            content: contentDraft.content,
          },
          wireframeId: generatedWireframeId,
          wireframeImages,
          revisionData: {
            recommendations: revisionData.recommendations,
            suggestedStructure: revisionData.suggestedStructure,
            suggestedContentTypes: revisionData.suggestedContentTypes,
            keyDifferentiators: revisionData.keyDifferentiators,
            seoTips: revisionData.seoTips,
          },
          mode: taskMode,
          taskId: taskMode === "update" ? selectedTaskForUpdate : undefined,
          projectId: taskMode === "create" ? selectedProjectForTask : undefined,
          parentTaskId: taskMode === "create" && selectedParentTask ? selectedParentTask : undefined,
          taskTitle: taskTitle || `Contenu Page ${selectedAudit?.keyword}`,
          taskDescription: taskDescription || `Contenu généré pour le mot-clé: ${selectedAudit?.keyword}`,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Erreur lors de la création de la tâche");
      }
      
      const result = await response.json();
      
      toast({ 
        title: taskMode === "create" ? "Tâche créée" : "Tâche mise à jour", 
        description: `${result.task.title} avec le PDF attaché` 
      });
      
      // Invalidate tasks cache
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      
      setTaskDialogOpen(false);
      
      // Navigate to the task
      navigate(`/projects/${result.task.projectId}?task=${result.task.id}`);
      
    } catch (error: any) {
      toast({ title: "Erreur", description: error.message || "Impossible de créer la tâche", variant: "destructive" });
    } finally {
      setIsCreatingTask(false);
    }
  };

  // Initialize task dialog values when opening (only when dialog opens, not on every render)
  const prevDialogOpenRef = useRef(false);
  useEffect(() => {
    // Only initialize when dialog opens (false -> true transition)
    if (taskDialogOpen && !prevDialogOpenRef.current) {
      setTaskMode("create");
      setSelectedProjectForTask(selectedAudit?.projectId || null);
      setSelectedTaskForUpdate(null);
      setSelectedParentTask(null);
      setTaskTitle(`Contenu Page ${selectedAudit?.keyword || ""}`);
      setTaskDescription(`Contenu généré pour le mot-clé: ${selectedAudit?.keyword || ""}`);
    }
    prevDialogOpenRef.current = taskDialogOpen;
  }, [taskDialogOpen, selectedAudit?.projectId, selectedAudit?.keyword]);

  const clientName = clients?.find(c => c.id === selectedAudit?.clientId)?.name;
  const projectName = projects?.find(p => p.id === selectedAudit?.projectId)?.name;

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Workflow de Contenu</h1>
          <p className="text-muted-foreground mt-1">
            Processus guidé : Audit → Rédaction → Wireframe
          </p>
        </div>
      </div>

      {/* Stepper */}
      <div className="flex items-center justify-center gap-0 px-8">
        {STEPS.map((step, index) => {
          const StepIcon = step.icon;
          const isCompleted = currentStep > step.id;
          const isCurrent = currentStep === step.id;
          
          return (
            <div key={step.id} className="flex items-center">
              <button
                onClick={() => goToStep(step.id)}
                className={`flex flex-col items-center gap-2 px-6 py-3 rounded-lg transition-all ${
                  isCurrent 
                    ? "bg-primary text-primary-foreground" 
                    : isCompleted 
                      ? "bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 cursor-pointer hover:bg-green-200 dark:hover:bg-green-800" 
                      : "bg-muted text-muted-foreground"
                }`}
                disabled={!isCompleted && !isCurrent}
                data-testid={`step-${step.id}`}
              >
                <div className="flex items-center gap-2">
                  {isCompleted ? (
                    <Check className="h-5 w-5" />
                  ) : (
                    <StepIcon className="h-5 w-5" />
                  )}
                  <span className="font-medium">{step.title}</span>
                </div>
                <span className="text-xs opacity-80">{step.description}</span>
              </button>
              
              {index < STEPS.length - 1 && (
                <ChevronRight className={`h-6 w-6 mx-2 ${
                  currentStep > step.id ? "text-green-500" : "text-muted-foreground"
                }`} />
              )}
            </div>
          );
        })}
      </div>

      {/* Step Content */}
      <div className="min-h-[500px]">
        {/* Step 1: Audit Selection */}
        {currentStep === 1 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Search className="h-5 w-5" />
                  Sélectionner un Audit
                </CardTitle>
                <CardDescription>
                  Choisissez un audit de contenu existant pour démarrer le processus
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {auditsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                ) : completedAudits.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <p>Aucun audit disponible</p>
                    <Button 
                      variant="link" 
                      onClick={() => navigate("/audit-seo")}
                      className="mt-2"
                    >
                      Créer un nouvel audit
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[400px] overflow-y-auto">
                    {completedAudits.map((audit) => {
                      const auditClient = clients?.find(c => c.id === audit.clientId);
                      return (
                        <div
                          key={audit.id}
                          onClick={() => setSelectedAuditId(audit.id)}
                          className={`p-4 rounded-lg border cursor-pointer transition-all ${
                            selectedAuditId === audit.id
                              ? "border-primary bg-primary/5"
                              : "border-border hover:border-primary/50"
                          }`}
                          data-testid={`audit-item-${audit.id}`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium">{audit.keyword}</p>
                              <p className="text-sm text-muted-foreground">
                                {auditClient?.name || "Sans client"} • {audit.totalResults} résultats
                              </p>
                            </div>
                            <Badge variant={selectedAuditId === audit.id ? "default" : "outline"}>
                              {selectedAuditId === audit.id ? "Sélectionné" : "Choisir"}
                            </Badge>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Audit Details Panel */}
            <Card className={selectedAuditId ? "" : "opacity-50"}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Détails de l'Audit
                </CardTitle>
                <CardDescription>
                  {selectedAuditId 
                    ? "Informations de l'audit sélectionné" 
                    : "Sélectionnez un audit pour voir ses détails"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {auditLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                ) : selectedAudit ? (
                  <div className="space-y-4">
                    {/* Keyword */}
                    <div className="p-3 bg-primary/5 rounded-lg border border-primary/20">
                      <Label className="text-xs text-muted-foreground">Mot-clé ciblé</Label>
                      <p className="font-semibold text-lg">{selectedAudit.keyword}</p>
                    </div>

                    {/* Client & Project */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 bg-muted/50 rounded-lg">
                        <Label className="text-xs text-muted-foreground">Client</Label>
                        <p className="font-medium">{clientName || "Non assigné"}</p>
                      </div>
                      <div className="p-3 bg-muted/50 rounded-lg">
                        <Label className="text-xs text-muted-foreground">Projet</Label>
                        <p className="font-medium">{projectName || "Non assigné"}</p>
                      </div>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="p-3 bg-muted/50 rounded-lg text-center">
                        <Label className="text-xs text-muted-foreground">Résultats</Label>
                        <p className="font-bold text-xl">{selectedAudit.totalResults || 0}</p>
                      </div>
                      <div className="p-3 bg-muted/50 rounded-lg text-center">
                        <Label className="text-xs text-muted-foreground">Statut</Label>
                        <Badge 
                          variant={selectedAudit.status === "completed" ? "default" : "secondary"}
                          className="mt-1"
                        >
                          {selectedAudit.status === "completed" ? "Terminé" : selectedAudit.status}
                        </Badge>
                      </div>
                      <div className="p-3 bg-muted/50 rounded-lg text-center">
                        <Label className="text-xs text-muted-foreground">Date</Label>
                        <p className="text-sm font-medium">
                          {selectedAudit.createdAt 
                            ? new Date(selectedAudit.createdAt).toLocaleDateString('fr-FR')
                            : "-"}
                        </p>
                      </div>
                    </div>

                    {/* Recurring Elements - SERP Tags + AI + Manual */}
                    {(() => {
                      const auditInsights = selectedAudit.summaryInsights as any;
                      const aiRecurringElements = auditInsights?.recurringElements || [];
                      const manualRecurringElements = auditInsights?.manualRecurringElements || [];
                      const commonStructures = auditInsights?.commonStructures || [];
                      
                      // Compute SERP contentTags (CTA, FAQ, Formulaire, etc.) from audit results
                      const serpTagCounts: Record<string, number> = {};
                      (selectedAudit.results || []).forEach((result: any) => {
                        (result.contentTags || []).forEach((tag: string) => {
                          serpTagCounts[tag] = (serpTagCounts[tag] || 0) + 1;
                        });
                      });
                      const serpRecurringTags = Object.entries(serpTagCounts)
                        .sort((a, b) => b[1] - a[1])
                        .map(([tag, count]) => ({ tag, count, total: selectedAudit.results?.length || 0 }));
                      
                      return (
                        <div className="space-y-3">
                          <Label className="text-sm font-medium flex items-center gap-2">
                            <span className="text-lg">🔄</span>
                            Éléments récurrents
                          </Label>
                          
                          {/* SERP Tags from audit results */}
                          {serpRecurringTags.length > 0 && (
                            <div className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
                              <p className="text-xs font-semibold mb-2 text-blue-700 dark:text-blue-400 flex items-center gap-1">
                                <TrendingUp className="h-3 w-3" />
                                Basé sur les tags SERP
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {serpRecurringTags.map(({ tag, count, total }, index) => {
                                  const percent = Math.round((count / total) * 100);
                                  const colorClass = percent >= 60 
                                    ? "bg-green-100 dark:bg-green-900/50 border-green-300 dark:border-green-700 text-green-800 dark:text-green-200"
                                    : percent >= 40
                                    ? "bg-yellow-100 dark:bg-yellow-900/50 border-yellow-300 dark:border-yellow-700 text-yellow-800 dark:text-yellow-200"
                                    : "bg-gray-100 dark:bg-gray-900/50 border-gray-300 dark:border-gray-700 text-gray-800 dark:text-gray-200";
                                  return (
                                    <Badge 
                                      key={`serp-${index}`} 
                                      variant="outline"
                                      className={`${colorClass} text-xs`}
                                    >
                                      {typeof tag === 'object' ? JSON.stringify(tag) : String(tag)} ({count}/{total} - {percent}%)
                                    </Badge>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                          
                          {/* AI-detected elements */}
                          {(aiRecurringElements.length > 0 || commonStructures.length > 0) && (
                            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-800">
                              <p className="text-xs font-semibold mb-2 text-amber-700 dark:text-amber-400 flex items-center gap-1">
                                <Sparkles className="h-3 w-3" />
                                Détectés par l'IA
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {[...aiRecurringElements, ...commonStructures].map((element: string, index: number) => (
                                  <Badge 
                                    key={`ai-${index}`} 
                                    variant="outline"
                                    className="bg-amber-100 dark:bg-amber-900/50 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-xs"
                                  >
                                    {typeof element === 'object' ? JSON.stringify(element) : String(element)}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          )}
                          
                          {/* Manual elements */}
                          <div className="p-3 bg-purple-50 dark:bg-purple-950/30 rounded-lg border border-purple-200 dark:border-purple-800">
                            <p className="text-xs font-semibold mb-2 text-purple-700 dark:text-purple-400 flex items-center gap-1">
                              <Plus className="h-3 w-3" />
                              Ajoutés manuellement
                            </p>
                            <div className="flex flex-wrap gap-1.5 mb-2">
                              {manualRecurringElements.map((element: string, index: number) => (
                                <Badge 
                                  key={`manual-${index}`} 
                                  variant="outline"
                                  className="bg-purple-100 dark:bg-purple-900/50 border-purple-300 dark:border-purple-700 text-purple-800 dark:text-purple-200 text-xs cursor-pointer hover:bg-purple-200"
                                  onClick={() => {
                                    const updated = manualRecurringElements.filter((_: string, i: number) => i !== index);
                                    saveManualElementsMutation.mutate(updated);
                                  }}
                                >
                                  {element}
                                  <span className="ml-1 text-purple-500">×</span>
                                </Badge>
                              ))}
                              {manualRecurringElements.length === 0 && (
                                <span className="text-xs text-muted-foreground italic">Aucun élément manuel</span>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <Input
                                placeholder="Ajouter un élément..."
                                className="h-7 text-xs"
                                id="new-recurring-element"
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    const input = e.target as HTMLInputElement;
                                    if (input.value.trim()) {
                                      const updated = [...manualRecurringElements, input.value.trim()];
                                      saveManualElementsMutation.mutate(updated);
                                      input.value = '';
                                    }
                                  }
                                }}
                              />
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2"
                                onClick={() => {
                                  const input = document.getElementById('new-recurring-element') as HTMLInputElement;
                                  if (input?.value.trim()) {
                                    const updated = [...manualRecurringElements, input.value.trim()];
                                    saveManualElementsMutation.mutate(updated);
                                    input.value = '';
                                  }
                                }}
                              >
                                <Plus className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                          
                          <p className="text-xs text-muted-foreground">
                            Ces éléments seront intégrés dans le wireframe généré.
                          </p>
                        </div>
                      );
                    })()}

                    {/* Suggested Sections */}
                    {(() => {
                      const auditInsights = selectedAudit.summaryInsights as any;
                      const suggestedSections = auditInsights?.pageConstructionRecommendations?.suggestedSections || [];
                      
                      if (suggestedSections.length === 0) return null;
                      
                      return (
                        <div className="space-y-2">
                          <Label className="text-sm font-medium flex items-center gap-2">
                            <span className="text-lg">📑</span>
                            Sections suggérées
                          </Label>
                          <div className="max-h-[120px] overflow-y-auto space-y-1">
                            {suggestedSections.slice(0, 8).map((section: any, index: number) => (
                              <div 
                                key={index}
                                className="p-2 bg-blue-50 dark:bg-blue-950/30 rounded border border-blue-200 dark:border-blue-800 text-sm"
                              >
                                <span className="text-blue-800 dark:text-blue-200">{typeof section === 'object' ? JSON.stringify(section) : String(section)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Top Results Preview - Compact */}
                    {selectedAudit.results && selectedAudit.results.length > 0 && (
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Top résultats analysés</Label>
                        <div className="max-h-[100px] overflow-y-auto space-y-1">
                          {selectedAudit.results.slice(0, 3).map((result: any, index: number) => (
                            <div 
                              key={index}
                              className="p-2 bg-muted/30 rounded border text-sm flex items-center gap-2"
                            >
                              <Badge variant="outline" className="text-xs shrink-0">
                                #{index + 1}
                              </Badge>
                              <span className="font-medium truncate text-xs">
                                {result.title || result.url || `Résultat ${index + 1}`}
                              </span>
                            </div>
                          ))}
                        </div>
                        {selectedAudit.results.length > 3 && (
                          <p className="text-xs text-muted-foreground text-center">
                            +{selectedAudit.results.length - 3} autres résultats
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-12 text-muted-foreground">
                    <Search className="h-12 w-12 mx-auto mb-4 opacity-30" />
                    <p>Aucun audit sélectionné</p>
                    <p className="text-sm mt-1">Cliquez sur un audit à gauche pour voir ses détails</p>
                  </div>
                )}
              </CardContent>
            </Card>

          </div>
        )}

        {/* Step 3: Content Writing */}
        {currentStep === 3 && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      Rédaction du Contenu
                    </span>
                    <Button
                      onClick={() => generateContentMutation.mutate()}
                      disabled={generateContentMutation.isPending || !selectedAudit || !generatedWireframe || isLoadingWireframe}
                      size="sm"
                      className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                      data-testid="button-generate-content-ai"
                    >
                      {generateContentMutation.isPending ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Génération...
                        </>
                      ) : isLoadingWireframe ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Chargement wireframe...
                        </>
                      ) : (
                        <>
                          <Wand2 className="h-4 w-4 mr-2" />
                          Générer avec l'IA Expert SEO
                        </>
                      )}
                    </Button>
                  </CardTitle>
                  <CardDescription>
                    {!generatedWireframe && generatedWireframeId ? (
                      "Chargement du wireframe en cours..."
                    ) : !generatedWireframe ? (
                      "Veuillez d'abord créer ou lier un wireframe à l'étape 2 pour générer le contenu"
                    ) : (
                      `Contenu généré depuis le wireframe "${generatedWireframe.name}"`
                    )}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="title">Slug</Label>
                      <Input
                        id="title"
                        placeholder="Titre principal de la page"
                        value={contentDraft.title}
                        onChange={(e) => setContentDraft(prev => ({ ...prev, title: e.target.value }))}
                        data-testid="input-content-title"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="metaTitle">Meta Title</Label>
                      <Input
                        id="metaTitle"
                        placeholder="Titre pour les moteurs de recherche"
                        value={contentDraft.metaTitle}
                        onChange={(e) => setContentDraft(prev => ({ ...prev, metaTitle: e.target.value }))}
                        data-testid="input-meta-title"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="metaDescription">Meta Description</Label>
                    <Textarea
                      id="metaDescription"
                      placeholder="Description pour les résultats de recherche (150-160 caractères)"
                      value={contentDraft.metaDescription}
                      onChange={(e) => setContentDraft(prev => ({ ...prev, metaDescription: e.target.value }))}
                      rows={2}
                      data-testid="textarea-meta-description"
                    />
                    <p className="text-xs text-muted-foreground">
                      {contentDraft.metaDescription.length}/160 caractères
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="content">Contenu</Label>
                    <RichTextEditor
                      value={contentDraft.content}
                      onChange={(html) => setContentDraft(prev => ({ ...prev, content: html }))}
                      placeholder="Rédigez votre contenu ici... Utilisez les suggestions de H2 comme structure."
                    />
                    <p className="text-xs text-muted-foreground">
                      {contentDraft.content.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(w => w).length} mots 
                      {insights?.averageWordCount && (
                        <> • Objectif : ~{insights.averageWordCount} mots</>
                      )}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-4">
              <Card className="border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-900/10">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2 text-blue-700 dark:text-blue-400">
                    <Layout className="h-4 w-4" />
                    Construction de Page Recommandée
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Recommandations IA basées sur l'analyse SERP
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {insights?.pageConstructionRecommendations?.suggestedStructure && 
                   insights.pageConstructionRecommendations.suggestedStructure.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold mb-1 text-blue-600 dark:text-blue-400">Structure suggérée :</p>
                      <ul className="space-y-1">
                        {insights.pageConstructionRecommendations.suggestedStructure.map((item, i) => (
                          <li key={i} className="text-xs text-muted-foreground pl-2 border-l-2 border-blue-300">
                            {typeof item === 'object' ? JSON.stringify(item) : String(item)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {insights?.pageConstructionRecommendations?.suggestedContentTypes && 
                   insights.pageConstructionRecommendations.suggestedContentTypes.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold mb-1 text-blue-600 dark:text-blue-400">Types de contenu :</p>
                      <div className="flex flex-wrap gap-1">
                        {insights.pageConstructionRecommendations.suggestedContentTypes.map((type, i) => (
                          <Badge key={i} variant="secondary" className="text-xs">
                            {typeof type === 'object' ? JSON.stringify(type) : String(type)}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {insights?.pageConstructionRecommendations?.keyDifferentiators && 
                   insights.pageConstructionRecommendations.keyDifferentiators.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold mb-1 text-blue-600 dark:text-blue-400">Points de différenciation :</p>
                      <ul className="space-y-1">
                        {insights.pageConstructionRecommendations.keyDifferentiators.map((item, i) => (
                          <li key={i} className="text-xs text-muted-foreground flex items-start gap-1">
                            <Sparkles className="h-3 w-3 mt-0.5 text-amber-500 flex-shrink-0" />
                            {typeof item === 'object' ? JSON.stringify(item) : String(item)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {insights?.pageConstructionRecommendations?.seoTips && 
                   insights.pageConstructionRecommendations.seoTips.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold mb-1 text-blue-600 dark:text-blue-400">Conseils SEO :</p>
                      <ul className="space-y-1">
                        {insights.pageConstructionRecommendations.seoTips.slice(0, 4).map((tip, i) => (
                          <li key={i} className="text-xs text-muted-foreground flex items-start gap-1">
                            <Check className="h-3 w-3 mt-0.5 text-green-500 flex-shrink-0" />
                            {typeof tip === 'object' ? JSON.stringify(tip) : String(tip)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {insights?.recommendations && insights.recommendations.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold mb-1 text-blue-600 dark:text-blue-400">Recommandations générales :</p>
                      <ul className="space-y-1">
                        {insights.recommendations.slice(0, 3).map((rec, i) => (
                          <li key={i} className="text-xs text-muted-foreground flex items-start gap-1">
                            <ArrowRight className="h-3 w-3 mt-0.5 text-primary flex-shrink-0" />
                            {typeof rec === 'object' ? JSON.stringify(rec) : String(rec)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </Card>

            </div>
          </div>
        )}

        {/* Step 2: Wireframe */}
        {currentStep === 2 && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Layout className="h-5 w-5" />
                  Wireframe
                </CardTitle>
                <CardDescription>
                  Générez un nouveau wireframe ou liez-en un existant
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {!generatedWireframeId ? (
                  <div className="space-y-6">
                    {/* Option 1: Generate new wireframe */}
                    <div className="p-6 border rounded-lg bg-gradient-to-br from-primary/5 to-primary/10">
                      <div className="text-center">
                        <Sparkles className="h-12 w-12 mx-auto text-primary mb-3" />
                        <h3 className="font-semibold text-lg mb-2">Générer un nouveau wireframe</h3>
                        <p className="text-sm text-muted-foreground mb-4">
                          Créez automatiquement une structure basée sur l'audit "{selectedAudit?.keyword}"
                        </p>
                        <Button
                          size="lg"
                          onClick={handleGenerateWireframe}
                          disabled={generateWireframeMutation.isPending}
                          data-testid="button-generate-wireframe"
                        >
                          {generateWireframeMutation.isPending ? (
                            <>
                              <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                              Génération en cours...
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-5 w-5 mr-2" />
                              Générer avec l'IA
                            </>
                          )}
                        </Button>
                      </div>
                    </div>

                    {/* Separator */}
                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t" />
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-background px-2 text-muted-foreground">ou</span>
                      </div>
                    </div>

                    {/* Option 2: Link existing wireframe */}
                    <div className="p-6 border rounded-lg">
                      <div className="text-center mb-4">
                        <Layout className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
                        <h3 className="font-semibold text-lg mb-2">Lier un wireframe existant</h3>
                        <p className="text-sm text-muted-foreground">
                          Sélectionnez un wireframe déjà créé pour ce workflow
                        </p>
                      </div>
                      {allWireframes && allWireframes.length > 0 ? (
                        <Select
                          value={generatedWireframeId?.toString() || ""}
                          onValueChange={(value) => {
                            const wireframeId = parseInt(value);
                            setGeneratedWireframeId(wireframeId);
                            toast({ 
                              title: "Wireframe lié", 
                              description: "Le wireframe a été associé au workflow" 
                            });
                          }}
                        >
                          <SelectTrigger data-testid="select-existing-wireframe">
                            <SelectValue placeholder="Choisir un wireframe existant..." />
                          </SelectTrigger>
                          <SelectContent>
                            {allWireframes.map((wf) => (
                              <SelectItem key={wf.id} value={wf.id.toString()}>
                                {wf.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <p className="text-center text-sm text-muted-foreground">
                          Aucun wireframe existant disponible
                        </p>
                      )}
                    </div>

                    {/* Separator */}
                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t" />
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-background px-2 text-muted-foreground">ou</span>
                      </div>
                    </div>

                    {/* Option 3: Use wireframe as template (duplicate) */}
                    <div className="p-6 border rounded-lg">
                      <div className="text-center mb-4">
                        <RefreshCw className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
                        <h3 className="font-semibold text-lg mb-2">Utiliser comme modèle</h3>
                        <p className="text-sm text-muted-foreground">
                          Dupliquez un wireframe existant pour l'adapter à ce projet
                        </p>
                      </div>
                      {allWireframes && allWireframes.length > 0 ? (
                        <div className="space-y-3">
                          <Select
                            value=""
                            onValueChange={(value) => {
                              const wireframeId = parseInt(value);
                              duplicateWireframeMutation.mutate(wireframeId);
                            }}
                          >
                            <SelectTrigger data-testid="select-template-wireframe">
                              <SelectValue placeholder="Choisir un wireframe à dupliquer..." />
                            </SelectTrigger>
                            <SelectContent>
                              {allWireframes.map((wf) => (
                                <SelectItem key={wf.id} value={wf.id.toString()}>
                                  {wf.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {duplicateWireframeMutation.isPending && (
                            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Duplication en cours...
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-center text-sm text-muted-foreground">
                          Aucun wireframe existant disponible
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                      <div className="flex items-center gap-3">
                        <Check className="h-6 w-6 text-green-500" />
                        <div>
                          <p className="font-medium">Wireframe créé avec succès</p>
                          <p className="text-sm text-muted-foreground">
                            {generatedWireframe?.name || "Wireframe"}
                            {generatedWireframe?.pages && ` • ${generatedWireframe.pages.length} page(s)`}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setGeneratedWireframeId(null)}
                          data-testid="button-change-wireframe"
                        >
                          Changer
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => navigate(`/wireframe/${generatedWireframeId}`)}
                          data-testid="button-view-wireframe"
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          Voir le Wireframe
                        </Button>
                      </div>
                    </div>

                    {generatedWireframe?.pages?.[0]?.elements && (
                      <div>
                        <Label className="text-sm font-medium">Éléments générés</Label>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {generatedWireframe.pages[0].elements.map((el: any, i: number) => (
                            <Badge key={i} variant="secondary">
                              {el.type}: {el.label || el.content?.substring(0, 20)}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Wireframe Preview for PDF capture - always rendered for capture, visible in accordion */}
                    {generatedWireframe?.pages?.[0]?.elements && (
                      <>
                        {/* Hidden preview container for PDF capture - always in DOM */}
                        <div 
                          style={{ 
                            position: 'absolute', 
                            left: '-9999px', 
                            top: '-9999px',
                            width: '1000px',
                            overflow: 'visible',
                          }}
                        >
                          <WireframePreview 
                            wireframe={generatedWireframe} 
                            previewRef={wireframePreviewRef}
                            recurringElements={auditRecurringElements}
                          />
                        </div>
                        
                        {/* Visible accordion for user to view */}
                        <Accordion type="single" collapsible className="mt-4">
                          <AccordionItem value="wireframe-preview" className="border rounded-lg">
                            <AccordionTrigger className="px-4 py-3 hover:no-underline">
                              <div className="flex items-center gap-2">
                                <Eye className="h-4 w-4 text-muted-foreground" />
                                <span className="font-medium">Aperçu du Wireframe</span>
                                <Badge variant="outline" className="ml-2 text-xs">
                                  {generatedWireframe.pages[0].elements.length} éléments
                                </Badge>
                              </div>
                            </AccordionTrigger>
                            <AccordionContent className="px-4 pb-4">
                              <WireframePreview 
                                wireframe={generatedWireframe} 
                                previewRef={null as any}
                                recurringElements={auditRecurringElements}
                              />
                            </AccordionContent>
                          </AccordionItem>
                        </Accordion>
                      </>
                    )}

                    {/* ACF Generator Section - Generate ACF JSON from wireframe */}
                    {generatedWireframe?.pages?.[0]?.elements && (
                      <div ref={acfMappingSectionRef} className="mt-6 pt-6 border-t">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-2">
                            <Settings className="h-5 w-5 text-purple-600" />
                            <Label className="text-base font-semibold">Générateur ACF</Label>
                          </div>
                          <Button
                            variant={showAcfMapping ? "default" : "outline"}
                            size="sm"
                            onClick={() => setShowAcfMapping(!showAcfMapping)}
                            data-testid="button-toggle-acf-mapping"
                          >
                            {showAcfMapping ? "Masquer" : "Configurer"}
                          </Button>
                        </div>
                        
                        {showAcfMapping && (
                          <div className="space-y-4 bg-muted/50 p-4 rounded-lg border">
                            <div className="p-3 bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 rounded-lg">
                              <p className="text-xs text-purple-800 dark:text-purple-200">
                                Configurez le type de champ ACF pour chaque élément du wireframe, puis exportez le fichier JSON importable dans WordPress ACF.
                              </p>
                            </div>
                            
                            <div className="space-y-3">
                              {getFilteredWireframeElements().map((el: any, index: number) => {
                                const elementId = el.id || `el_${index}`;
                                const isExcluded = excludedElements.has(elementId);
                                const mapping = acfMappings[elementId] || {};
                                const suggestedType = getDefaultAcfType(el.type);
                                
                                if (isExcluded) {
                                  return (
                                    <div key={elementId} className="bg-muted/30 p-3 rounded border border-dashed opacity-60 flex items-center justify-between">
                                      <div className="flex items-center gap-2">
                                        <Badge variant="outline" className="text-xs">
                                          {getElementLabel(el.type)}
                                        </Badge>
                                        <span className="text-sm text-muted-foreground line-through">
                                          {el.label || el.content?.substring(0, 30) || `Élément ${index + 1}`}
                                        </span>
                                        <Badge variant="destructive" className="text-xs">Exclu</Badge>
                                      </div>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                          setExcludedElements(prev => {
                                            const newSet = new Set(prev);
                                            newSet.delete(elementId);
                                            return newSet;
                                          });
                                        }}
                                        data-testid={`acf-restore-${elementId}`}
                                      >
                                        <RefreshCw className="h-4 w-4 mr-1" />
                                        Restaurer
                                      </Button>
                                    </div>
                                  );
                                }
                                
                                return (
                                  <div key={elementId} className="bg-background p-4 rounded border space-y-3">
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-2">
                                        <Badge variant="outline" className="text-xs">
                                          {getElementLabel(el.type)}
                                        </Badge>
                                        <span className="text-sm font-medium">
                                          {el.label || el.content?.substring(0, 30) || `Élément ${index + 1}`}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <Badge variant="secondary" className="text-xs">
                                          #{index + 1}
                                        </Badge>
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          className="h-7 w-7 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                                          onClick={() => {
                                            setExcludedElements(prev => new Set(Array.from(prev).concat(elementId)));
                                          }}
                                          data-testid={`acf-delete-${elementId}`}
                                        >
                                          <Minus className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    </div>
                                    
                                    <div className="grid grid-cols-3 gap-3">
                                      <div>
                                        <Label className="text-xs text-muted-foreground">Label ACF</Label>
                                        <Input
                                          placeholder="Label du champ"
                                          value={mapping.label || el.label || getElementLabel(el.type)}
                                          onChange={(e) => {
                                            setAcfMappings(prev => ({
                                              ...prev,
                                              [elementId]: { ...prev[elementId], label: e.target.value }
                                            }));
                                          }}
                                          className="mt-1 h-8 text-sm"
                                          data-testid={`acf-label-${elementId}`}
                                        />
                                      </div>
                                      <div>
                                        <Label className="text-xs text-muted-foreground">Nom (slug)</Label>
                                        <Input
                                          placeholder="nom_du_champ"
                                          value={mapping.name || slugify(el.label || getElementLabel(el.type))}
                                          onChange={(e) => {
                                            setAcfMappings(prev => ({
                                              ...prev,
                                              [elementId]: { ...prev[elementId], name: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') }
                                            }));
                                          }}
                                          className="mt-1 h-8 text-sm font-mono"
                                          data-testid={`acf-name-${elementId}`}
                                        />
                                      </div>
                                      <div>
                                        <Label className="text-xs text-muted-foreground">Type ACF</Label>
                                        <Select
                                          value={mapping.type || suggestedType}
                                          onValueChange={(value) => {
                                            setAcfMappings(prev => ({
                                              ...prev,
                                              [elementId]: { ...prev[elementId], type: value }
                                            }));
                                          }}
                                        >
                                          <SelectTrigger className="mt-1 h-8 text-sm" data-testid={`acf-type-${elementId}`}>
                                            <SelectValue />
                                          </SelectTrigger>
                                          <SelectContent>
                                            <SelectItem value="text">Text</SelectItem>
                                            <SelectItem value="textarea">Textarea</SelectItem>
                                            <SelectItem value="wysiwyg">WYSIWYG Editor</SelectItem>
                                            <SelectItem value="image">Image</SelectItem>
                                            <SelectItem value="url">URL</SelectItem>
                                            <SelectItem value="link">Link</SelectItem>
                                            <SelectItem value="oembed">oEmbed (Vidéo)</SelectItem>
                                            <SelectItem value="group">Group</SelectItem>
                                            <SelectItem value="repeater">Repeater</SelectItem>
                                            <SelectItem value="true_false">True/False</SelectItem>
                                            <SelectItem value="number">Number</SelectItem>
                                            <SelectItem value="email">Email</SelectItem>
                                          </SelectContent>
                                        </Select>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                            
                            <div className="flex items-center justify-between pt-4 border-t">
                              <p className="text-sm text-muted-foreground">
                                {getAcfExportElements().length} élément(s) à exporter
                                {excludedElements.size > 0 && (
                                  <span className="text-destructive ml-2">({excludedElements.size} exclu{excludedElements.size > 1 ? 's' : ''})</span>
                                )}
                              </p>
                              <Button
                                onClick={handleExportAcfJson}
                                className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white"
                                data-testid="button-export-acf-json"
                              >
                                <Download className="h-4 w-4 mr-2" />
                                Exporter JSON ACF
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Content Summary */}
            {contentDraft.title && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Résumé du Contenu Rédigé</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 text-sm">
                    <p><strong>Titre :</strong> {contentDraft.title}</p>
                    {contentDraft.metaTitle && <p><strong>Meta Title :</strong> {contentDraft.metaTitle}</p>}
                    {contentDraft.metaDescription && <p><strong>Meta Description :</strong> {contentDraft.metaDescription}</p>}
                    <p><strong>Contenu :</strong> {contentDraft.content.split(/\s+/).filter(w => w).length} mots</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Step 4: Révision */}
        {currentStep === 4 && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="h-5 w-5 text-blue-500" />
                  Révision du Document
                </CardTitle>
                <CardDescription>
                  Vérifiez et modifiez le contenu avant l'export PDF
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Recommandations générales */}
                <div className="space-y-3">
                  <Label className="text-base font-semibold">Recommandations générales</Label>
                  {revisionData.recommendations.map((rec, index) => (
                    <div key={index} className="flex items-start gap-2">
                      <span className="text-muted-foreground mt-2">•</span>
                      <Textarea
                        value={typeof rec === 'object' ? JSON.stringify(rec) : String(rec)}
                        onChange={(e) => {
                          const newRecs = [...revisionData.recommendations];
                          newRecs[index] = e.target.value;
                          setRevisionData(prev => ({ ...prev, recommendations: newRecs }));
                        }}
                        rows={2}
                        className="flex-1"
                        data-testid={`textarea-recommendation-${index}`}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const newRecs = revisionData.recommendations.filter((_, i) => i !== index);
                          setRevisionData(prev => ({ ...prev, recommendations: newRecs }));
                        }}
                        className="text-destructive"
                      >
                        ×
                      </Button>
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRevisionData(prev => ({ 
                      ...prev, 
                      recommendations: [...prev.recommendations, ""] 
                    }))}
                  >
                    <Plus className="h-4 w-4 mr-1" /> Ajouter
                  </Button>
                </div>

                {/* Structure de page suggérée */}
                <div className="space-y-3">
                  <Label className="text-base font-semibold">Structure de page suggérée</Label>
                  {revisionData.suggestedStructure.map((item, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <span className="text-muted-foreground">→</span>
                      <Input
                        value={typeof item === 'object' ? JSON.stringify(item) : String(item)}
                        onChange={(e) => {
                          const newItems = [...revisionData.suggestedStructure];
                          newItems[index] = e.target.value;
                          setRevisionData(prev => ({ ...prev, suggestedStructure: newItems }));
                        }}
                        className="flex-1"
                        data-testid={`input-structure-${index}`}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const newItems = revisionData.suggestedStructure.filter((_, i) => i !== index);
                          setRevisionData(prev => ({ ...prev, suggestedStructure: newItems }));
                        }}
                        className="text-destructive"
                      >
                        ×
                      </Button>
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRevisionData(prev => ({ 
                      ...prev, 
                      suggestedStructure: [...prev.suggestedStructure, ""] 
                    }))}
                  >
                    <Plus className="h-4 w-4 mr-1" /> Ajouter
                  </Button>
                </div>

                {/* Types de contenu recommandés */}
                <div className="space-y-3">
                  <Label className="text-base font-semibold">Types de contenu recommandés</Label>
                  {revisionData.suggestedContentTypes.map((item, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <Badge variant="secondary" className="shrink-0">{index + 1}</Badge>
                      <Input
                        value={typeof item === 'object' ? JSON.stringify(item) : String(item)}
                        onChange={(e) => {
                          const newItems = [...revisionData.suggestedContentTypes];
                          newItems[index] = e.target.value;
                          setRevisionData(prev => ({ ...prev, suggestedContentTypes: newItems }));
                        }}
                        className="flex-1"
                        data-testid={`input-content-type-${index}`}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const newItems = revisionData.suggestedContentTypes.filter((_, i) => i !== index);
                          setRevisionData(prev => ({ ...prev, suggestedContentTypes: newItems }));
                        }}
                        className="text-destructive"
                      >
                        ×
                      </Button>
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRevisionData(prev => ({ 
                      ...prev, 
                      suggestedContentTypes: [...prev.suggestedContentTypes, ""] 
                    }))}
                  >
                    <Plus className="h-4 w-4 mr-1" /> Ajouter
                  </Button>
                </div>

                {/* Points de différenciation */}
                <div className="space-y-3">
                  <Label className="text-base font-semibold">Points de différenciation</Label>
                  {revisionData.keyDifferentiators.map((item, index) => (
                    <div key={index} className="flex items-start gap-2">
                      <span className="text-yellow-500 mt-2">★</span>
                      <Textarea
                        value={typeof item === 'object' ? JSON.stringify(item) : String(item)}
                        onChange={(e) => {
                          const newItems = [...revisionData.keyDifferentiators];
                          newItems[index] = e.target.value;
                          setRevisionData(prev => ({ ...prev, keyDifferentiators: newItems }));
                        }}
                        rows={2}
                        className="flex-1"
                        data-testid={`textarea-differentiator-${index}`}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const newItems = revisionData.keyDifferentiators.filter((_, i) => i !== index);
                          setRevisionData(prev => ({ ...prev, keyDifferentiators: newItems }));
                        }}
                        className="text-destructive"
                      >
                        ×
                      </Button>
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRevisionData(prev => ({ 
                      ...prev, 
                      keyDifferentiators: [...prev.keyDifferentiators, ""] 
                    }))}
                  >
                    <Plus className="h-4 w-4 mr-1" /> Ajouter
                  </Button>
                </div>

                {/* Conseils SEO techniques */}
                <div className="space-y-3">
                  <Label className="text-base font-semibold">Conseils SEO techniques</Label>
                  {revisionData.seoTips.map((tip, index) => (
                    <div key={index} className="flex items-start gap-2">
                      <span className="text-green-500 mt-2">✓</span>
                      <Textarea
                        value={typeof tip === 'object' ? JSON.stringify(tip) : String(tip)}
                        onChange={(e) => {
                          const newTips = [...revisionData.seoTips];
                          newTips[index] = e.target.value;
                          setRevisionData(prev => ({ ...prev, seoTips: newTips }));
                        }}
                        rows={2}
                        className="flex-1"
                        data-testid={`textarea-seo-tip-${index}`}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const newTips = revisionData.seoTips.filter((_, i) => i !== index);
                          setRevisionData(prev => ({ ...prev, seoTips: newTips }));
                        }}
                        className="text-destructive"
                      >
                        ×
                      </Button>
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRevisionData(prev => ({ 
                      ...prev, 
                      seoTips: [...prev.seoTips, ""] 
                    }))}
                  >
                    <Plus className="h-4 w-4 mr-1" /> Ajouter
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Content Summary for Step 4 */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Contenu Rédactionnel
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Slug</Label>
                  <Input
                    value={contentDraft.title}
                    onChange={(e) => setContentDraft(prev => ({ ...prev, title: e.target.value }))}
                    data-testid="input-revision-title"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Meta Title</Label>
                  <Input
                    value={contentDraft.metaTitle}
                    onChange={(e) => setContentDraft(prev => ({ ...prev, metaTitle: e.target.value }))}
                    data-testid="input-revision-meta-title"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Meta Description</Label>
                  <Textarea
                    value={contentDraft.metaDescription}
                    onChange={(e) => setContentDraft(prev => ({ ...prev, metaDescription: e.target.value }))}
                    rows={2}
                    data-testid="input-revision-meta-description"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Contenu ({contentDraft.content.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(w => w).length} mots)</Label>
                  <RichTextEditor
                    value={contentDraft.content}
                    onChange={(html) => setContentDraft(prev => ({ ...prev, content: html }))}
                    placeholder="Contenu de la page..."
                  />
                </div>
              </CardContent>
            </Card>

            {/* Wireframe Preview for Step 4 */}
            {generatedWireframe && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Layout className="h-4 w-4" />
                    Wireframe
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <WireframePreview wireframe={generatedWireframe} previewRef={wireframePreviewRef} recurringElements={auditRecurringElements} />
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between pt-6 border-t">
        <Button
          variant="outline"
          onClick={handlePrevious}
          disabled={currentStep === 1}
          data-testid="button-previous"
        >
          <ChevronLeft className="h-4 w-4 mr-2" />
          Précédent
        </Button>

        <div className="flex items-center gap-2">
          {selectedAuditId && (
            <Button
              variant="secondary"
              onClick={handleSaveWorkflow}
              disabled={saveWorkflowMutation.isPending}
              data-testid="button-save-workflow"
            >
              {saveWorkflowMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Sauvegarder
              {workflowId && <Badge variant="outline" className="ml-2 text-xs">Étape {currentStep}</Badge>}
            </Button>
          )}
          {currentStep < 4 && (
            <Button
              onClick={handleNext}
              disabled={!canGoNext()}
              data-testid="button-next"
            >
              Suivant
              <ChevronRight className="h-4 w-4 ml-2" />
            </Button>
          )}
          {currentStep === 4 && (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  setShowAcfMapping(true);
                  setTimeout(() => {
                    acfMappingSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 100);
                }}
                data-testid="button-map-acf-bottom"
                className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white hover:from-purple-600 hover:to-indigo-700 border-0"
              >
                <Settings className="h-4 w-4 mr-2" />
                Mapper champs ACF
              </Button>
              <Button
                variant="outline"
                onClick={handleExportPdf}
                disabled={isExporting}
                data-testid="button-export-pdf"
                className="bg-gradient-to-r from-orange-500 to-red-500 text-white hover:from-orange-600 hover:to-red-600 border-0"
              >
                {isExporting ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Download className="h-4 w-4 mr-2" />
                )}
                Exporter en PDF
              </Button>
              <Dialog open={taskDialogOpen} onOpenChange={setTaskDialogOpen}>
                <DialogTrigger asChild>
                  <Button
                    data-testid="button-finish"
                    className="bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:from-green-600 hover:to-emerald-700"
                  >
                    <CheckSquare className="h-4 w-4 mr-2" />
                    Créer / Mettre à jour une Tâche
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg">
                  <DialogHeader>
                    <DialogTitle>Intégrer à une Tâche</DialogTitle>
                    <DialogDescription>
                      Créez une nouvelle tâche ou mettez à jour une tâche existante avec le PDF du workflow attaché automatiquement.
                    </DialogDescription>
                  </DialogHeader>
                  
                  <Tabs value={taskMode} onValueChange={(v) => setTaskMode(v as "create" | "update")} className="mt-4">
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="create" data-testid="tab-create-task">
                        <Plus className="h-4 w-4 mr-2" />
                        Créer une Tâche
                      </TabsTrigger>
                      <TabsTrigger value="update" data-testid="tab-update-task">
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Mettre à jour
                      </TabsTrigger>
                    </TabsList>
                    
                    <TabsContent value="create" className="space-y-4 mt-4">
                      <div className="space-y-2">
                        <Label>Projet *</Label>
                        <Select
                          value={selectedProjectForTask?.toString() || ""}
                          onValueChange={(v) => setSelectedProjectForTask(parseInt(v))}
                        >
                          <SelectTrigger data-testid="select-project-for-task">
                            <SelectValue placeholder="Sélectionner un projet" />
                          </SelectTrigger>
                          <SelectContent>
                            {projects?.map((project) => (
                              <SelectItem key={project.id} value={project.id.toString()}>
                                {project.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div className="space-y-2">
                        <Label>Tâche parente (optionnel)</Label>
                        <Select
                          value={selectedParentTask?.toString() || "none"}
                          onValueChange={(v) => setSelectedParentTask(v === "none" ? null : parseInt(v))}
                          disabled={!selectedProjectForTask || tasksLoading}
                        >
                          <SelectTrigger data-testid="select-parent-task">
                            <SelectValue placeholder={tasksLoading ? "Chargement..." : "Aucune (tâche principale)"} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Aucune (tâche principale)</SelectItem>
                            {parentTasksForProject.length === 0 && !tasksLoading && selectedProjectForTask ? (
                              <div className="px-2 py-1.5 text-xs text-muted-foreground italic">
                                Aucune tâche parente dans ce projet
                              </div>
                            ) : (
                              parentTasksForProject.map((task) => (
                                <SelectItem key={task.id} value={task.id.toString()}>
                                  {task.title}
                                </SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          Créer comme sous-tâche d'une tâche existante
                          {selectedProjectForTask && !tasksLoading && (
                            <span className="ml-1">({parentTasksForProject.length} disponible{parentTasksForProject.length !== 1 ? 's' : ''})</span>
                          )}
                        </p>
                      </div>
                      
                      <div className="space-y-2">
                        <Label>Titre de la tâche</Label>
                        <Input
                          value={taskTitle}
                          onChange={(e) => setTaskTitle(e.target.value)}
                          placeholder={`Contenu Page ${selectedAudit?.keyword || ""}`}
                          data-testid="input-task-title"
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <Label>Description</Label>
                        <Textarea
                          value={taskDescription}
                          onChange={(e) => setTaskDescription(e.target.value)}
                          placeholder="Description de la tâche..."
                          rows={3}
                          data-testid="input-task-description"
                        />
                      </div>
                    </TabsContent>
                    
                    <TabsContent value="update" className="space-y-4 mt-4">
                      <div className="space-y-2">
                        <Label>Filtrer par projet</Label>
                        <Select
                          value={selectedProjectForTask?.toString() || "all"}
                          onValueChange={(v) => setSelectedProjectForTask(v === "all" ? null : parseInt(v))}
                        >
                          <SelectTrigger data-testid="select-filter-project">
                            <SelectValue placeholder="Tous les projets" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">Tous les projets</SelectItem>
                            {projects?.map((project) => (
                              <SelectItem key={project.id} value={project.id.toString()}>
                                {project.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div className="space-y-2">
                        <Label>Tâche à mettre à jour *</Label>
                        <Select
                          value={selectedTaskForUpdate?.toString() || ""}
                          onValueChange={(v) => {
                            const task = projectTasks?.find((t: Task) => t.id === parseInt(v));
                            setSelectedTaskForUpdate(parseInt(v));
                            if (task) {
                              setTaskTitle(task.title);
                              setTaskDescription(task.description || "");
                            }
                          }}
                        >
                          <SelectTrigger data-testid="select-task-to-update">
                            <SelectValue placeholder="Sélectionner une tâche" />
                          </SelectTrigger>
                          <SelectContent>
                            {(projectTasks || []).map((task: Task) => (
                              <SelectItem key={task.id} value={task.id.toString()}>
                                {task.title}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      {selectedTaskForUpdate && (
                        <>
                          <div className="space-y-2">
                            <Label>Nouveau titre</Label>
                            <Input
                              value={taskTitle}
                              onChange={(e) => setTaskTitle(e.target.value)}
                              data-testid="input-update-task-title"
                            />
                          </div>
                          
                          <div className="space-y-2">
                            <Label>Nouvelle description</Label>
                            <Textarea
                              value={taskDescription}
                              onChange={(e) => setTaskDescription(e.target.value)}
                              rows={3}
                              data-testid="input-update-task-description"
                            />
                          </div>
                        </>
                      )}
                    </TabsContent>
                  </Tabs>
                  
                  <div className="bg-muted/50 p-3 rounded-lg mt-4">
                    <p className="text-sm text-muted-foreground flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      Le PDF du workflow sera automatiquement attaché à la tâche.
                    </p>
                  </div>
                  
                  <DialogFooter className="mt-4">
                    <Button variant="outline" onClick={() => setTaskDialogOpen(false)}>
                      Annuler
                    </Button>
                    <Button
                      onClick={handleCreateOrUpdateTask}
                      disabled={isCreatingTask}
                      data-testid="button-confirm-task"
                    >
                      {isCreatingTask ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : taskMode === "create" ? (
                        <Plus className="h-4 w-4 mr-2" />
                      ) : (
                        <RefreshCw className="h-4 w-4 mr-2" />
                      )}
                      {taskMode === "create" ? "Créer la Tâche" : "Mettre à jour"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
