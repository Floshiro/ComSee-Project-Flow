import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { 
  Palette, Layers, LayoutGrid, FileImage, FileText, Wand2,
  Plus, Trash2, Edit2, Check, X, Download, Copy, Eye,
  Camera, Brush, Box, Ban, Tag, ChevronRight, Settings
} from "lucide-react";

type ImageBrandKit = {
  id: number;
  name: string;
  palette: string[];
  ambiance: string | null;
  materials: string[];
  realismLevel: string;
  forbidden: string[];
  forbiddenCustom: string | null;
  brandTone: string[];
  isDefault: boolean;
};

type ImageStyle = {
  id: number;
  brandKitId: number | null;
  name: string;
  description: string | null;
  vocabularyBlock: string;
  rules: string[];
  negatives: string | null;
  color: string;
  order: number;
};

type ImageFormat = {
  id: number;
  brandKitId: number | null;
  name: string;
  ratio: string;
  width: number;
  height: number;
  subjectPlacement: string;
  safeAreaTop: number;
  safeAreaRight: number;
  safeAreaBottom: number;
  safeAreaLeft: number;
  depthOfField: string | null;
  additionalRules: string | null;
  order: number;
};

type ImageTemplate = {
  id: number;
  brandKitId: number | null;
  name: string;
  type: string;
  promptStructure: string;
  compositionRules: Record<string, any>;
  negatives: string | null;
  variables: string[];
  variants: string[];
  description: string | null;
  order: number;
};

type ImagePage = {
  id: number;
  brandKitId: number | null;
  slug: string;
  name: string;
  theme: string | null;
  promise: string | null;
  cta: string | null;
  persona: string | null;
  metadata: Record<string, any>;
};

type ImageSlot = {
  id: number;
  pageId: number | null;
  name: string;
  role: string;
  formatId: number | null;
  allowedStyleIds: number[];
  allowedTemplateIds: number[];
  constraints: Record<string, any>;
  order: number;
};

const FORBIDDEN_OPTIONS = [
  "Texte visible",
  "Visages humains",
  "Logos",
  "Produits concurrents",
  "Couleurs vives",
  "Éléments abstraits",
  "Animaux",
  "Enfants"
];

const TEMPLATE_TYPES = [
  { value: "hero", label: "Hero", icon: FileImage },
  { value: "bandeau", label: "Bandeau", icon: LayoutGrid },
  { value: "card", label: "Card", icon: Layers },
  { value: "icon", label: "Icon", icon: Box },
  { value: "packshot", label: "Packshot", icon: Camera },
  { value: "background", label: "Background", icon: Brush }
];

const SLOT_ROLES = [
  "hero", "illustration", "icon", "background", "thumbnail", "banner", "avatar"
];

export default function ImageStudio() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("brand-kit");
  const [selectedBrandKit, setSelectedBrandKit] = useState<number | null>(null);
  const [selectedPage, setSelectedPage] = useState<number | null>(null);

  // Queries
  const { data: brandKits = [], isLoading: loadingBrandKits } = useQuery<ImageBrandKit[]>({
    queryKey: ['/api/image-system/brand-kits']
  });

  const { data: styles = [] } = useQuery<ImageStyle[]>({
    queryKey: ['/api/image-system/styles', selectedBrandKit],
    queryFn: async () => {
      const res = await fetch(`/api/image-system/styles?brandKitId=${selectedBrandKit}`);
      return res.json();
    },
    enabled: !!selectedBrandKit
  });

  const { data: formats = [] } = useQuery<ImageFormat[]>({
    queryKey: ['/api/image-system/formats', selectedBrandKit],
    queryFn: async () => {
      const res = await fetch(`/api/image-system/formats?brandKitId=${selectedBrandKit}`);
      return res.json();
    },
    enabled: !!selectedBrandKit
  });

  const { data: templates = [] } = useQuery<ImageTemplate[]>({
    queryKey: ['/api/image-system/templates', selectedBrandKit],
    queryFn: async () => {
      const res = await fetch(`/api/image-system/templates?brandKitId=${selectedBrandKit}`);
      return res.json();
    },
    enabled: !!selectedBrandKit
  });

  const { data: pages = [] } = useQuery<ImagePage[]>({
    queryKey: ['/api/image-system/pages', selectedBrandKit],
    queryFn: async () => {
      const res = await fetch(`/api/image-system/pages?brandKitId=${selectedBrandKit}`);
      return res.json();
    },
    enabled: !!selectedBrandKit
  });

  const { data: slots = [] } = useQuery<ImageSlot[]>({
    queryKey: ['/api/image-system/slots', selectedPage],
    queryFn: async () => {
      const res = await fetch(`/api/image-system/slots?pageId=${selectedPage}`);
      return res.json();
    },
    enabled: !!selectedPage
  });

  // Set default brand kit on load
  useEffect(() => {
    if (brandKits.length > 0 && !selectedBrandKit) {
      const defaultKit = brandKits.find(k => k.isDefault) || brandKits[0];
      setSelectedBrandKit(defaultKit.id);
    }
  }, [brandKits, selectedBrandKit]);

  if (loadingBrandKits) {
    return (
      <div className="container mx-auto p-6 flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Studio Image</h1>
          <p className="text-muted-foreground">Système de génération d'images en lot</p>
        </div>
        {brandKits.length > 0 && (
          <Select value={selectedBrandKit?.toString()} onValueChange={(v) => setSelectedBrandKit(parseInt(v))}>
            <SelectTrigger className="w-[250px]">
              <SelectValue placeholder="Sélectionner un Brand Kit" />
            </SelectTrigger>
            <SelectContent>
              {brandKits.map(kit => (
                <SelectItem key={kit.id} value={kit.id.toString()}>
                  {kit.name} {kit.isDefault && <Badge variant="outline" className="ml-2">Défaut</Badge>}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="brand-kit" className="flex items-center gap-2">
            <Palette className="h-4 w-4" />
            Brand Kit
          </TabsTrigger>
          <TabsTrigger value="styles" className="flex items-center gap-2">
            <Brush className="h-4 w-4" />
            Styles
          </TabsTrigger>
          <TabsTrigger value="formats" className="flex items-center gap-2">
            <LayoutGrid className="h-4 w-4" />
            Formats
          </TabsTrigger>
          <TabsTrigger value="templates" className="flex items-center gap-2">
            <FileImage className="h-4 w-4" />
            Templates
          </TabsTrigger>
          <TabsTrigger value="pages" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Pages & Slots
          </TabsTrigger>
          <TabsTrigger value="generate" className="flex items-center gap-2">
            <Wand2 className="h-4 w-4" />
            Générer
          </TabsTrigger>
        </TabsList>

        {/* ÉCRAN 1: Brand Kit */}
        <TabsContent value="brand-kit">
          <BrandKitScreen 
            brandKits={brandKits} 
            selectedBrandKit={selectedBrandKit}
            onSelectBrandKit={setSelectedBrandKit}
          />
        </TabsContent>

        {/* ÉCRAN 2: Styles */}
        <TabsContent value="styles">
          <StylesScreen 
            styles={styles} 
            brandKitId={selectedBrandKit}
          />
        </TabsContent>

        {/* ÉCRAN 3: Formats */}
        <TabsContent value="formats">
          <FormatsScreen 
            formats={formats} 
            brandKitId={selectedBrandKit}
          />
        </TabsContent>

        {/* ÉCRAN 4: Templates */}
        <TabsContent value="templates">
          <TemplatesScreen 
            templates={templates} 
            brandKitId={selectedBrandKit}
          />
        </TabsContent>

        {/* ÉCRAN 5: Pages & Slots */}
        <TabsContent value="pages">
          <PagesScreen 
            pages={pages}
            slots={slots}
            formats={formats}
            styles={styles}
            templates={templates}
            brandKitId={selectedBrandKit}
            selectedPage={selectedPage}
            onSelectPage={setSelectedPage}
          />
        </TabsContent>

        {/* ÉCRAN 6: Génération */}
        <TabsContent value="generate">
          <GenerateScreen 
            pages={pages}
            slots={slots}
            styles={styles}
            templates={templates}
            formats={formats}
            brandKitId={selectedBrandKit}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ============================================
// ÉCRAN 1: BRAND KIT
// ============================================
function BrandKitScreen({ 
  brandKits, 
  selectedBrandKit,
  onSelectBrandKit 
}: { 
  brandKits: ImageBrandKit[];
  selectedBrandKit: number | null;
  onSelectBrandKit: (id: number) => void;
}) {
  const { toast } = useToast();
  const [isCreating, setIsCreating] = useState(false);
  const [editingKit, setEditingKit] = useState<ImageBrandKit | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    palette: ["#6366F1", "#8B5CF6", "#EC4899"],
    ambiance: "",
    materials: [] as string[],
    realismLevel: "photo",
    forbidden: [] as string[],
    forbiddenCustom: "",
    brandTone: [] as string[],
    isDefault: false
  });
  const [newMaterial, setNewMaterial] = useState("");
  const [newTone, setNewTone] = useState("");

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const res = await apiRequest('POST', '/api/image-system/brand-kits', data);
      return res.json();
    },
    onSuccess: (kit) => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/brand-kits'] });
      toast({ title: "Brand Kit créé" });
      setIsCreating(false);
      onSelectBrandKit(kit.id);
      resetForm();
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: typeof formData }) => {
      const res = await apiRequest('PUT', `/api/image-system/brand-kits/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/brand-kits'] });
      toast({ title: "Brand Kit mis à jour" });
      setEditingKit(null);
      resetForm();
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/image-system/brand-kits/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/brand-kits'] });
      toast({ title: "Brand Kit supprimé" });
    }
  });

  const resetForm = () => {
    setFormData({
      name: "",
      palette: ["#6366F1", "#8B5CF6", "#EC4899"],
      ambiance: "",
      materials: [],
      realismLevel: "photo",
      forbidden: [],
      forbiddenCustom: "",
      brandTone: [],
      isDefault: false
    });
  };

  const startEdit = (kit: ImageBrandKit) => {
    setEditingKit(kit);
    setFormData({
      name: kit.name,
      palette: kit.palette || ["#6366F1"],
      ambiance: kit.ambiance || "",
      materials: kit.materials || [],
      realismLevel: kit.realismLevel || "photo",
      forbidden: kit.forbidden || [],
      forbiddenCustom: kit.forbiddenCustom || "",
      brandTone: kit.brandTone || [],
      isDefault: kit.isDefault
    });
  };

  const addColor = () => {
    setFormData(prev => ({ ...prev, palette: [...prev.palette, "#000000"] }));
  };

  const updateColor = (index: number, color: string) => {
    setFormData(prev => ({
      ...prev,
      palette: prev.palette.map((c, i) => i === index ? color : c)
    }));
  };

  const removeColor = (index: number) => {
    setFormData(prev => ({
      ...prev,
      palette: prev.palette.filter((_, i) => i !== index)
    }));
  };

  const addMaterial = () => {
    if (newMaterial.trim()) {
      setFormData(prev => ({ ...prev, materials: [...prev.materials, newMaterial.trim()] }));
      setNewMaterial("");
    }
  };

  const addTone = () => {
    if (newTone.trim() && formData.brandTone.length < 5) {
      setFormData(prev => ({ ...prev, brandTone: [...prev.brandTone, newTone.trim()] }));
      setNewTone("");
    }
  };

  const toggleForbidden = (item: string) => {
    setFormData(prev => ({
      ...prev,
      forbidden: prev.forbidden.includes(item) 
        ? prev.forbidden.filter(f => f !== item)
        : [...prev.forbidden, item]
    }));
  };

  const handleSubmit = () => {
    if (!formData.name) {
      toast({ title: "Nom requis", variant: "destructive" });
      return;
    }
    if (editingKit) {
      updateMutation.mutate({ id: editingKit.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const currentKit = brandKits.find(k => k.id === selectedBrandKit);

  return (
    <div className="grid grid-cols-3 gap-6">
      {/* Liste des Brand Kits */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Brand Kits</CardTitle>
            <Button size="sm" onClick={() => { setIsCreating(true); resetForm(); }}>
              <Plus className="h-4 w-4 mr-1" /> Nouveau
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {brandKits.map(kit => (
              <div 
                key={kit.id}
                className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                  kit.id === selectedBrandKit ? 'border-primary bg-primary/5' : 'hover:bg-muted'
                }`}
                onClick={() => onSelectBrandKit(kit.id)}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">{kit.name}</div>
                    <div className="flex gap-1 mt-1">
                      {(kit.palette || []).slice(0, 4).map((color, i) => (
                        <div 
                          key={i} 
                          className="w-4 h-4 rounded-full border"
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {kit.isDefault && <Badge variant="outline">Défaut</Badge>}
                    <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); startEdit(kit); }}>
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(kit.id); }}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
            {brandKits.length === 0 && (
              <p className="text-center text-muted-foreground py-8">Aucun Brand Kit</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Formulaire / Détails */}
      <Card className="col-span-2">
        <CardHeader>
          <CardTitle>
            {isCreating ? "Nouveau Brand Kit" : editingKit ? `Modifier: ${editingKit.name}` : currentKit ? currentKit.name : "Détails"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {(isCreating || editingKit) ? (
            <div className="space-y-6">
              {/* Nom */}
              <div>
                <Label>Nom du Brand Kit</Label>
                <Input 
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Ex: Clinique Esthétique"
                />
              </div>

              {/* Palette */}
              <div>
                <Label>Palette de couleurs (hex)</Label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {formData.palette.map((color, index) => (
                    <div key={index} className="flex items-center gap-1">
                      <input 
                        type="color" 
                        value={color}
                        onChange={(e) => updateColor(index, e.target.value)}
                        className="w-10 h-10 rounded cursor-pointer"
                      />
                      <Input 
                        value={color}
                        onChange={(e) => updateColor(index, e.target.value)}
                        className="w-24"
                      />
                      <Button variant="ghost" size="icon" onClick={() => removeColor(index)}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  <Button variant="outline" onClick={addColor}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Ambiance */}
              <div>
                <Label>Ambiance</Label>
                <Textarea 
                  value={formData.ambiance}
                  onChange={(e) => setFormData(prev => ({ ...prev, ambiance: e.target.value }))}
                  placeholder="Décrivez l'ambiance générale..."
                />
              </div>

              {/* Matériaux */}
              <div>
                <Label>Matériaux récurrents</Label>
                <div className="flex gap-2 mt-2">
                  <Input 
                    value={newMaterial}
                    onChange={(e) => setNewMaterial(e.target.value)}
                    placeholder="Ex: marbre, verre, bois"
                    onKeyDown={(e) => e.key === 'Enter' && addMaterial()}
                  />
                  <Button onClick={addMaterial}>Ajouter</Button>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {formData.materials.map((mat, i) => (
                    <Badge key={i} variant="secondary" className="gap-1">
                      {mat}
                      <X className="h-3 w-3 cursor-pointer" onClick={() => setFormData(prev => ({
                        ...prev, materials: prev.materials.filter((_, idx) => idx !== i)
                      }))} />
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Niveau de réalisme */}
              <div>
                <Label>Niveau de réalisme</Label>
                <Select value={formData.realismLevel} onValueChange={(v) => setFormData(prev => ({ ...prev, realismLevel: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="photo">Photo réaliste</SelectItem>
                    <SelectItem value="3d">Rendu 3D</SelectItem>
                    <SelectItem value="illustration">Illustration</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Interdits */}
              <div>
                <Label>Éléments interdits</Label>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {FORBIDDEN_OPTIONS.map(item => (
                    <div key={item} className="flex items-center gap-2">
                      <Checkbox 
                        checked={formData.forbidden.includes(item)}
                        onCheckedChange={() => toggleForbidden(item)}
                      />
                      <span className="text-sm">{item}</span>
                    </div>
                  ))}
                </div>
                <Textarea 
                  className="mt-2"
                  value={formData.forbiddenCustom}
                  onChange={(e) => setFormData(prev => ({ ...prev, forbiddenCustom: e.target.value }))}
                  placeholder="Autres éléments interdits..."
                />
              </div>

              {/* Ton de marque */}
              <div>
                <Label>Ton de marque (3-5 adjectifs)</Label>
                <div className="flex gap-2 mt-2">
                  <Input 
                    value={newTone}
                    onChange={(e) => setNewTone(e.target.value)}
                    placeholder="Ex: luxueux, moderne"
                    onKeyDown={(e) => e.key === 'Enter' && addTone()}
                  />
                  <Button onClick={addTone} disabled={formData.brandTone.length >= 5}>Ajouter</Button>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {formData.brandTone.map((tone, i) => (
                    <Badge key={i} variant="default" className="gap-1">
                      {tone}
                      <X className="h-3 w-3 cursor-pointer" onClick={() => setFormData(prev => ({
                        ...prev, brandTone: prev.brandTone.filter((_, idx) => idx !== i)
                      }))} />
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Par défaut */}
              <div className="flex items-center gap-2">
                <Checkbox 
                  checked={formData.isDefault}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, isDefault: !!checked }))}
                />
                <Label>Définir comme Brand Kit par défaut</Label>
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <Button onClick={handleSubmit} disabled={createMutation.isPending || updateMutation.isPending}>
                  <Check className="h-4 w-4 mr-1" /> {editingKit ? "Mettre à jour" : "Créer"}
                </Button>
                <Button variant="outline" onClick={() => { setIsCreating(false); setEditingKit(null); resetForm(); }}>
                  Annuler
                </Button>
              </div>
            </div>
          ) : currentKit ? (
            <div className="space-y-4">
              <div className="flex gap-2">
                {(currentKit.palette || []).map((color, i) => (
                  <div key={i} className="flex flex-col items-center">
                    <div className="w-12 h-12 rounded-lg border" style={{ backgroundColor: color }} />
                    <span className="text-xs mt-1">{color}</span>
                  </div>
                ))}
              </div>
              {currentKit.ambiance && <p><strong>Ambiance:</strong> {currentKit.ambiance}</p>}
              {currentKit.materials?.length > 0 && (
                <div><strong>Matériaux:</strong> {currentKit.materials.join(", ")}</div>
              )}
              <div><strong>Réalisme:</strong> {currentKit.realismLevel}</div>
              {currentKit.brandTone?.length > 0 && (
                <div className="flex gap-2">
                  <strong>Ton:</strong>
                  {currentKit.brandTone.map((t, i) => <Badge key={i}>{t}</Badge>)}
                </div>
              )}
              <Button onClick={() => startEdit(currentKit)}>
                <Edit2 className="h-4 w-4 mr-1" /> Modifier
              </Button>
            </div>
          ) : (
            <p className="text-muted-foreground">Sélectionnez ou créez un Brand Kit</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================
// ÉCRAN 2: STYLES
// ============================================
function StylesScreen({ styles, brandKitId }: { styles: ImageStyle[]; brandKitId: number | null }) {
  const { toast } = useToast();
  const [isCreating, setIsCreating] = useState(false);
  const [editingStyle, setEditingStyle] = useState<ImageStyle | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    vocabularyBlock: "",
    rules: [] as string[],
    negatives: "",
    color: "#6366F1"
  });
  const [newRule, setNewRule] = useState("");

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest('POST', '/api/image-system/styles', { ...data, brandKitId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/styles', brandKitId] });
      toast({ title: "Style créé" });
      setIsCreating(false);
      resetForm();
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest('PUT', `/api/image-system/styles/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/styles', brandKitId] });
      toast({ title: "Style mis à jour" });
      setEditingStyle(null);
      resetForm();
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/image-system/styles/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/styles', brandKitId] });
      toast({ title: "Style supprimé" });
    }
  });

  const resetForm = () => {
    setFormData({ name: "", description: "", vocabularyBlock: "", rules: [], negatives: "", color: "#6366F1" });
  };

  const startEdit = (style: ImageStyle) => {
    setEditingStyle(style);
    setFormData({
      name: style.name,
      description: style.description || "",
      vocabularyBlock: style.vocabularyBlock,
      rules: style.rules || [],
      negatives: style.negatives || "",
      color: style.color || "#6366F1"
    });
  };

  const addRule = () => {
    if (newRule.trim()) {
      setFormData(prev => ({ ...prev, rules: [...prev.rules, newRule.trim()] }));
      setNewRule("");
    }
  };

  const handleSubmit = () => {
    if (!formData.name || !formData.vocabularyBlock) {
      toast({ title: "Nom et vocabulaire requis", variant: "destructive" });
      return;
    }
    if (editingStyle) {
      updateMutation.mutate({ id: editingStyle.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  if (!brandKitId) {
    return <Card><CardContent className="py-12 text-center text-muted-foreground">Sélectionnez d'abord un Brand Kit</CardContent></Card>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-semibold">Catalogue de Styles</h2>
          <p className="text-muted-foreground">Créez 3-8 styles visuels avec leurs blocs de vocabulaire</p>
        </div>
        <Button onClick={() => { setIsCreating(true); resetForm(); }}>
          <Plus className="h-4 w-4 mr-1" /> Nouveau Style
        </Button>
      </div>

      {(isCreating || editingStyle) && (
        <Card>
          <CardHeader>
            <CardTitle>{editingStyle ? `Modifier: ${editingStyle.name}` : "Nouveau Style"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Nom du style</Label>
                <Input 
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Ex: Photo Premium"
                />
              </div>
              <div>
                <Label>Couleur de la carte</Label>
                <div className="flex gap-2">
                  <input 
                    type="color" 
                    value={formData.color}
                    onChange={(e) => setFormData(prev => ({ ...prev, color: e.target.value }))}
                    className="w-10 h-10 rounded cursor-pointer"
                  />
                  <Input 
                    value={formData.color}
                    onChange={(e) => setFormData(prev => ({ ...prev, color: e.target.value }))}
                  />
                </div>
              </div>
            </div>

            <div>
              <Label>Description</Label>
              <Input 
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Description courte du style"
              />
            </div>

            <div>
              <Label>Bloc de vocabulaire</Label>
              <Textarea 
                value={formData.vocabularyBlock}
                onChange={(e) => setFormData(prev => ({ ...prev, vocabularyBlock: e.target.value }))}
                placeholder="editorial, soft studio light, controlled reflections, premium quality..."
                rows={3}
              />
            </div>

            <div>
              <Label>Règles spécifiques</Label>
              <div className="flex gap-2">
                <Input 
                  value={newRule}
                  onChange={(e) => setNewRule(e.target.value)}
                  placeholder="Ajouter une règle..."
                  onKeyDown={(e) => e.key === 'Enter' && addRule()}
                />
                <Button onClick={addRule}>Ajouter</Button>
              </div>
              <div className="flex flex-wrap gap-2 mt-2">
                {formData.rules.map((rule, i) => (
                  <Badge key={i} variant="outline" className="gap-1">
                    {rule}
                    <X className="h-3 w-3 cursor-pointer" onClick={() => setFormData(prev => ({
                      ...prev, rules: prev.rules.filter((_, idx) => idx !== i)
                    }))} />
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <Label>Prompt négatif</Label>
              <Textarea 
                value={formData.negatives}
                onChange={(e) => setFormData(prev => ({ ...prev, negatives: e.target.value }))}
                placeholder="ugly, blurry, low quality, text, watermark..."
                rows={2}
              />
            </div>

            <div className="flex gap-2">
              <Button onClick={handleSubmit} disabled={createMutation.isPending || updateMutation.isPending}>
                <Check className="h-4 w-4 mr-1" /> {editingStyle ? "Mettre à jour" : "Créer"}
              </Button>
              <Button variant="outline" onClick={() => { setIsCreating(false); setEditingStyle(null); resetForm(); }}>
                Annuler
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-4 gap-4">
        {styles.map(style => (
          <Card key={style.id} className="relative overflow-hidden">
            <div className="h-2" style={{ backgroundColor: style.color }} />
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">{style.name}</CardTitle>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => startEdit(style)}>
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(style.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
              {style.description && <CardDescription>{style.description}</CardDescription>}
            </CardHeader>
            <CardContent>
              <div className="text-sm font-mono bg-muted p-2 rounded max-h-20 overflow-auto">
                {style.vocabularyBlock}
              </div>
              {style.rules && (style.rules as string[]).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {(style.rules as string[]).map((rule, i) => (
                    <Badge key={i} variant="outline" className="text-xs">{rule}</Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {styles.length === 0 && !isCreating && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Aucun style. Créez votre premier style pour commencer.
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ============================================
// ÉCRAN 3: FORMATS (Placeholder - À compléter)
// ============================================
function FormatsScreen({ formats, brandKitId }: { formats: ImageFormat[]; brandKitId: number | null }) {
  const { toast } = useToast();
  const [isCreating, setIsCreating] = useState(false);

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest('POST', '/api/image-system/formats', { ...data, brandKitId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/formats', brandKitId] });
      toast({ title: "Format créé" });
      setIsCreating(false);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/image-system/formats/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/formats', brandKitId] });
    }
  });

  if (!brandKitId) {
    return <Card><CardContent className="py-12 text-center text-muted-foreground">Sélectionnez d'abord un Brand Kit</CardContent></Card>;
  }

  const presetFormats = [
    { name: "Hero Desktop", ratio: "16:9", width: 1920, height: 1080 },
    { name: "Hero Mobile", ratio: "9:16", width: 1080, height: 1920 },
    { name: "Card Square", ratio: "1:1", width: 1024, height: 1024 },
    { name: "Banner Wide", ratio: "21:9", width: 2560, height: 1080 },
    { name: "Thumbnail", ratio: "4:3", width: 800, height: 600 }
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-semibold">Matrice des Formats</h2>
          <p className="text-muted-foreground">Définissez les ratios, résolutions et règles de composition</p>
        </div>
        <div className="flex gap-2">
          {presetFormats.map(preset => (
            <Button 
              key={preset.name}
              variant="outline" 
              size="sm"
              onClick={() => createMutation.mutate({
                ...preset,
                subjectPlacement: "center",
                safeAreaTop: 10,
                safeAreaRight: 10,
                safeAreaBottom: 10,
                safeAreaLeft: 10
              })}
            >
              <Plus className="h-3 w-3 mr-1" /> {preset.name}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {formats.map(format => (
          <Card key={format.id}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">{format.name}</CardTitle>
                <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(format.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
              <CardDescription>{format.ratio} - {format.width}×{format.height}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Placement sujet:</span>
                  <span>{format.subjectPlacement}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Safe area:</span>
                  <span>T:{format.safeAreaTop}% R:{format.safeAreaRight}% B:{format.safeAreaBottom}% L:{format.safeAreaLeft}%</span>
                </div>
                {format.depthOfField && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Profondeur:</span>
                    <span>{format.depthOfField}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {formats.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Aucun format. Utilisez les boutons ci-dessus pour ajouter des formats prédéfinis.
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ============================================
// ÉCRAN 4: TEMPLATES (Placeholder - À compléter)
// ============================================
function TemplatesScreen({ templates, brandKitId }: { templates: ImageTemplate[]; brandKitId: number | null }) {
  const { toast } = useToast();

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest('POST', '/api/image-system/templates', { ...data, brandKitId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/templates', brandKitId] });
      toast({ title: "Template créé" });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/image-system/templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/templates', brandKitId] });
    }
  });

  if (!brandKitId) {
    return <Card><CardContent className="py-12 text-center text-muted-foreground">Sélectionnez d'abord un Brand Kit</CardContent></Card>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-semibold">Bibliothèque de Templates</h2>
          <p className="text-muted-foreground">Templates réutilisables avec structure de prompt et variantes</p>
        </div>
        <div className="flex gap-2">
          {TEMPLATE_TYPES.map(type => (
            <Button 
              key={type.value}
              variant="outline" 
              size="sm"
              onClick={() => createMutation.mutate({
                name: `Template ${type.label}`,
                type: type.value,
                promptStructure: `{{style}}, {{sujet}} in {{contexte}}, {{ambiance}}`,
                variables: ["style", "sujet", "contexte", "ambiance"],
                variants: []
              })}
            >
              <type.icon className="h-3 w-3 mr-1" /> {type.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {templates.map(template => {
          const typeInfo = TEMPLATE_TYPES.find(t => t.value === template.type);
          const Icon = typeInfo?.icon || FileImage;
          return (
            <Card key={template.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon className="h-5 w-5 text-muted-foreground" />
                    <CardTitle className="text-lg">{template.name}</CardTitle>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(template.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
                <Badge variant="outline">{template.type}</Badge>
              </CardHeader>
              <CardContent>
                <div className="text-sm font-mono bg-muted p-2 rounded max-h-24 overflow-auto">
                  {template.promptStructure}
                </div>
                {template.variables && (template.variables as string[]).length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {(template.variables as string[]).map((v, i) => (
                      <Badge key={i} variant="secondary" className="text-xs">{`{{${v}}}`}</Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {templates.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Aucun template. Utilisez les boutons ci-dessus pour créer des templates.
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ============================================
// ÉCRAN 5: PAGES & SLOTS
// ============================================
type ImagePageModel = {
  id: number;
  name: string;
  description: string | null;
  brandKitId: number | null;
  pageConfig: Record<string, any>;
  slotsConfig: any[];
};

function PagesScreen({ 
  pages, slots, formats, styles, templates, brandKitId, selectedPage, onSelectPage 
}: { 
  pages: ImagePage[];
  slots: ImageSlot[];
  formats: ImageFormat[];
  styles: ImageStyle[];
  templates: ImageTemplate[];
  brandKitId: number | null;
  selectedPage: number | null;
  onSelectPage: (id: number | null) => void;
}) {
  const { toast } = useToast();
  const [showModels, setShowModels] = useState(false);
  const [saveModelName, setSaveModelName] = useState("");
  const [saveModelDesc, setSaveModelDesc] = useState("");
  const [showSaveDialog, setShowSaveDialog] = useState(false);

  const { data: pageModels = [] } = useQuery<ImagePageModel[]>({
    queryKey: ['/api/image-system/page-models', brandKitId],
    queryFn: async () => {
      const res = await fetch(`/api/image-system/page-models?brandKitId=${brandKitId}`);
      return res.json();
    },
    enabled: !!brandKitId
  });

  const createPageMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest('POST', '/api/image-system/pages', { ...data, brandKitId });
      return res.json();
    },
    onSuccess: (page) => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/pages', brandKitId] });
      toast({ title: "Page créée" });
      onSelectPage(page.id);
    }
  });

  const createSlotMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest('POST', '/api/image-system/slots', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/slots', selectedPage] });
      toast({ title: "Slot créé" });
    }
  });

  const deletePageMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/image-system/pages/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/pages', brandKitId] });
      onSelectPage(null);
    }
  });

  const deleteSlotMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/image-system/slots/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/slots', selectedPage] });
    }
  });

  const saveAsModelMutation = useMutation({
    mutationFn: async ({ name, description }: { name: string; description: string }) => {
      const currentPage = pages.find(p => p.id === selectedPage);
      if (!currentPage) throw new Error("Page non sélectionnée");
      
      const pageConfig = {
        name: currentPage.name,
        theme: currentPage.theme,
        promise: currentPage.promise,
        cta: currentPage.cta,
        persona: currentPage.persona,
        metadata: currentPage.metadata
      };
      
      const slotsConfig = slots.map(s => ({
        name: s.name,
        role: s.role,
        formatId: s.formatId,
        allowedStyleIds: s.allowedStyleIds,
        allowedTemplateIds: s.allowedTemplateIds,
        constraints: s.constraints,
        order: s.order
      }));

      const res = await apiRequest('POST', '/api/image-system/page-models', {
        name,
        description,
        brandKitId,
        pageConfig,
        slotsConfig
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/page-models', brandKitId] });
      toast({ title: "Modèle sauvegardé", description: "La page a été enregistrée comme modèle" });
      setShowSaveDialog(false);
      setSaveModelName("");
      setSaveModelDesc("");
    }
  });

  const applyModelMutation = useMutation({
    mutationFn: async (modelId: number) => {
      const res = await apiRequest('POST', `/api/image-system/page-models/${modelId}/apply`, { brandKitId });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/pages', brandKitId] });
      toast({ title: "Page créée depuis le modèle" });
      onSelectPage(data.page.id);
      setShowModels(false);
    }
  });

  const deleteModelMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/image-system/page-models/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/image-system/page-models', brandKitId] });
      toast({ title: "Modèle supprimé" });
    }
  });

  if (!brandKitId) {
    return <Card><CardContent className="py-12 text-center text-muted-foreground">Sélectionnez d'abord un Brand Kit</CardContent></Card>;
  }

  const currentPage = pages.find(p => p.id === selectedPage);

  return (
    <div className="space-y-6">
      {/* Modèles de page */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Modèles de page consolidés
              </CardTitle>
              <CardDescription>Sauvegardez et réutilisez des configurations de page complètes</CardDescription>
            </div>
            <Button variant="outline" onClick={() => setShowModels(!showModels)}>
              {showModels ? "Masquer" : "Voir les modèles"} ({pageModels.length})
            </Button>
          </div>
        </CardHeader>
        {showModels && (
          <CardContent>
            {pageModels.length > 0 ? (
              <div className="grid grid-cols-3 gap-4">
                {pageModels.map(model => (
                  <div key={model.id} className="p-4 border rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium">{model.name}</h4>
                      <Button variant="ghost" size="icon" onClick={() => deleteModelMutation.mutate(model.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                    {model.description && <p className="text-sm text-muted-foreground mb-2">{model.description}</p>}
                    <div className="text-xs text-muted-foreground mb-3">
                      {(model.slotsConfig || []).length} slots configurés
                    </div>
                    <Button size="sm" className="w-full" onClick={() => applyModelMutation.mutate(model.id)}>
                      <Plus className="h-4 w-4 mr-1" /> Créer depuis ce modèle
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-4">Aucun modèle sauvegardé. Sélectionnez une page et cliquez sur "Sauver comme modèle".</p>
            )}
          </CardContent>
        )}
      </Card>

      <div className="grid grid-cols-3 gap-6">
        {/* Liste des Pages */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Pages</CardTitle>
              <Button 
                size="sm" 
                onClick={() => createPageMutation.mutate({
                  slug: `page-${Date.now()}`,
                  name: "Nouvelle Page",
                  theme: "",
                  promise: "",
                  cta: "",
                  persona: ""
                })}
              >
                <Plus className="h-4 w-4 mr-1" /> Nouvelle
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {pages.map(page => (
                <div 
                  key={page.id}
                  className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                    page.id === selectedPage ? 'border-primary bg-primary/5' : 'hover:bg-muted'
                  }`}
                  onClick={() => onSelectPage(page.id)}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">{page.name}</div>
                      <div className="text-sm text-muted-foreground">/{page.slug}</div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); deletePageMutation.mutate(page.id); }}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
              {pages.length === 0 && (
                <p className="text-center text-muted-foreground py-4">Aucune page</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Slots de la page sélectionnée */}
        <Card className="col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{currentPage ? `Slots: ${currentPage.name}` : "Sélectionnez une page"}</CardTitle>
              {currentPage && (
                <div className="flex gap-2">
                  <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm">
                        <Copy className="h-4 w-4 mr-1" /> Sauver comme modèle
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Sauvegarder comme modèle</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <Label>Nom du modèle</Label>
                          <Input 
                            value={saveModelName}
                            onChange={(e) => setSaveModelName(e.target.value)}
                            placeholder="Ex: Page produit standard"
                          />
                        </div>
                        <div>
                          <Label>Description (optionnel)</Label>
                          <Textarea 
                            value={saveModelDesc}
                            onChange={(e) => setSaveModelDesc(e.target.value)}
                            placeholder="Description du modèle..."
                          />
                        </div>
                        <Button 
                          className="w-full" 
                          onClick={() => saveAsModelMutation.mutate({ name: saveModelName, description: saveModelDesc })}
                          disabled={!saveModelName || saveAsModelMutation.isPending}
                        >
                          {saveAsModelMutation.isPending ? "Sauvegarde..." : "Sauvegarder"}
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                  <Button 
                    size="sm"
                    onClick={() => createSlotMutation.mutate({
                      pageId: selectedPage,
                      name: "Nouveau Slot",
                      role: "illustration",
                      formatId: formats[0]?.id || null,
                      allowedStyleIds: [],
                      allowedTemplateIds: []
                    })}
                  >
                    <Plus className="h-4 w-4 mr-1" /> Ajouter Slot
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {currentPage ? (
              <div className="space-y-4">
                {slots.map(slot => (
                  <div key={slot.id} className="p-4 border rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Badge>{slot.role}</Badge>
                        <span className="font-medium">{slot.name}</span>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => deleteSlotMutation.mutate(slot.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Format: {formats.find(f => f.id === slot.formatId)?.name || "Non défini"}
                    </div>
                  </div>
                ))}
                {slots.length === 0 && (
                  <p className="text-center text-muted-foreground py-8">Aucun slot. Ajoutez des emplacements d'image.</p>
                )}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">Sélectionnez une page pour voir ses slots</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ============================================
// ÉCRAN 6: GÉNÉRATION
// ============================================
function GenerateScreen({ 
  pages, slots, styles, templates, formats, brandKitId 
}: { 
  pages: ImagePage[];
  slots: ImageSlot[];
  styles: ImageStyle[];
  templates: ImageTemplate[];
  formats: ImageFormat[];
  brandKitId: number | null;
}) {
  const { toast } = useToast();
  const [selectedPageId, setSelectedPageId] = useState<string>("");
  const [selectedSlotId, setSelectedSlotId] = useState<string>("");
  const [variables, setVariables] = useState<Record<string, string>>({});
  const [generatedPrompt, setGeneratedPrompt] = useState("");
  const [variants, setVariants] = useState<string[]>([]);
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [referenceAnalysis, setReferenceAnalysis] = useState<string>("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const selectedPage = pages.find(p => p.id.toString() === selectedPageId);
  const pageSlots = slots.filter(s => s.pageId?.toString() === selectedPageId);
  const selectedSlot = pageSlots.find(s => s.id.toString() === selectedSlotId);
  
  const suggestedTemplate = templates[0];
  const suggestedStyle = styles[0];
  const slotFormat = formats.find(f => f.id === selectedSlot?.formatId);

  const handleImageUpload = async (e: any) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const dataUrl = event.target?.result as string;
      setReferenceImage(dataUrl);
      
      setIsAnalyzing(true);
      try {
        const base64 = dataUrl.split(',')[1];
        const mimeType = file.type;
        
        const res = await fetch('/api/image-system/analyze-reference-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: base64, mimeType })
        });
        
        const data = await res.json();
        if (data.success) {
          setReferenceAnalysis(data.analysis);
          toast({ title: "Image analysée", description: "L'analyse a été ajoutée aux variables" });
        } else {
          toast({ title: "Erreur", description: data.error, variant: "destructive" });
        }
      } catch (error: any) {
        toast({ title: "Erreur d'analyse", description: error.message, variant: "destructive" });
      } finally {
        setIsAnalyzing(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const clearReferenceImage = () => {
    setReferenceImage(null);
    setReferenceAnalysis("");
  };

  const generatePrompt = () => {
    if (!suggestedTemplate || !suggestedStyle) {
      toast({ title: "Template et style requis", variant: "destructive" });
      return;
    }

    let prompt = suggestedTemplate.promptStructure;
    
    prompt = prompt.replace(/\{\{style\}\}/g, suggestedStyle.vocabularyBlock);
    
    Object.entries(variables).forEach(([key, value]) => {
      prompt = prompt.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
    });

    if (referenceAnalysis) {
      prompt = `Inspired by reference: ${referenceAnalysis}. ${prompt}`;
    }

    setGeneratedPrompt(prompt);

    const variantPrompts = [
      prompt + ", variation A with subtle changes",
      prompt + ", variation B with different lighting", 
      prompt + ", variation C with alternative composition"
    ];
    setVariants(variantPrompts);

    toast({ title: "Prompt généré", description: "3 variantes créées" });
  };

  if (!brandKitId) {
    return <Card><CardContent className="py-12 text-center text-muted-foreground">Sélectionnez d'abord un Brand Kit</CardContent></Card>;
  }

  return (
    <div className="grid grid-cols-2 gap-6">
      {/* Sélection Page + Slot */}
      <Card>
        <CardHeader>
          <CardTitle>Sélection</CardTitle>
          <CardDescription>Choisissez une page et un emplacement d'image</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Page</Label>
            <Select value={selectedPageId} onValueChange={setSelectedPageId}>
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner une page" />
              </SelectTrigger>
              <SelectContent>
                {pages.map(page => (
                  <SelectItem key={page.id} value={page.id.toString()}>
                    {page.name} (/{page.slug})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedPageId && (
            <div>
              <Label>Slot d'image</Label>
              <Select value={selectedSlotId} onValueChange={setSelectedSlotId}>
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner un slot" />
                </SelectTrigger>
                <SelectContent>
                  {pageSlots.map(slot => (
                    <SelectItem key={slot.id} value={slot.id.toString()}>
                      {slot.name} ({slot.role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {selectedSlot && (
            <>
              <Separator />
              <div className="space-y-2">
                <h4 className="font-medium">Suggestions automatiques</h4>
                <div className="text-sm">
                  <div className="flex justify-between py-1">
                    <span className="text-muted-foreground">Template:</span>
                    <Badge variant="outline">{suggestedTemplate?.name || "Aucun"}</Badge>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-muted-foreground">Style:</span>
                    <Badge variant="outline">{suggestedStyle?.name || "Aucun"}</Badge>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-muted-foreground">Format:</span>
                    <Badge variant="outline">{slotFormat?.name || "Non défini"}</Badge>
                  </div>
                </div>
              </div>

              <Separator />
              <div className="space-y-2">
                <h4 className="font-medium">Variables à remplir</h4>
                {suggestedTemplate?.variables && (suggestedTemplate.variables as string[]).filter(v => v !== 'style').map(variable => (
                  <div key={variable}>
                    <Label>{variable}</Label>
                    <Input 
                      value={variables[variable] || ""}
                      onChange={(e) => setVariables(prev => ({ ...prev, [variable]: e.target.value }))}
                      placeholder={`Valeur pour {{${variable}}}`}
                    />
                  </div>
                ))}
              </div>

              <Separator />
              <div className="space-y-2">
                <h4 className="font-medium flex items-center gap-2">
                  <Camera className="h-4 w-4" />
                  Image de référence (optionnel)
                </h4>
                <p className="text-sm text-muted-foreground">
                  Uploadez une image pour s'en inspirer. L'IA analysera le style, la composition et les couleurs.
                </p>
                
                {referenceImage ? (
                  <div className="space-y-2">
                    <div className="relative">
                      <img 
                        src={referenceImage} 
                        alt="Référence" 
                        className="w-full h-32 object-cover rounded-lg border"
                      />
                      <Button 
                        variant="destructive" 
                        size="icon" 
                        className="absolute top-2 right-2 h-6 w-6"
                        onClick={clearReferenceImage}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    {isAnalyzing ? (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
                        Analyse en cours...
                      </div>
                    ) : referenceAnalysis && (
                      <div className="p-2 bg-blue-50 dark:bg-blue-950 rounded text-sm">
                        <strong>Analyse:</strong> {referenceAnalysis}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="border-2 border-dashed rounded-lg p-4 text-center">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                      id="reference-image-upload"
                    />
                    <label 
                      htmlFor="reference-image-upload"
                      className="cursor-pointer flex flex-col items-center gap-2"
                    >
                      <Camera className="h-8 w-8 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Cliquez pour uploader une image</span>
                    </label>
                  </div>
                )}
              </div>

              <Button onClick={generatePrompt} className="w-full" disabled={isAnalyzing}>
                <Wand2 className="h-4 w-4 mr-2" /> Générer le prompt
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {/* Résultat */}
      <Card>
        <CardHeader>
          <CardTitle>Résultat</CardTitle>
          <CardDescription>Prompt final et variantes</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {generatedPrompt ? (
            <>
              <div>
                <Label>Prompt principal</Label>
                <div className="p-3 bg-muted rounded-lg font-mono text-sm whitespace-pre-wrap">
                  {generatedPrompt}
                </div>
                <Button variant="outline" size="sm" className="mt-2" onClick={() => {
                  navigator.clipboard.writeText(generatedPrompt);
                  toast({ title: "Copié !" });
                }}>
                  <Copy className="h-4 w-4 mr-1" /> Copier
                </Button>
              </div>

              {suggestedStyle?.negatives && (
                <div>
                  <Label>Prompt négatif</Label>
                  <div className="p-3 bg-red-50 dark:bg-red-950 rounded-lg font-mono text-sm">
                    {suggestedStyle.negatives}
                  </div>
                </div>
              )}

              <div>
                <Label>Variantes ({variants.length})</Label>
                <div className="space-y-2">
                  {variants.map((v, i) => (
                    <div key={i} className="p-2 bg-muted rounded text-sm font-mono flex items-center justify-between">
                      <span className="truncate flex-1">{v}</span>
                      <Button variant="ghost" size="icon" onClick={() => {
                        navigator.clipboard.writeText(v);
                        toast({ title: `Variante ${i+1} copiée` });
                      }}>
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <p className="text-center text-muted-foreground py-8">
              Sélectionnez une page et un slot, remplissez les variables, puis cliquez sur "Générer"
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
