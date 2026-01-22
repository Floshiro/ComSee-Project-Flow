import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute, useLocation } from "wouter";
import { queryClient, apiRequest } from "@/lib/queryClient";
import html2canvas from "html2canvas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import type { SeoAudit, Client } from "@shared/schema";
import {
  Plus, Save, Download, Undo, Redo, Trash2, Copy, 
  Move, Square, Type, Image, MousePointer, 
  LayoutGrid, Menu, List, CheckSquare, 
  Link2, Circle, Minus, ArrowLeft, FileText,
  Layers, Settings, ChevronLeft, ChevronRight,
  ToggleLeft, FormInput, Film, Loader2
} from "lucide-react";
import type { Wireframe, WireframeWithPages, WireframeElement, WireframePage } from "@shared/schema";

const ELEMENT_TYPES = {
  containers: [
    { type: "section", label: "Section", icon: Square, defaultWidth: 400, defaultHeight: 200 },
    { type: "header", label: "Header", icon: LayoutGrid, defaultWidth: 800, defaultHeight: 80 },
    { type: "footer", label: "Footer", icon: LayoutGrid, defaultWidth: 800, defaultHeight: 60 },
    { type: "sidebar", label: "Sidebar", icon: LayoutGrid, defaultWidth: 200, defaultHeight: 400 },
    { type: "card", label: "Carte", icon: Square, defaultWidth: 300, defaultHeight: 200 },
  ],
  text: [
    { type: "heading", label: "Titre", icon: Type, defaultWidth: 200, defaultHeight: 40 },
    { type: "paragraph", label: "Paragraphe", icon: FileText, defaultWidth: 300, defaultHeight: 80 },
    { type: "list", label: "Liste", icon: List, defaultWidth: 200, defaultHeight: 100 },
  ],
  interactive: [
    { type: "button", label: "Bouton", icon: Square, defaultWidth: 120, defaultHeight: 40 },
    { type: "link", label: "Lien", icon: Link2, defaultWidth: 100, defaultHeight: 24 },
    { type: "input", label: "Input", icon: FormInput, defaultWidth: 200, defaultHeight: 40 },
    { type: "select", label: "Select", icon: Menu, defaultWidth: 200, defaultHeight: 40 },
    { type: "checkbox", label: "Checkbox", icon: CheckSquare, defaultWidth: 24, defaultHeight: 24 },
    { type: "textarea", label: "Textarea", icon: Square, defaultWidth: 300, defaultHeight: 100 },
  ],
  media: [
    { type: "image", label: "Image", icon: Image, defaultWidth: 200, defaultHeight: 150 },
    { type: "icon", label: "Icône", icon: Circle, defaultWidth: 40, defaultHeight: 40 },
    { type: "video", label: "Vidéo", icon: Film, defaultWidth: 400, defaultHeight: 225 },
  ],
  navigation: [
    { type: "menu", label: "Menu", icon: Menu, defaultWidth: 600, defaultHeight: 50 },
    { type: "breadcrumb", label: "Breadcrumb", icon: ChevronRight, defaultWidth: 300, defaultHeight: 30 },
    { type: "tabs", label: "Tabs", icon: ToggleLeft, defaultWidth: 400, defaultHeight: 40 },
    { type: "pagination", label: "Pagination", icon: LayoutGrid, defaultWidth: 300, defaultHeight: 40 },
  ],
};

const ALL_ELEMENTS = Object.values(ELEMENT_TYPES).flat();

interface CanvasElement extends WireframeElement {
  isSelected?: boolean;
}

export default function WireframeBuilder() {
  const [, params] = useRoute("/wireframe/:id");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  
  const wireframeId = params?.id ? parseInt(params.id) : null;
  const canvasRef = useRef<HTMLDivElement>(null);
  
  const [elements, setElements] = useState<CanvasElement[]>([]);
  const [selectedElementId, setSelectedElementId] = useState<number | null>(null);
  const [currentPageId, setCurrentPageId] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isResizing, setIsResizing] = useState(false);
  const [resizeHandle, setResizeHandle] = useState<string | null>(null);
  const [tool, setTool] = useState<"select" | "pan">("select");
  const [zoom, setZoom] = useState(100);
  const [history, setHistory] = useState<CanvasElement[][]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [wireframeName, setWireframeName] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [filterClientId, setFilterClientId] = useState<number | null>(null);
  const [consolidatedData, setConsolidatedData] = useState<any>(null);
  const [isGeneratingFromConsolidated, setIsGeneratingFromConsolidated] = useState(false);

  const { data: wireframes } = useQuery<Wireframe[]>({
    queryKey: ["/api/wireframes"],
  });

  const filteredWireframes = filterClientId
    ? wireframes?.filter(wf => wf.clientId === filterClientId)
    : wireframes;

  const { data: wireframe, isLoading } = useQuery<WireframeWithPages>({
    queryKey: [`/api/wireframes/${wireframeId}`],
    enabled: !!wireframeId,
  });

  const { data: seoAudits } = useQuery<SeoAudit[]>({
    queryKey: ["/api/audit/list"],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const updateWireframeMutation = useMutation({
    mutationFn: async (data: Partial<Wireframe>) => {
      const res = await apiRequest("PATCH", `/api/wireframes/${wireframeId}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/wireframes/${wireframeId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/wireframes"] });
      toast({ title: "Wireframe sauvegardé" });
    },
    onError: (error: any) => {
      toast({ title: "Erreur", description: error.message || "Impossible de sauvegarder", variant: "destructive" });
    },
  });

  useEffect(() => {
    if (wireframe?.pages && wireframe.pages.length > 0) {
      const page = wireframe.pages[0];
      setCurrentPageId(page.id);
      setElements(page.elements || []);
    }
    if (wireframe?.name) {
      setWireframeName(wireframe.name);
    }
  }, [wireframe]);

  // Check for consolidated audit data on mount
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('from') === 'consolidated') {
      const storedData = localStorage.getItem('consolidatedWireframeData');
      if (storedData) {
        try {
          const parsed = JSON.parse(storedData);
          setConsolidatedData(parsed);
          localStorage.removeItem('consolidatedWireframeData');
        } catch (e) {
          console.error('Error parsing consolidated data:', e);
        }
      }
    }
  }, []);

  const generateFromConsolidatedMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/wireframes/generate-from-consolidated", data);
      return res.json();
    },
    onSuccess: (newWireframe: WireframeWithPages) => {
      queryClient.invalidateQueries({ queryKey: ["/api/wireframes"] });
      navigate(`/wireframe/${newWireframe.id}`);
      setConsolidatedData(null);
      toast({ title: "Wireframe généré avec succès", description: "Basé sur l'analyse consolidée de vos audits" });
    },
    onError: (error: any) => {
      toast({ title: "Erreur", description: error.message || "Impossible de générer le wireframe", variant: "destructive" });
    },
  });

  const createWireframeMutation = useMutation({
    mutationFn: async (data: { name: string }) => {
      const res = await apiRequest("POST", "/api/wireframes", data);
      return res.json();
    },
    onSuccess: (newWireframe: WireframeWithPages) => {
      queryClient.invalidateQueries({ queryKey: ["/api/wireframes"] });
      navigate(`/wireframe/${newWireframe.id}`);
      toast({ title: "Wireframe créé" });
    },
  });

  const updateElementMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<WireframeElement> & { id: number }) => {
      const res = await apiRequest("PATCH", `/api/wireframe-elements/${id}`, updates);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/wireframes/${wireframeId}`] });
    },
  });

  const createElementMutation = useMutation({
    mutationFn: async (data: Partial<WireframeElement>) => {
      console.log("Mutation: Creating element with pageId:", currentPageId, "data:", data);
      const res = await apiRequest("POST", `/api/wireframe-pages/${currentPageId}/elements`, data);
      return res.json();
    },
    onSuccess: (newElement: WireframeElement) => {
      console.log("Mutation: Element created successfully:", newElement);
      setElements(prev => [...prev, newElement]);
      setSelectedElementId(newElement.id);
      queryClient.invalidateQueries({ queryKey: [`/api/wireframes/${wireframeId}`] });
      toast({ title: "Élément ajouté" });
    },
    onError: (error: any) => {
      console.error("Mutation: Error creating element:", error);
      toast({ title: "Erreur", description: error.message || "Impossible de créer l'élément", variant: "destructive" });
    },
  });

  const deleteElementMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/wireframe-elements/${id}`);
      return res.json();
    },
    onSuccess: (_, id) => {
      setElements(prev => prev.filter(el => el.id !== id));
      setSelectedElementId(null);
      queryClient.invalidateQueries({ queryKey: [`/api/wireframes/${wireframeId}`] });
    },
  });

  const createPageMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await apiRequest("POST", `/api/wireframes/${wireframeId}/pages`, { name });
      return res.json();
    },
    onSuccess: (newPage) => {
      queryClient.invalidateQueries({ queryKey: [`/api/wireframes/${wireframeId}`] });
      setCurrentPageId(newPage.id);
      setElements([]);
      toast({ title: "Page créée" });
    },
  });

  const updatePageMutation = useMutation({
    mutationFn: async ({ id, name }: { id: number; name: string }) => {
      const res = await apiRequest("PATCH", `/api/wireframe-pages/${id}`, { name });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/wireframes/${wireframeId}`] });
    },
  });

  const deletePageMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/wireframe-pages/${id}`);
      return res.json();
    },
    onSuccess: (_, deletedPageId) => {
      queryClient.invalidateQueries({ queryKey: [`/api/wireframes/${wireframeId}`] });
      if (currentPageId === deletedPageId) {
        const remainingPages = wireframe?.pages?.filter(p => p.id !== deletedPageId) || [];
        if (remainingPages.length > 0) {
          setCurrentPageId(remainingPages[0].id);
          setElements(remainingPages[0].elements || []);
        }
      }
      toast({ title: "Page supprimée" });
    },
  });

  const deleteWireframeMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/wireframes/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wireframes"] });
      navigate("/wireframe");
      toast({ title: "Wireframe supprimé" });
    },
  });

  const [editingPageId, setEditingPageId] = useState<number | null>(null);
  const [editingPageName, setEditingPageName] = useState("");

  const selectedElement = useMemo(() => 
    elements.find(el => el.id === selectedElementId), 
    [elements, selectedElementId]
  );

  const saveToHistory = useCallback(() => {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push([...elements]);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }, [elements, history, historyIndex]);

  const undo = useCallback(() => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1);
      setElements(history[historyIndex - 1]);
    }
  }, [history, historyIndex]);

  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(historyIndex + 1);
      setElements(history[historyIndex + 1]);
    }
  }, [history, historyIndex]);

  const handleAddElement = (elementType: typeof ALL_ELEMENTS[number]) => {
    console.log("handleAddElement called:", { elementType, currentPageId, wireframeId });
    
    if (!currentPageId) {
      console.error("No currentPageId set - cannot add element");
      toast({ title: "Erreur", description: "Aucune page sélectionnée", variant: "destructive" });
      return;
    }
    
    const newElement = {
      type: elementType.type,
      label: elementType.label,
      x: Math.round(100 + Math.random() * 200),
      y: Math.round(100 + Math.random() * 200),
      width: elementType.defaultWidth,
      height: elementType.defaultHeight,
      backgroundColor: "#e5e7eb",
      borderColor: "#9ca3af",
      borderWidth: 1,
      borderRadius: 4,
      textColor: "#1f2937",
      fontSize: 14,
      fontWeight: "normal",
      zIndex: elements.length + 1,
    };

    console.log("Creating element:", newElement);
    createElementMutation.mutate(newElement);
    saveToHistory();
  };

  const handleMouseDown = (e: React.MouseEvent, elementId: number) => {
    if (tool !== "select") return;
    e.stopPropagation();
    
    const element = elements.find(el => el.id === elementId);
    if (!element) return;

    setSelectedElementId(elementId);
    setIsDragging(true);
    
    const rect = (e.target as HTMLElement).getBoundingClientRect();
    setDragOffset({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging || !selectedElementId || !canvasRef.current) return;

    const canvasRect = canvasRef.current.getBoundingClientRect();
    const newX = Math.max(0, e.clientX - canvasRect.left - dragOffset.x);
    const newY = Math.max(0, e.clientY - canvasRect.top - dragOffset.y);

    setElements(prev => prev.map(el => 
      el.id === selectedElementId ? { ...el, x: Math.round(newX), y: Math.round(newY) } : el
    ));
  }, [isDragging, selectedElementId, dragOffset]);

  const handleMouseUp = useCallback(() => {
    if (isDragging && selectedElementId) {
      const element = elements.find(el => el.id === selectedElementId);
      if (element) {
        updateElementMutation.mutate({ id: selectedElementId, x: element.x, y: element.y });
      }
      saveToHistory();
    }
    setIsDragging(false);
    setIsResizing(false);
    setResizeHandle(null);
  }, [isDragging, selectedElementId, elements, updateElementMutation, saveToHistory]);

  const handleCanvasClick = () => {
    setSelectedElementId(null);
  };

  const handleDeleteSelected = () => {
    if (selectedElementId) {
      deleteElementMutation.mutate(selectedElementId);
      saveToHistory();
    }
  };

  const handlePropertyChange = (property: string, value: any) => {
    if (!selectedElementId) return;
    
    setElements(prev => prev.map(el => 
      el.id === selectedElementId ? { ...el, [property]: value } : el
    ));
    
    updateElementMutation.mutate({ id: selectedElementId, [property]: value });
  };

  const handleExport = async () => {
    if (!canvasRef.current || !wireframeId) return;
    
    setIsExporting(true);
    toast({ title: "Export en cours...", description: "Capture du wireframe..." });
    
    try {
      // Deselect any element before capture
      setSelectedElementId(null);
      
      // Wait for render
      await new Promise(resolve => setTimeout(resolve, 200));
      
      // Temporarily remove truncate and overflow styles for better capture
      const elementsToFix = canvasRef.current.querySelectorAll('.truncate');
      elementsToFix.forEach(el => {
        (el as HTMLElement).style.overflow = 'visible';
        (el as HTMLElement).style.textOverflow = 'clip';
        (el as HTMLElement).style.whiteSpace = 'normal';
      });
      
      // Wait for style changes
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Capture canvas with html2canvas - higher quality settings
      const canvas = await html2canvas(canvasRef.current, {
        backgroundColor: '#ffffff',
        scale: 3,
        useCORS: true,
        logging: false,
        allowTaint: true,
        removeContainer: false,
      });
      
      // Restore truncate styles
      elementsToFix.forEach(el => {
        (el as HTMLElement).style.overflow = '';
        (el as HTMLElement).style.textOverflow = '';
        (el as HTMLElement).style.whiteSpace = '';
      });
      
      // Get dimensions
      const totalHeight = canvas.height;
      const totalWidth = canvas.width;
      const pageHeight = Math.floor(totalHeight / 3) || totalHeight;
      
      // Slice into pages
      const slices: string[] = [];
      const numSlices = Math.ceil(totalHeight / pageHeight);
      
      for (let i = 0; i < numSlices; i++) {
        const startY = i * pageHeight;
        const sliceHeight = Math.min(pageHeight, totalHeight - startY);
        
        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = totalWidth;
        sliceCanvas.height = sliceHeight;
        const ctx = sliceCanvas.getContext('2d');
        
        if (ctx) {
          ctx.drawImage(canvas, 0, startY, totalWidth, sliceHeight, 0, 0, totalWidth, sliceHeight);
          slices.push(sliceCanvas.toDataURL('image/png', 0.9));
        }
      }
      
      // Send to API for PDF generation
      const response = await apiRequest("POST", "/api/seo/export-wireframe-pdf", {
        wireframeId,
        wireframeName: wireframeName || wireframe?.name || "Wireframe",
        wireframeSlices: slices,
      });
      
      if (!response.ok) {
        throw new Error("Erreur lors de la génération du PDF");
      }
      
      // Get PDF blob and download
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wireframe-${wireframeName || 'export'}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      
      toast({ title: "Export réussi", description: "Le PDF a été téléchargé" });
    } catch (error: any) {
      console.error("Export error:", error);
      toast({ title: "Erreur", description: error.message || "Impossible d'exporter", variant: "destructive" });
    } finally {
      setIsExporting(false);
    }
  };

  const renderElement = (element: CanvasElement) => {
    const isSelected = element.id === selectedElementId;
    const elementConfig = ALL_ELEMENTS.find(e => e.type === element.type);
    const IconComponent = elementConfig?.icon || Square;

    return (
      <div
        key={element.id}
        className={`absolute cursor-move transition-shadow ${
          isSelected ? "ring-2 ring-blue-500 ring-offset-2" : ""
        }`}
        style={{
          left: element.x,
          top: element.y,
          width: element.width,
          height: element.height,
          backgroundColor: element.backgroundColor || "#e5e7eb",
          borderColor: element.borderColor || "#9ca3af",
          borderWidth: element.borderWidth || 1,
          borderStyle: "solid",
          borderRadius: element.borderRadius || 4,
          zIndex: element.zIndex || 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
          gap: 4,
        }}
        onMouseDown={(e) => handleMouseDown(e, element.id)}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedElementId(element.id);
        }}
        data-testid={`wireframe-element-${element.id}`}
      >
        <IconComponent 
          className="opacity-40" 
          style={{ 
            width: Math.min(24, element.width * 0.3), 
            height: Math.min(24, element.height * 0.3),
            color: element.textColor || "#1f2937"
          }} 
        />
        <span 
          className="truncate px-1"
          style={{ 
            color: element.textColor || "#1f2937",
            fontSize: element.fontSize || 14,
            fontWeight: element.fontWeight || "normal",
            maxWidth: element.width - 8
          }}
        >
          {element.label || element.type}
        </span>
        
        {isSelected && (
          <>
            <div className="absolute -top-1 -left-1 w-2 h-2 bg-blue-500 rounded-full cursor-nw-resize" />
            <div className="absolute -top-1 -right-1 w-2 h-2 bg-blue-500 rounded-full cursor-ne-resize" />
            <div className="absolute -bottom-1 -left-1 w-2 h-2 bg-blue-500 rounded-full cursor-sw-resize" />
            <div className="absolute -bottom-1 -right-1 w-2 h-2 bg-blue-500 rounded-full cursor-se-resize" />
          </>
        )}
      </div>
    );
  };

  if (!wireframeId) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-4xl mx-auto">
          {/* Consolidated Data Panel */}
          {consolidatedData && (
            <Card className="mb-6 border-2 border-purple-300 dark:border-purple-700 bg-gradient-to-br from-purple-50 to-blue-50 dark:from-purple-950/30 dark:to-blue-950/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-purple-800 dark:text-purple-300">
                  <LayoutGrid className="h-5 w-5" />
                  Génération depuis Audit Consolidé
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label className="text-sm font-semibold">Mots-clés analysés</Label>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {consolidatedData.keywords?.map((kw: string, i: number) => (
                      <Badge key={i} variant="secondary" className="bg-purple-100 dark:bg-purple-900/50">
                        {kw}
                      </Badge>
                    ))}
                  </div>
                </div>

                {consolidatedData.aiSummary?.structureSummary && (
                  <div>
                    <Label className="text-sm font-semibold">Structure recommandée</Label>
                    <p className="text-sm text-muted-foreground mt-1">
                      {consolidatedData.aiSummary.structureSummary}
                    </p>
                  </div>
                )}

                {consolidatedData.aiSummary?.prioritizedElements?.length > 0 && (
                  <div>
                    <Label className="text-sm font-semibold">Éléments prioritaires ({consolidatedData.aiSummary.prioritizedElements.length})</Label>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {consolidatedData.aiSummary.prioritizedElements.slice(0, 6).map((el: any, i: number) => (
                        <Badge 
                          key={i} 
                          variant={el.priority === "haute" ? "default" : "secondary"}
                          className={el.priority === "haute" ? "bg-red-500" : ""}
                        >
                          {el.element}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex gap-2 pt-2">
                  <Button
                    className="flex-1 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                    onClick={() => generateFromConsolidatedMutation.mutate(consolidatedData)}
                    disabled={generateFromConsolidatedMutation.isPending}
                  >
                    {generateFromConsolidatedMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Génération en cours...
                      </>
                    ) : (
                      <>
                        <LayoutGrid className="h-4 w-4 mr-2" />
                        Générer le Wireframe
                      </>
                    )}
                  </Button>
                  <Button variant="outline" onClick={() => setConsolidatedData(null)}>
                    Annuler
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold">Wireframe Builder</h1>
              <p className="text-muted-foreground">Créez des maquettes interactives</p>
            </div>
            <Button
              onClick={() => createWireframeMutation.mutate({ name: "Nouveau wireframe" })}
              disabled={createWireframeMutation.isPending}
              data-testid="button-create-wireframe"
            >
              <Plus className="h-4 w-4 mr-2" />
              Nouveau wireframe
            </Button>
          </div>

          <div className="mb-4">
            <Select
              value={filterClientId?.toString() || "all"}
              onValueChange={(value) => setFilterClientId(value === "all" ? null : parseInt(value))}
            >
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Filtrer par client" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les clients</SelectItem>
                {clients?.map((client) => (
                  <SelectItem key={client.id} value={client.id.toString()}>
                    {client.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredWireframes?.map((wf) => (
              <Card 
                key={wf.id} 
                className="cursor-pointer hover:border-primary transition-colors relative group"
                onClick={() => navigate(`/wireframe/${wf.id}`)}
                data-testid={`wireframe-card-${wf.id}`}
              >
                <Button
                  variant="destructive"
                  size="icon"
                  className="absolute top-2 right-2 h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity z-10"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm("Supprimer ce wireframe ?")) {
                      deleteWireframeMutation.mutate(wf.id);
                    }
                  }}
                  data-testid={`delete-wireframe-${wf.id}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                <CardHeader>
                  <CardTitle className="text-lg">{wf.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="aspect-video bg-muted rounded-md flex items-center justify-center">
                    <LayoutGrid className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">
                    {wf.width} x {wf.height}px
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      <div className="h-14 border-b flex items-center justify-between px-4 bg-card">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/wireframe")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Input
            value={wireframeName}
            onChange={(e) => setWireframeName(e.target.value)}
            className="w-48 h-8"
            placeholder="Nom du wireframe"
            data-testid="input-wireframe-name"
          />
        </div>
        
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={undo} disabled={historyIndex <= 0}>
            <Undo className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={redo} disabled={historyIndex >= history.length - 1}>
            <Redo className="h-4 w-4" />
          </Button>
          <Separator orientation="vertical" className="h-6" />
          <Button variant="outline" size="sm" onClick={handleExport} disabled={isExporting}>
            {isExporting ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Download className="h-4 w-4 mr-2" />
            )}
            {isExporting ? "Export..." : "Exporter PDF"}
          </Button>
          <Button 
            size="sm" 
            data-testid="button-save-wireframe"
            onClick={() => {
              if (wireframeId && wireframeName.trim()) {
                updateWireframeMutation.mutate({ name: wireframeName.trim() });
              }
            }}
            disabled={updateWireframeMutation.isPending || !wireframeName.trim()}
          >
            <Save className="h-4 w-4 mr-2" />
            {updateWireframeMutation.isPending ? "Sauvegarde..." : "Sauvegarder"}
          </Button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <div className="w-64 border-r bg-card overflow-y-auto">
          <div className="p-4">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <Layers className="h-4 w-4" />
              Éléments
            </h3>
            
            <Tabs defaultValue="containers" className="w-full">
              <TabsList className="grid w-full grid-cols-3 mb-4">
                <TabsTrigger value="containers" className="text-xs">Blocs</TabsTrigger>
                <TabsTrigger value="interactive" className="text-xs">Interactifs</TabsTrigger>
                <TabsTrigger value="media" className="text-xs">Médias</TabsTrigger>
              </TabsList>
              
              <TabsContent value="containers" className="space-y-2">
                {[...ELEMENT_TYPES.containers, ...ELEMENT_TYPES.text].map((el) => (
                  <Button
                    key={el.type}
                    variant="outline"
                    className="w-full justify-start h-10"
                    onClick={() => handleAddElement(el)}
                    data-testid={`add-element-${el.type}`}
                  >
                    <el.icon className="h-4 w-4 mr-2" />
                    {el.label}
                  </Button>
                ))}
              </TabsContent>
              
              <TabsContent value="interactive" className="space-y-2">
                {[...ELEMENT_TYPES.interactive, ...ELEMENT_TYPES.navigation].map((el) => (
                  <Button
                    key={el.type}
                    variant="outline"
                    className="w-full justify-start h-10"
                    onClick={() => handleAddElement(el)}
                    data-testid={`add-element-${el.type}`}
                  >
                    <el.icon className="h-4 w-4 mr-2" />
                    {el.label}
                  </Button>
                ))}
              </TabsContent>
              
              <TabsContent value="media" className="space-y-2">
                {ELEMENT_TYPES.media.map((el) => (
                  <Button
                    key={el.type}
                    variant="outline"
                    className="w-full justify-start h-10"
                    onClick={() => handleAddElement(el)}
                    data-testid={`add-element-${el.type}`}
                  >
                    <el.icon className="h-4 w-4 mr-2" />
                    {el.label}
                  </Button>
                ))}
              </TabsContent>
            </Tabs>
          </div>
          
          <Separator />

          <div className="p-4">
            <h3 className="font-semibold mb-3">Lien audit SEO</h3>
            <Select
              value={wireframe?.seoAuditId?.toString() || "none"}
              onValueChange={(value) => {
                if (!wireframeId) return;
                const auditId = value === "none" ? null : parseInt(value);
                updateWireframeMutation.mutate({ seoAuditId: auditId });
              }}
              disabled={!wireframeId}
            >
              <SelectTrigger className="w-full" data-testid="select-seo-audit">
                <SelectValue placeholder="Sélectionner un audit" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Aucun audit</SelectItem>
                {seoAudits?.map((audit) => {
                  const client = clients?.find(c => c.id === audit.clientId);
                  return (
                    <SelectItem key={audit.id} value={audit.id.toString()}>
                      {audit.keyword} {client ? `(${client.name})` : ""}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            {wireframe?.seoAuditId && (
              <div className="mt-2 text-xs text-muted-foreground">
                {(() => {
                  const audit = seoAudits?.find(a => a.id === wireframe.seoAuditId);
                  const client = clients?.find(c => c.id === audit?.clientId);
                  return audit ? (
                    <span>Client: {client?.name || "N/A"}</span>
                  ) : null;
                })()}
              </div>
            )}
          </div>
          
          <Separator />
          
          <div className="p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">Pages</h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => createPageMutation.mutate(`Page ${(wireframe?.pages?.length || 0) + 1}`)}
                disabled={createPageMutation.isPending}
                data-testid="button-add-page"
              >
                <Plus className="h-3 w-3" />
              </Button>
            </div>
            <ScrollArea className="h-40">
              {wireframe?.pages?.map((page) => (
                <div
                  key={page.id}
                  className={`group flex items-center justify-between p-2 rounded cursor-pointer mb-1 ${
                    currentPageId === page.id ? "bg-primary/10 text-primary" : "hover:bg-muted"
                  }`}
                  data-testid={`page-${page.id}`}
                >
                  {editingPageId === page.id ? (
                    <Input
                      value={editingPageName}
                      onChange={(e) => setEditingPageName(e.target.value)}
                      onBlur={() => {
                        if (editingPageName.trim()) {
                          updatePageMutation.mutate({ id: page.id, name: editingPageName });
                        }
                        setEditingPageId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          if (editingPageName.trim()) {
                            updatePageMutation.mutate({ id: page.id, name: editingPageName });
                          }
                          setEditingPageId(null);
                        }
                        if (e.key === "Escape") setEditingPageId(null);
                      }}
                      className="h-6 text-sm"
                      autoFocus
                    />
                  ) : (
                    <span
                      className="flex-1 truncate"
                      onClick={() => {
                        setCurrentPageId(page.id);
                        setElements(page.elements || []);
                        setSelectedElementId(null);
                      }}
                      onDoubleClick={() => {
                        setEditingPageId(page.id);
                        setEditingPageName(page.name);
                      }}
                    >
                      {page.name}
                    </span>
                  )}
                  {(wireframe?.pages?.length || 0) > 1 && !editingPageId && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="opacity-0 group-hover:opacity-100 h-6 w-6 p-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm("Supprimer cette page ?")) {
                          deletePageMutation.mutate(page.id);
                        }
                      }}
                      data-testid={`delete-page-${page.id}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}
            </ScrollArea>
          </div>
        </div>

        <div 
          className="flex-1 overflow-auto bg-muted/30 p-8"
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <div
            ref={canvasRef}
            className="relative bg-white shadow-lg mx-auto"
            style={{
              width: wireframe?.width || 1200,
              height: wireframe?.height || 800,
              transform: `scale(${zoom / 100})`,
              transformOrigin: "top left",
              backgroundImage: "radial-gradient(circle, #ddd 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
            onClick={handleCanvasClick}
            data-testid="wireframe-canvas"
          >
            {elements.map(renderElement)}
          </div>
        </div>

        <div className="w-72 border-l bg-card overflow-y-auto">
          <div className="p-4">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <Settings className="h-4 w-4" />
              Propriétés
            </h3>
            
            {selectedElement ? (
              <div className="space-y-4">
                <div>
                  <Label>Type</Label>
                  <Badge variant="outline" className="mt-1">
                    {selectedElement.type}
                  </Badge>
                </div>

                <div>
                  <Label htmlFor="element-label">Label</Label>
                  <Input
                    id="element-label"
                    value={selectedElement.label || ""}
                    onChange={(e) => handlePropertyChange("label", e.target.value)}
                    className="mt-1"
                    data-testid="input-element-label"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label>X</Label>
                    <Input
                      type="number"
                      value={selectedElement.x}
                      onChange={(e) => handlePropertyChange("x", parseInt(e.target.value))}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label>Y</Label>
                    <Input
                      type="number"
                      value={selectedElement.y}
                      onChange={(e) => handlePropertyChange("y", parseInt(e.target.value))}
                      className="mt-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label>Largeur</Label>
                    <Input
                      type="number"
                      value={selectedElement.width}
                      onChange={(e) => handlePropertyChange("width", parseInt(e.target.value))}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label>Hauteur</Label>
                    <Input
                      type="number"
                      value={selectedElement.height}
                      onChange={(e) => handlePropertyChange("height", parseInt(e.target.value))}
                      className="mt-1"
                    />
                  </div>
                </div>

                <Separator />

                <div>
                  <Label>Couleur de fond</Label>
                  <div className="flex gap-2 mt-1">
                    <Input
                      type="color"
                      value={selectedElement.backgroundColor || "#e5e7eb"}
                      onChange={(e) => handlePropertyChange("backgroundColor", e.target.value)}
                      className="w-12 h-8 p-1"
                    />
                    <Input
                      value={selectedElement.backgroundColor || "#e5e7eb"}
                      onChange={(e) => handlePropertyChange("backgroundColor", e.target.value)}
                      className="flex-1"
                    />
                  </div>
                </div>

                <div>
                  <Label>Couleur de bordure</Label>
                  <div className="flex gap-2 mt-1">
                    <Input
                      type="color"
                      value={selectedElement.borderColor || "#9ca3af"}
                      onChange={(e) => handlePropertyChange("borderColor", e.target.value)}
                      className="w-12 h-8 p-1"
                    />
                    <Input
                      value={selectedElement.borderColor || "#9ca3af"}
                      onChange={(e) => handlePropertyChange("borderColor", e.target.value)}
                      className="flex-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label>Bordure (px)</Label>
                    <Input
                      type="number"
                      value={selectedElement.borderWidth || 1}
                      onChange={(e) => handlePropertyChange("borderWidth", parseInt(e.target.value))}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label>Rayon (px)</Label>
                    <Input
                      type="number"
                      value={selectedElement.borderRadius || 4}
                      onChange={(e) => handlePropertyChange("borderRadius", parseInt(e.target.value))}
                      className="mt-1"
                    />
                  </div>
                </div>

                <Separator />

                <div>
                  <Label className="flex items-center gap-2">
                    <Layers className="h-4 w-4" />
                    Index Z (ordre d'empilement)
                  </Label>
                  <div className="flex gap-2 mt-2">
                    <Input
                      type="number"
                      value={selectedElement.zIndex || 1}
                      onChange={(e) => handlePropertyChange("zIndex", parseInt(e.target.value) || 1)}
                      className="w-20"
                      min={1}
                      max={999}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const maxZ = Math.max(...elements.map(el => el.zIndex || 1));
                        handlePropertyChange("zIndex", maxZ + 1);
                      }}
                      title="Mettre au premier plan"
                    >
                      ↑↑
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const currentZ = selectedElement.zIndex || 1;
                        handlePropertyChange("zIndex", Math.min(currentZ + 1, 999));
                      }}
                      title="Monter d'un niveau"
                    >
                      ↑
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const currentZ = selectedElement.zIndex || 1;
                        handlePropertyChange("zIndex", Math.max(currentZ - 1, 1));
                      }}
                      title="Descendre d'un niveau"
                    >
                      ↓
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePropertyChange("zIndex", 1)}
                      title="Mettre à l'arrière-plan"
                    >
                      ↓↓
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Plus le nombre est élevé, plus l'élément est au premier plan.
                  </p>
                </div>

                <Separator />

                <div>
                  <Label>Taille du texte (px)</Label>
                  <Input
                    type="number"
                    value={selectedElement.fontSize || 14}
                    onChange={(e) => handlePropertyChange("fontSize", parseInt(e.target.value))}
                    className="mt-1"
                    min={8}
                    max={72}
                  />
                </div>

                <div>
                  <Label>Couleur du texte</Label>
                  <div className="flex gap-2 mt-1">
                    <Input
                      type="color"
                      value={selectedElement.textColor || "#1f2937"}
                      onChange={(e) => handlePropertyChange("textColor", e.target.value)}
                      className="w-12 h-8 p-1"
                    />
                    <Input
                      value={selectedElement.textColor || "#1f2937"}
                      onChange={(e) => handlePropertyChange("textColor", e.target.value)}
                      className="flex-1"
                    />
                  </div>
                </div>

                <Separator />

                <Button
                  variant="destructive"
                  className="w-full"
                  onClick={handleDeleteSelected}
                  data-testid="button-delete-element"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Supprimer
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Sélectionnez un élément pour voir ses propriétés
              </p>
            )}
          </div>

          <Separator />

          <div className="p-4">
            <Label>Zoom</Label>
            <div className="flex items-center gap-2 mt-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setZoom(Math.max(25, zoom - 25))}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="flex-1 text-center text-sm">{zoom}%</span>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setZoom(Math.min(200, zoom + 25))}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
