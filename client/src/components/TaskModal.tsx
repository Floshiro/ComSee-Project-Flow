import { useState, useEffect, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { insertTaskSchema, type InsertTask, type TaskWithDetails } from "@shared/schema";
import { CommentSection } from "@/components/CommentSection";
import { TimeTracker, TimeEntriesList } from "@/components/TimeTracker";
import { z } from "zod";
import { Plus, X, Upload, Trash2, Paperclip, Download, Clock, Loader2, FileText, ExternalLink } from "lucide-react";
import { useQueryClient, useMutation, useQuery } from "@tanstack/react-query";
import { format } from "date-fns";

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId?: number;
  spaceId?: number;
  projects?: Array<{ id: number; name: string; description: string; status: string }>;
  users: Array<{ id: string; firstName: string; lastName: string }>;
  clients?: Array<{ id: number; name: string; company?: string }>;
  onTaskCreated?: (task: any) => void;
  task?: any; // Pour l'édition
}

const taskSchema = insertTaskSchema.extend({
  title: insertTaskSchema.shape.title.min(1, "Title is required"),
  startDate: z.string().nullable().optional(),
  duration: z.number().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  deadline: z.string().nullable().optional(),
}).omit({
  listId: true, // Enlever listId complètement du schéma
});

// Type pour les documents locaux
interface TaskDocument {
  id: number;
  title: string;
  content: string | null;
  taskId: number;
  createdBy: string;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

// Composant pour les documents locaux attachés aux tâches
function TaskDocumentsSection({ taskId, taskTitle }: { taskId: number; taskTitle?: string }) {
  const [showDocInput, setShowDocInput] = useState(false);
  const [docTitle, setDocTitle] = useState("");
  const [editingDoc, setEditingDoc] = useState<TaskDocument | null>(null);
  const [editContent, setEditContent] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: documents = [], isLoading } = useQuery<TaskDocument[]>({
    queryKey: [`/api/tasks/${taskId}/documents`],
  });

  const createDocMutation = useMutation({
    mutationFn: async (title: string) => {
      const res = await fetch(`/api/tasks/${taskId}/documents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ title, content: "" }),
      });
      if (!res.ok) throw new Error('Failed to create document');
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [`/api/tasks/${taskId}/documents`] });
      toast({ title: "Document créé", description: "Le document a été créé" });
      setShowDocInput(false);
      setDocTitle("");
      setEditingDoc(data);
      setEditContent(data.content || "");
    },
    onError: () => {
      toast({ variant: "destructive", title: "Erreur", description: "Impossible de créer le document" });
    }
  });

  const updateDocMutation = useMutation({
    mutationFn: async ({ id, title, content }: { id: number; title: string; content: string }) => {
      const res = await fetch(`/api/documents/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ title, content }),
      });
      if (!res.ok) throw new Error('Failed to update document');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/tasks/${taskId}/documents`] });
      toast({ title: "Document sauvegardé" });
      setEditingDoc(null);
      setEditContent("");
    },
    onError: () => {
      toast({ variant: "destructive", title: "Erreur", description: "Impossible de sauvegarder le document" });
    }
  });

  const deleteDocMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/documents/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to delete document');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/tasks/${taskId}/documents`] });
      toast({ title: "Document supprimé" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Erreur", description: "Impossible de supprimer le document" });
    }
  });

  const handleCreateDoc = () => {
    if (!docTitle.trim()) return;
    createDocMutation.mutate(docTitle.trim());
  };

  const handleSaveDoc = () => {
    if (!editingDoc) return;
    updateDocMutation.mutate({
      id: editingDoc.id,
      title: editingDoc.title,
      content: editContent,
    });
  };

  if (editingDoc) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-green-600" />
            <span className="font-medium">{editingDoc.title}</span>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              onClick={handleSaveDoc}
              disabled={updateDocMutation.isPending}
            >
              {updateDocMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Sauvegarder"
              )}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setEditingDoc(null);
                setEditContent("");
              }}
            >
              Fermer
            </Button>
          </div>
        </div>
        <Textarea
          value={editContent}
          onChange={(e) => setEditContent(e.target.value)}
          placeholder="Contenu du document..."
          className="min-h-[200px] font-mono text-sm"
        />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <FormLabel>Documents Locaux {documents.length > 0 && `(${documents.length})`}</FormLabel>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setDocTitle(taskTitle ? `Notes - ${taskTitle}` : "Nouveau document");
            setShowDocInput(true);
          }}
          disabled={createDocMutation.isPending}
        >
          <Plus className="h-4 w-4 mr-1" /> Document
        </Button>
      </div>

      {showDocInput && (
        <div className="flex gap-2 mb-3 p-3 bg-green-50 dark:bg-green-900/20 rounded border border-green-200">
          <Input
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            placeholder="Titre du document"
            className="flex-1"
            onKeyDown={(e) => e.key === 'Enter' && handleCreateDoc()}
          />
          <Button
            type="button"
            size="sm"
            onClick={handleCreateDoc}
            disabled={createDocMutation.isPending || !docTitle.trim()}
          >
            {createDocMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Créer"
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setShowDocInput(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="p-3 bg-muted/20 rounded border text-sm text-muted-foreground">
          Chargement...
        </div>
      ) : documents.length === 0 ? (
        <div className="p-3 bg-muted/20 rounded border text-sm text-muted-foreground text-center">
          Aucun document. Cliquez sur "+ Document" pour créer un document local.
        </div>
      ) : (
        <div className="space-y-2">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="flex items-center justify-between p-3 rounded border bg-green-50 dark:bg-green-900/20 border-green-200"
            >
              <div className="flex items-center space-x-3 flex-1 min-w-0">
                <FileText className="h-5 w-5 text-green-600" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate" title={doc.title}>
                    {doc.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Modifié le {format(new Date(doc.updatedAt), 'dd/MM/yyyy HH:mm')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  title="Éditer"
                  onClick={() => {
                    setEditingDoc(doc);
                    setEditContent(doc.content || "");
                  }}
                >
                  <FileText className="h-4 w-4" />
                </Button>
                <a href={`/api/documents/${doc.id}/export/pdf`} download>
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    title="Télécharger en PDF"
                  >
                    <Download className="h-4 w-4 text-red-600" />
                  </Button>
                </a>
                <a href={`/api/documents/${doc.id}/export/txt`} download>
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    title="Télécharger en TXT"
                  >
                    <Download className="h-4 w-4 text-blue-600" />
                  </Button>
                </a>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={() => deleteDocMutation.mutate(doc.id)}
                  disabled={deleteDocMutation.isPending}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Composant pour afficher et uploader les fichiers de la tâche
function TaskFilesSection({ taskId, taskTitle }: { taskId: number; taskTitle?: string }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [creatingDoc, setCreatingDoc] = useState(false);
  const [showDocInput, setShowDocInput] = useState(false);
  const [docTitle, setDocTitle] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: files = [], isLoading } = useQuery<Array<{
    id: number;
    filename: string;
    originalName: string;
    size: number;
    mimeType: string;
    url?: string;
  }>>({
    queryKey: [`/api/tasks/${taskId}/files`],
  });

  const createGoogleDocMutation = useMutation({
    mutationFn: async (title: string) => {
      const res = await fetch(`/api/tasks/${taskId}/create-google-doc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ title }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || error.error || 'Failed to create document');
      }
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [`/api/tasks/${taskId}/files`] });
      toast({ title: "Document créé", description: "Le document Google a été créé et lié à la tâche" });
      setShowDocInput(false);
      setDocTitle("");
      // Open the document in a new tab
      if (data.webViewLink) {
        window.open(data.webViewLink, '_blank');
      }
    },
    onError: (error: any) => {
      toast({ 
        variant: "destructive", 
        title: "Erreur", 
        description: error.message || "Impossible de créer le document" 
      });
    }
  });

  const handleCreateDoc = () => {
    if (!docTitle.trim()) return;
    createGoogleDocMutation.mutate(docTitle.trim());
  };

  const deleteMutation = useMutation({
    mutationFn: async (fileId: number) => {
      const res = await fetch(`/api/files/${fileId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Delete failed');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/tasks/${taskId}/files`] });
      toast({ title: "Fichier supprimé" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Erreur", description: "Impossible de supprimer le fichier" });
    }
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (!selectedFiles || selectedFiles.length === 0) return;

    setUploading(true);
    try {
      for (const file of Array.from(selectedFiles)) {
        // Step 1: Get presigned URL from backend
        const urlRes = await fetch(`/api/tasks/${taskId}/files/request-url`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            name: file.name,
            size: file.size,
            contentType: file.type || 'application/octet-stream',
          }),
        });
        
        if (!urlRes.ok) {
          throw new Error('Failed to get upload URL');
        }
        
        const { uploadURL, objectPath } = await urlRes.json();
        
        // Step 2: Upload file directly to cloud storage
        const uploadRes = await fetch(uploadURL, {
          method: 'PUT',
          body: file,
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
        });
        
        if (!uploadRes.ok) {
          throw new Error('Upload to cloud storage failed');
        }
        
        // Step 3: Confirm upload and save metadata
        const confirmRes = await fetch(`/api/tasks/${taskId}/files/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            objectPath,
            originalName: file.name,
            size: file.size,
            mimeType: file.type || 'application/octet-stream',
          }),
        });
        
        if (!confirmRes.ok) {
          throw new Error('Failed to confirm upload');
        }
      }
      
      queryClient.invalidateQueries({ queryKey: [`/api/tasks/${taskId}/files`] });
      toast({ title: "Fichier(s) uploadé(s)", description: `${selectedFiles.length} fichier(s) ajouté(s)` });
    } catch (error) {
      console.error("File upload error:", error);
      toast({ variant: "destructive", title: "Erreur", description: "Impossible d'uploader le fichier" });
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return '🖼️';
    if (mimeType.includes('pdf')) return '📄';
    if (mimeType.includes('word') || mimeType.includes('document')) return '📝';
    if (mimeType.includes('excel') || mimeType.includes('spreadsheet')) return '📊';
    if (mimeType.includes('zip') || mimeType.includes('compressed')) return '📦';
    return '📎';
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <FormLabel>Pièces Jointes {files.length > 0 && `(${files.length})`}</FormLabel>
        <div className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleFileUpload}
            className="hidden"
          />
          <Button 
            type="button" 
            variant="outline" 
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? (
              <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Upload...</>
            ) : (
              <><Upload className="h-4 w-4 mr-1" /> Fichier</>
            )}
          </Button>
          <Button 
            type="button" 
            variant="outline" 
            size="sm"
            onClick={() => {
              setDocTitle(taskTitle ? `Notes - ${taskTitle}` : "Nouveau document");
              setShowDocInput(true);
            }}
            disabled={createGoogleDocMutation.isPending}
          >
            <FileText className="h-4 w-4 mr-1" /> Google Doc
          </Button>
        </div>
      </div>
      
      {showDocInput && (
        <div className="flex gap-2 mb-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded border border-blue-200">
          <Input
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            placeholder="Titre du document"
            className="flex-1"
            onKeyDown={(e) => e.key === 'Enter' && handleCreateDoc()}
          />
          <Button 
            type="button" 
            size="sm" 
            onClick={handleCreateDoc}
            disabled={createGoogleDocMutation.isPending || !docTitle.trim()}
          >
            {createGoogleDocMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Créer"
            )}
          </Button>
          <Button 
            type="button" 
            size="sm" 
            variant="ghost"
            onClick={() => setShowDocInput(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}
      
      {isLoading ? (
        <div className="p-3 bg-muted/20 rounded border text-sm text-muted-foreground">
          Chargement...
        </div>
      ) : files.length === 0 ? (
        <div className="p-3 bg-muted/20 rounded border text-sm text-muted-foreground text-center">
          Aucune pièce jointe. Cliquez sur "Ajouter" pour uploader des fichiers.
        </div>
      ) : (
        <div className="space-y-2">
          {files.map((file) => {
            const isGoogleDoc = file.mimeType === 'application/vnd.google-apps.document';
            return (
              <div key={file.id} className={`flex items-center justify-between p-3 rounded border ${isGoogleDoc ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200' : 'bg-muted/20'}`}>
                <div className="flex items-center space-x-3 flex-1 min-w-0">
                  <span className="text-lg">{isGoogleDoc ? '📄' : getFileIcon(file.mimeType)}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate" title={file.originalName}>
                      {file.originalName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {isGoogleDoc ? (
                        'Google Document'
                      ) : file.size < 1024 * 1024 
                        ? `${(file.size / 1024).toFixed(1)} KB`
                        : `${(file.size / 1024 / 1024).toFixed(1)} MB`
                      }
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {isGoogleDoc && file.url ? (
                    <a 
                      href={file.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button variant="ghost" size="sm" type="button" title="Ouvrir le document">
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                    </a>
                  ) : (
                    <a 
                      href={`/api/files/${file.filename}`}
                      download={file.originalName}
                    >
                      <Button variant="ghost" size="sm" type="button">
                        <Download className="h-4 w-4" />
                      </Button>
                    </a>
                  )}
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    type="button"
                    onClick={() => deleteMutation.mutate(file.id)}
                    disabled={deleteMutation.isPending}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function TaskModal({ isOpen, onClose, projectId, spaceId, projects = [], users, clients = [], onTaskCreated, task }: TaskModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedLabels, setSelectedLabels] = useState<string[]>(task?.labels?.map((l: any) => l.name) || []);
  const [newLabel, setNewLabel] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  
  console.log("TaskModal - projectId:", projectId, "isOpen:", isOpen, "task:", task);

  // Fonction utilitaire pour formater les dates pour les inputs
  const formatDateForInput = (date: Date | string | null): string => {
    if (!date) return "";
    const d = typeof date === 'string' ? new Date(date) : date;
    return format(d, "yyyy-MM-dd'T'HH:mm");
  };

  const form = useForm<z.infer<typeof taskSchema>>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: task?.title || "",
      description: task?.description || "",
      status: task?.status || "todo",
      priority: task?.priority || "medium",
      projectId: task?.projectId || projectId || (projects.length > 0 ? projects[0].id : 1),
      assigneeId: task?.assigneeId || null,
      clientId: task?.clientId || null,
      startDate: task?.startDate || null,
      duration: task?.duration || null,
      dueDate: task?.dueDate || null,
      deadline: task?.deadline || null,
      completed: task?.completed || false,
    },
  });

  // Mise à jour automatique du projectId si fourni
  useEffect(() => {
    if (projectId && !task && isOpen) {
      console.log("Setting projectId automatically:", projectId);
      form.setValue("projectId", projectId);
    }
  }, [projectId, task, form, isOpen]);

  // Récupérer les tâches du projet pour la sélection de tâche parente
  const selectedProjectId = form.watch("projectId");
  const { data: projectTasks = [] } = useQuery<TaskWithDetails[]>({
    queryKey: ["/api/projects", selectedProjectId, "tasks"],
    enabled: isOpen && !!selectedProjectId,
  });

  // Récupérer les statuts personnalisés
  const { data: customStatuses = [] } = useQuery<Array<{
    id: number;
    name: string;
    color: string;
    position: number;
    isDefault: boolean;
    spaceId: number | null;
    projectId: number | null;
  }>>({
    queryKey: ["/api/custom-statuses"],
    enabled: isOpen,
  });

  // Filtrer les statuts pour le projet actuel
  const availableStatuses = customStatuses
    .filter(status => !status.projectId || status.projectId === selectedProjectId)
    .sort((a, b) => a.position - b.position);

  // Statuts par défaut si aucun statut personnalisé n'est défini
  const defaultStatuses = [
    { value: "todo", label: "À Faire", color: "#94a3b8" },
    { value: "in_progress", label: "En Cours", color: "#3b82f6" },
    { value: "review", label: "En Révision", color: "#f59e0b" },
    { value: "done", label: "Terminé", color: "#10b981" },
  ];

  // Utiliser les statuts personnalisés s'ils existent, sinon utiliser les statuts par défaut
  const statusOptions = availableStatuses.length > 0
    ? availableStatuses.map(s => ({ value: s.name, label: s.name, color: s.color }))
    : defaultStatuses;

  // Réinitialiser le formulaire quand une tâche est passée pour l'édition
  useEffect(() => {
    if (task && isOpen) {
      console.log("Resetting form with task data:", task);
      console.log("Task status before reset:", task.status);
      const resetData = {
        title: task.title || "",
        description: task.description || "",
        status: task.status || "todo",
        priority: task.priority || "medium",
        projectId: task.projectId || projectId || (projects.length > 0 ? projects[0].id : 1),
        assigneeId: task.assigneeId || null,
        clientId: task.clientId || null,
        parentTaskId: task.parentTaskId || null,
        startDate: task.startDate ? formatDateForInput(task.startDate) : null,
        duration: task.duration || null,
        dueDate: task.dueDate ? formatDateForInput(task.dueDate) : null,
        deadline: task.deadline ? formatDateForInput(task.deadline) : null,
        completed: task.completed || false,
      };
      console.log("Reset data with status:", resetData.status);
      form.reset(resetData);
      setSelectedLabels(task.labels?.map((l: any) => l.name) || []);
    } else if (isOpen && !task) {
      // Reset pour une nouvelle tâche
      console.log("Resetting form for new task");
      form.reset({
        title: "",
        description: "",
        status: "todo",
        priority: "medium",
        projectId: projectId || (projects.length > 0 ? projects[0].id : 1),
        assigneeId: null,
        clientId: null,
        parentTaskId: null,
        startDate: null,
        duration: null,
        dueDate: null,
        deadline: null,
        completed: false,
      });
      setSelectedLabels([]);
    }
  }, [task, isOpen, form, projectId, projects]);

  // Fonction pour calculer automatiquement la date d'échéance
  const calculateDueDate = (startDate: string | null, duration: number | null) => {
    if (!startDate || !duration || duration <= 0) return null;
    
    try {
      // Parse la date en tant que datetime-local (pas UTC)
      const start = new Date(startDate + ':00'); // Ajouter les secondes si manquantes
      if (isNaN(start.getTime())) return null;
      
      // Calculer la date de fin en ajoutant les heures
      const due = new Date(start);
      due.setHours(due.getHours() + duration);
      
      if (isNaN(due.getTime())) return null;
      
      // Retourner au format datetime-local
      const year = due.getFullYear();
      const month = String(due.getMonth() + 1).padStart(2, '0');
      const day = String(due.getDate()).padStart(2, '0');
      const hours = String(due.getHours()).padStart(2, '0');
      const minutes = String(due.getMinutes()).padStart(2, '0');
      
      return `${year}-${month}-${day}T${hours}:${minutes}`;
    } catch (error) {
      console.error("Error calculating due date:", error);
      return null;
    }
  };

  // Surveiller les changements de date de début et durée
  const startDate = useWatch({
    control: form.control,
    name: "startDate",
  });
  
  const duration = useWatch({
    control: form.control,
    name: "duration",
  });

  // Calculer automatiquement la date d'échéance
  useEffect(() => {
    if (startDate && duration && duration > 0) {
      const calculatedDueDate = calculateDueDate(startDate, duration);
      
      if (calculatedDueDate && calculatedDueDate !== form.getValues("dueDate")) {
        form.setValue("dueDate", calculatedDueDate, { shouldValidate: true, shouldDirty: true });
      }
    } else if ((!startDate || !duration) && !task) {
      // Réinitialiser la date d'échéance si pas de date de début ou durée (seulement pour nouvelles tâches)
      const currentDueDate = form.getValues("dueDate");
      if (currentDueDate) {
        form.setValue("dueDate", null);
      }
    }
  }, [startDate, duration, form, task]);

  const addLabel = () => {
    if (newLabel.trim() && !selectedLabels.includes(newLabel.trim())) {
      setSelectedLabels([...selectedLabels, newLabel.trim()]);
      setNewLabel("");
    }
  };

  const removeLabel = (labelToRemove: string) => {
    setSelectedLabels(selectedLabels.filter(label => label !== labelToRemove));
  };

  const onSubmit = async (data: z.infer<typeof taskSchema>) => {
    console.log("Submitting task:", data);
    console.log("Form errors:", form.formState.errors);
    setIsCreating(true);
    
    try {
      const finalProjectId = data.projectId || projectId || projects[0]?.id;
      
      if (!finalProjectId) {
        toast({
          title: "Erreur",
          description: "Veuillez sélectionner un projet valide",
          variant: "destructive",
        });
        setIsCreating(false);
        return;
      }
      
      const taskData = {
        ...data,
        projectId: finalProjectId,
        assigneeId: data.assigneeId === "unassigned" ? null : data.assigneeId,
        clientId: data.clientId || null,
        listId: null, // Valeur par défaut pour listId
        startDate: data.startDate ? new Date(data.startDate).toISOString() : null,
        dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : null,
      };

      let result;
      if (task) {
        // Modifier une tâche existante
        const response = await fetch(`/api/tasks/${task.id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(taskData),
        });
        
        if (!response.ok) {
          if (response.status === 401) {
            throw new Error('SESSION_EXPIRED');
          }
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        result = await response.json();
      } else {
        // Créer une nouvelle tâche
        const response = await fetch("/api/tasks", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(taskData),
        });
        
        if (!response.ok) {
          if (response.status === 401) {
            throw new Error('SESSION_EXPIRED');
          }
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        result = await response.json();
      }

      console.log(task ? "Updated task:" : "Created task:", result);
      
      // Nettoyer complètement le cache pour éviter la pollution
      queryClient.removeQueries({ queryKey: ["/api/tasks"] });
      queryClient.removeQueries({ queryKey: ["/api/projects"] });
      if (task?.projectId) {
        queryClient.removeQueries({ queryKey: ["/api/projects", task.projectId, "tasks"] });
      }
      if (finalProjectId) {
        queryClient.removeQueries({ queryKey: ["/api/projects", finalProjectId, "tasks"] });
      }
      
      // Puis forcer un refetch après un délai
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
        queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
        if (task?.projectId) {
          queryClient.invalidateQueries({ queryKey: ["/api/projects", task.projectId, "tasks"] });
        }
        if (finalProjectId) {
          queryClient.invalidateQueries({ queryKey: ["/api/projects", finalProjectId, "tasks"] });
        }
      }, 100);
      
      toast({
        title: "Succès",
        description: task ? "Tâche mise à jour avec succès !" : "Tâche créée avec succès !",
      });
      
      if (onTaskCreated) {
        onTaskCreated(result);
      }
      
      onClose();
      form.reset();
      setSelectedLabels([]);
    } catch (error: any) {
      console.error("Error creating task:", error);
      
      if (error.message === 'SESSION_EXPIRED') {
        toast({
          title: "Session expirée",
          description: "Votre session a expiré. Veuillez vous reconnecter.",
          variant: "destructive",
        });
        // Rediriger vers la page de connexion après 2 secondes
        setTimeout(() => {
          window.location.href = '/login';
        }, 2000);
      } else {
        toast({
          title: "Erreur",
          description: task 
            ? "Échec de la modification de la tâche. Veuillez réessayer."
            : "Échec de la création de la tâche. Veuillez réessayer.",
          variant: "destructive",
        });
      }
    } finally {
      setIsCreating(false);
    }
  };

  // Mutation pour supprimer une tâche
  const deleteTaskMutation = useMutation({
    mutationFn: async () => {
      if (!task?.id) return;
      
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error('Failed to delete task');
      }
      
      return task.id;
    },
    onSuccess: () => {
      // Invalider toutes les queries relatives aux tâches
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      // Invalider aussi les tâches du projet spécifique
      if (task?.projectId) {
        queryClient.invalidateQueries({ queryKey: ["/api/projects", task.projectId, "tasks"] });
      }
      // Invalider aussi la liste des projets
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      
      toast({
        title: "Succès",
        description: "Tâche supprimée avec succès !",
      });
      onClose();
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: "Échec de la suppression. Veuillez réessayer.",
        variant: "destructive",
      });
      console.error('Error deleting task:', error);
    },
  });

  const handleDelete = async () => {
    if (!task?.id) return;
    
    if (confirm("Êtes-vous sûr de vouloir supprimer cette tâche ? Cette action est irréversible.")) {
      setIsDeleting(true);
      try {
        await deleteTaskMutation.mutateAsync();
      } finally {
        setIsDeleting(false);
      }
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl h-[90vh] overflow-hidden" aria-describedby="task-modal-description">
        <DialogHeader>
          <DialogTitle>{task ? "Modifier la tâche" : "Créer une nouvelle tâche"}</DialogTitle>
          <p id="task-modal-description" className="text-sm text-muted-foreground">
{task ? "Modifier les détails de la tâche sélectionnée" : "Créer une nouvelle tâche pour le projet sélectionné"}
          </p>
        </DialogHeader>
        
        <div className="flex gap-6 flex-1 min-h-0">
          {/* Colonne gauche : Détails de la tâche */}
          <div className="flex-1 overflow-y-auto pr-3 min-h-0">
            <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Titre de la Tâche</FormLabel>
                  <FormControl>
                    <Input placeholder="Entrer le titre de la tâche..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Entrer la description de la tâche..." 
                      rows={3}
                      {...field}
                      value={field.value || ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            {/* Projet selector - only show if no project is pre-selected */}
            {!projectId && projects.length > 0 && (
              <FormField
                control={form.control}
                name="projectId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Projet</FormLabel>
                    <Select onValueChange={(value) => field.onChange(parseInt(value))} value={field.value?.toString() || projects[0]?.id?.toString() || ""}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner un projet..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {projects.filter(project => project.id != null).map((project) => (
                          <SelectItem key={project.id} value={project.id.toString()}>
                            {project.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            
            {/* Afficher le projet sélectionné si projectId est fourni */}
            {projectId && (
              <div className="space-y-2">
                <FormLabel>Projet</FormLabel>
                <div className="p-2 border rounded-md bg-muted">
                  <p className="text-sm font-medium">{projects.find(p => p.id === projectId)?.name || "Projet sélectionné"}</p>
                  <p className="text-xs text-muted-foreground">Projet automatiquement sélectionné</p>
                </div>
              </div>
            )}
            
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="assigneeId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Assigné à</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || "unassigned"}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner un assigné..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="unassigned">Non assigné</SelectItem>
                        {users.map((user) => (
                          <SelectItem key={user.id} value={user.id}>
                            {user.firstName} {user.lastName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="clientId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Client</FormLabel>
                    <Select 
                      onValueChange={(value) => {
                        field.onChange(value === "unassigned" ? null : parseInt(value));
                      }} 
                      value={field.value?.toString() || "unassigned"}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner un client..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="unassigned">Aucun client</SelectItem>
                        {clients.filter(client => client.id != null).map((client) => (
                          <SelectItem key={client.id} value={client.id.toString()}>
                            {client.company || client.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="parentTaskId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tâche parent (pour créer une sous-tâche)</FormLabel>
                    <Select 
                      onValueChange={(value) => {
                        field.onChange(value === "none" ? null : parseInt(value));
                      }} 
                      value={field.value?.toString() || "none"}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Aucune (tâche principale)" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="none">Aucune (tâche principale)</SelectItem>
                        {projectTasks.filter(t => t.id !== task?.id).map((projectTask) => (
                          <SelectItem key={projectTask.id} value={projectTask.id.toString()}>
                            {projectTask.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Priorité</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="low">Faible</SelectItem>
                        <SelectItem value="medium">Moyenne</SelectItem>
                        <SelectItem value="high">Haute</SelectItem>
                        <SelectItem value="urgent">Urgente</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Statut</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {statusOptions.map((status) => (
                          <SelectItem key={status.value} value={status.value}>
                            <div className="flex items-center gap-2">
                              <div 
                                className="w-3 h-3 rounded-full" 
                                style={{ backgroundColor: status.color }}
                              />
                              {status.label}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            
            <div className="grid grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date de Début</FormLabel>
                    <FormControl>
                      <Input 
                        type="datetime-local" 
                        {...field}
                        value={field.value ? (typeof field.value === 'string' ? field.value.slice(0, 16) : new Date(field.value).toISOString().slice(0, 16)) : ""}
                        onChange={(e) => field.onChange(e.target.value || null)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="duration"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Durée (heures)</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        min="0.5"
                        step="0.5"
                        placeholder="Ex: 2"
                        {...field}
                        value={field.value || ""}
                        onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : null)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="dueDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date d'Échéance (calculée)</FormLabel>
                    <FormControl>
                      <Input 
                        type="datetime-local" 
                        {...field}
                        value={field.value ? (typeof field.value === 'string' ? field.value.slice(0, 16) : new Date(field.value).toISOString().slice(0, 16)) : ""}
                        onChange={(e) => field.onChange(e.target.value || null)}
                        className="bg-muted"
                        readOnly
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="deadline"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Deadline</FormLabel>
                    <FormControl>
                      <Input 
                        type="datetime-local" 
                        {...field}
                        value={field.value ? (typeof field.value === 'string' ? field.value.slice(0, 16) : new Date(field.value).toISOString().slice(0, 16)) : ""}
                        onChange={(e) => field.onChange(e.target.value || null)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            
            <div>
              <FormLabel>Étiquettes</FormLabel>
              <div className="flex flex-wrap gap-2 mt-2">
                {selectedLabels.map((label) => (
                  <Badge key={label} variant="secondary" className="flex items-center gap-1">
                    {label}
                    <button
                      type="button"
                      onClick={() => removeLabel(label)}
                      className="ml-1 text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="Ajouter une étiquette..."
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addLabel();
                      }
                    }}
                    className="w-32"
                  />
                  <Button type="button" variant="outline" size="sm" onClick={addLabel}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
            
            {task?.id && <TaskDocumentsSection taskId={task.id} taskTitle={task.title} />}
            
            {task?.id && <TaskFilesSection taskId={task.id} taskTitle={task.title} />}

            <div className="flex justify-between pt-4">
              <div>
                {/* Bouton de suppression uniquement pour les tâches existantes */}
                {task && (
                  <Button 
                    type="button" 
                    variant="destructive" 
                    onClick={handleDelete}
                    disabled={isDeleting}
                  >
                    {isDeleting ? (
                      <>
                        <Trash2 className="h-4 w-4 mr-2 animate-spin" />
                        Suppression...
                      </>
                    ) : (
                      <>
                        <Trash2 className="h-4 w-4 mr-2" />
                        Supprimer
                      </>
                    )}
                  </Button>
                )}
              </div>
              
              <div className="flex space-x-3">
                <Button type="button" variant="outline" onClick={onClose}>
                  Annuler
                </Button>
                <Button 
                  type="submit" 
                  disabled={isCreating || isDeleting}
                  onClick={() => {
                    console.log("Submit button clicked");
                    console.log("Form valid:", form.formState.isValid);
                    console.log("Form errors:", form.formState.errors);
                  }}
                >
                  {isCreating ? (task ? "Modification..." : "Création...") : (task ? "Modifier la Tâche" : "Créer la Tâche")}
                </Button>
              </div>
            </div>
          </form>
        </Form>
          </div>

          {/* Colonne droite : Temps et Commentaires */}
          {task?.id && (
            <div className="w-96 border-l border-border pl-6 flex flex-col min-h-0 overflow-y-auto space-y-6">
              {/* Suivi du temps */}
              <div>
                <TimeTracker taskId={task.id} taskTitle={task.title} />
                <div className="mt-4">
                  <h4 className="text-sm font-medium flex items-center gap-2 mb-2">
                    <Clock className="h-4 w-4" />
                    Historique du temps
                  </h4>
                  <TimeEntriesList taskId={task.id} />
                </div>
              </div>
              
              {/* Commentaires */}
              <CommentSection 
                entityType="task" 
                entityId={task.id} 
                data-testid="comment-section-task"
              />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
