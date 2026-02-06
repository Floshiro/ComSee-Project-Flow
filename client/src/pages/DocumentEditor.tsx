import { useState, useRef, useCallback, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import type { TaskDocument } from "@shared/schema";
import {
  ArrowLeft,
  Save,
  Download,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  Heading1,
  Heading2,
  Heading3,
  Quote,
  Undo,
  Redo,
  Type,
  Palette,
  Loader2,
  FileText,
  Minus,
  Link as LinkIcon,
  RemoveFormatting,
  Pilcrow,
  Highlighter,
} from "lucide-react";

const FONT_FAMILIES = [
  { value: "Arial, sans-serif", label: "Arial" },
  { value: "'Helvetica Neue', Helvetica, sans-serif", label: "Helvetica" },
  { value: "Georgia, serif", label: "Georgia" },
  { value: "'Times New Roman', Times, serif", label: "Times New Roman" },
  { value: "'Courier New', Courier, monospace", label: "Courier New" },
  { value: "Verdana, sans-serif", label: "Verdana" },
  { value: "'Trebuchet MS', sans-serif", label: "Trebuchet MS" },
  { value: "'Segoe UI', sans-serif", label: "Segoe UI" },
  { value: "Roboto, sans-serif", label: "Roboto" },
  { value: "'Open Sans', sans-serif", label: "Open Sans" },
  { value: "Lato, sans-serif", label: "Lato" },
  { value: "Montserrat, sans-serif", label: "Montserrat" },
];

const FONT_SIZES = [
  { value: "1", label: "8px" },
  { value: "2", label: "10px" },
  { value: "3", label: "12px" },
  { value: "4", label: "14px" },
  { value: "5", label: "18px" },
  { value: "6", label: "24px" },
  { value: "7", label: "36px" },
];

const TEXT_COLORS = [
  "#000000", "#333333", "#666666", "#999999",
  "#DC2626", "#EA580C", "#D97706", "#CA8A04",
  "#16A34A", "#059669", "#0D9488", "#0891B2",
  "#2563EB", "#4F46E5", "#7C3AED", "#9333EA",
  "#C026D3", "#DB2777", "#E11D48",
];

const HIGHLIGHT_COLORS = [
  "transparent", "#FEF08A", "#BBF7D0", "#BAE6FD",
  "#DDD6FE", "#FECDD3", "#FED7AA", "#E5E7EB",
];

export default function DocumentEditor() {
  const [, params] = useRoute("/documents/:id");
  const [, setLocation] = useLocation();
  const docId = params?.id ? parseInt(params.id) : null;
  const editorRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState("");
  const [hasChanges, setHasChanges] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showHighlightPicker, setShowHighlightPicker] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const { data: doc, isLoading } = useQuery<TaskDocument>({
    queryKey: ["/api/documents", docId],
    queryFn: async () => {
      const res = await fetch(`/api/documents/${docId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load document");
      return res.json();
    },
    enabled: !!docId,
  });

  useEffect(() => {
    if (doc && editorRef.current) {
      setTitle(doc.title);
      editorRef.current.innerHTML = doc.content || "";
    }
  }, [doc]);

  const saveMutation = useMutation({
    mutationFn: async ({ title, content }: { title: string; content: string }) => {
      const res = await fetch(`/api/documents/${docId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ title, content }),
      });
      if (!res.ok) throw new Error("Failed to save");
      return res.json();
    },
    onSuccess: () => {
      setHasChanges(false);
      queryClient.invalidateQueries({ queryKey: ["/api/documents", docId] });
      toast({ title: "Document sauvegardé" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Erreur", description: "Impossible de sauvegarder" });
    },
  });

  const handleSave = useCallback(() => {
    if (!editorRef.current || !docId) return;
    saveMutation.mutate({ title, content: editorRef.current.innerHTML });
  }, [title, docId]);

  const scheduleAutoSave = useCallback(() => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      if (editorRef.current && docId) {
        saveMutation.mutate({ title, content: editorRef.current.innerHTML });
      }
    }, 30000);
  }, [title, docId]);

  const markChanged = useCallback(() => {
    setHasChanges(true);
    scheduleAutoSave();
  }, [scheduleAutoSave]);

  const handleContentChange = () => {
    markChanged();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        handleSave();
      }
    };
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasChanges) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [handleSave, hasChanges]);

  const execCmd = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    markChanged();
  };

  const handleGoBack = () => {
    if (hasChanges) {
      const confirmLeave = window.confirm("Vous avez des modifications non sauvegardées. Voulez-vous quitter sans sauvegarder ?");
      if (!confirmLeave) return;
    }
    window.history.back();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-3 text-lg">Chargement du document...</span>
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-4">
        <FileText className="h-16 w-16 text-muted-foreground" />
        <h2 className="text-xl font-semibold">Document introuvable</h2>
        <Button onClick={() => window.history.back()}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Retour
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* Top bar */}
      <div className="flex items-center gap-3 px-4 py-2 border-b bg-card shadow-sm">
        <Button variant="ghost" size="sm" onClick={handleGoBack}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <Input
            value={title}
            onChange={(e) => { setTitle(e.target.value); markChanged(); }}
            className="text-lg font-semibold border-none shadow-none focus-visible:ring-0 px-0 h-8"
            placeholder="Titre du document"
          />
        </div>
        <div className="flex items-center gap-2">
          {hasChanges && (
            <span className="text-xs text-amber-500 font-medium">Non sauvegardé</span>
          )}
          <Button size="sm" onClick={handleSave} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin mr-1" />
            ) : (
              <Save className="h-4 w-4 mr-1" />
            )}
            Sauvegarder
          </Button>
          <a href={`/api/documents/${docId}/export/pdf`} download>
            <Button variant="outline" size="sm" title="Exporter en PDF">
              <Download className="h-4 w-4 mr-1 text-red-600" /> PDF
            </Button>
          </a>
          <a href={`/api/documents/${docId}/export/txt`} download>
            <Button variant="outline" size="sm" title="Exporter en TXT">
              <Download className="h-4 w-4 mr-1 text-blue-600" /> TXT
            </Button>
          </a>
        </div>
      </div>

      {/* Formatting toolbar */}
      <div className="flex items-center flex-wrap gap-1 px-4 py-2 border-b bg-muted/30">
        {/* Undo/Redo */}
        <Button variant="ghost" size="sm" onClick={() => execCmd("undo")} title="Annuler (Ctrl+Z)">
          <Undo className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => execCmd("redo")} title="Rétablir (Ctrl+Y)">
          <Redo className="h-4 w-4" />
        </Button>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Font family */}
        <Select
          onValueChange={(val) => execCmd("fontName", val)}
          defaultValue="Arial, sans-serif"
        >
          <SelectTrigger className="w-[140px] h-8 text-xs">
            <Type className="h-3 w-3 mr-1" />
            <SelectValue placeholder="Police" />
          </SelectTrigger>
          <SelectContent>
            {FONT_FAMILIES.map((f) => (
              <SelectItem key={f.value} value={f.value} style={{ fontFamily: f.value }}>
                {f.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Font size */}
        <Select onValueChange={(val) => execCmd("fontSize", val)} defaultValue="4">
          <SelectTrigger className="w-[80px] h-8 text-xs">
            <SelectValue placeholder="Taille" />
          </SelectTrigger>
          <SelectContent>
            {FONT_SIZES.map((s) => (
              <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Headings */}
        <Button variant="ghost" size="sm" onClick={() => execCmd("formatBlock", "h1")} title="Titre 1">
          <Heading1 className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => execCmd("formatBlock", "h2")} title="Titre 2">
          <Heading2 className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => execCmd("formatBlock", "h3")} title="Titre 3">
          <Heading3 className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => execCmd("formatBlock", "p")} title="Paragraphe">
          <Pilcrow className="h-4 w-4" />
        </Button>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Text formatting */}
        <Button variant="ghost" size="sm" onClick={() => execCmd("bold")} title="Gras (Ctrl+B)">
          <Bold className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => execCmd("italic")} title="Italique (Ctrl+I)">
          <Italic className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => execCmd("underline")} title="Souligné (Ctrl+U)">
          <Underline className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => execCmd("strikeThrough")} title="Barré">
          <Strikethrough className="h-4 w-4" />
        </Button>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Text color */}
        <div className="relative">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setShowColorPicker(!showColorPicker); setShowHighlightPicker(false); }}
            title="Couleur du texte"
          >
            <Palette className="h-4 w-4" />
          </Button>
          {showColorPicker && (
            <div className="absolute top-full left-0 z-50 mt-1 p-2 bg-popover border rounded-lg shadow-lg grid grid-cols-5 gap-1 min-w-[140px]">
              {TEXT_COLORS.map((color) => (
                <button
                  key={color}
                  className="w-6 h-6 rounded border border-border hover:scale-110 transition-transform"
                  style={{ backgroundColor: color }}
                  onClick={() => { execCmd("foreColor", color); setShowColorPicker(false); }}
                  title={color}
                />
              ))}
            </div>
          )}
        </div>

        {/* Highlight */}
        <div className="relative">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setShowHighlightPicker(!showHighlightPicker); setShowColorPicker(false); }}
            title="Surlignage"
          >
            <Highlighter className="h-4 w-4" />
          </Button>
          {showHighlightPicker && (
            <div className="absolute top-full left-0 z-50 mt-1 p-2 bg-popover border rounded-lg shadow-lg grid grid-cols-4 gap-1 min-w-[120px]">
              {HIGHLIGHT_COLORS.map((color) => (
                <button
                  key={color}
                  className="w-6 h-6 rounded border border-border hover:scale-110 transition-transform"
                  style={{ backgroundColor: color === "transparent" ? "white" : color }}
                  onClick={() => { execCmd("hiliteColor", color); setShowHighlightPicker(false); }}
                  title={color === "transparent" ? "Aucun" : color}
                >
                  {color === "transparent" && <span className="text-xs">✕</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Alignment */}
        <Button variant="ghost" size="sm" onClick={() => execCmd("justifyLeft")} title="Aligner à gauche">
          <AlignLeft className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => execCmd("justifyCenter")} title="Centrer">
          <AlignCenter className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => execCmd("justifyRight")} title="Aligner à droite">
          <AlignRight className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => execCmd("justifyFull")} title="Justifier">
          <AlignJustify className="h-4 w-4" />
        </Button>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Lists */}
        <Button variant="ghost" size="sm" onClick={() => execCmd("insertUnorderedList")} title="Liste à puces">
          <List className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => execCmd("insertOrderedList")} title="Liste numérotée">
          <ListOrdered className="h-4 w-4" />
        </Button>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Block quote & line */}
        <Button variant="ghost" size="sm" onClick={() => execCmd("formatBlock", "blockquote")} title="Citation">
          <Quote className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => execCmd("insertHorizontalRule")} title="Ligne horizontale">
          <Minus className="h-4 w-4" />
        </Button>

        {/* Link */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            const url = prompt("URL du lien :");
            if (url) execCmd("createLink", url);
          }}
          title="Insérer un lien"
        >
          <LinkIcon className="h-4 w-4" />
        </Button>

        {/* Remove formatting */}
        <Button variant="ghost" size="sm" onClick={() => execCmd("removeFormat")} title="Supprimer la mise en forme">
          <RemoveFormatting className="h-4 w-4" />
        </Button>
      </div>

      {/* Editor area */}
      <div className="flex-1 overflow-auto bg-background" onClick={() => editorRef.current?.focus()}>
        <div className="max-w-4xl mx-auto py-8 px-6">
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={handleContentChange}
            onClick={(e) => {
              setShowColorPicker(false);
              setShowHighlightPicker(false);
              e.stopPropagation();
            }}
            className="min-h-[calc(100vh-200px)] outline-none prose prose-sm dark:prose-invert max-w-none leading-relaxed"
            style={{ fontFamily: "Arial, sans-serif", fontSize: "14px" }}
            data-placeholder="Commencez à écrire..."
          />
        </div>
      </div>

      {/* Status bar */}
      <div className="flex items-center justify-between px-4 py-1 border-t bg-muted/20 text-xs text-muted-foreground">
        <span>
          {doc.updatedAt && `Dernière modification : ${new Date(doc.updatedAt).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`}
        </span>
        <span>Ctrl+S pour sauvegarder</span>
      </div>
    </div>
  );
}
