import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { MessageCircle, Send, MoreVertical, Edit2, Trash2, Image, Paperclip, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useAuth } from "@/hooks/useAuth";
import type { Comment } from "@shared/schema";

interface CommentSectionProps {
  entityType: "project" | "task" | "subtask";
  entityId: number;
  className?: string;
}

interface CommentWithUser extends Comment {
  user?: {
    id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    profileImageUrl?: string;
  };
  attachments?: {
    id: number;
    filename: string;
    originalName: string;
    size: number;
    mimeType: string;
    commentId: number;
    uploadedBy: string;
    createdAt: string;
  }[];
}

export function CommentSection({ entityType, entityId, className = "" }: CommentSectionProps) {
  const [newComment, setNewComment] = useState("");
  const [editingComment, setEditingComment] = useState<number | null>(null);
  const [editContent, setEditContent] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  // Ne pas rendre le composant si entityId n'est pas valide
  if (!entityId || entityId <= 0) {
    return null;
  }

  // Fetch comments
  const { data: commentsResponse, isLoading } = useQuery<CommentWithUser[]>({
    queryKey: [`/api/comments?entityType=${entityType}&entityId=${entityId}`],
  });

  // Ensure comments is always an array
  const comments = Array.isArray(commentsResponse) ? commentsResponse : [];
  

  // Create comment mutation
  const createCommentMutation = useMutation({
    mutationFn: async (content: string) => {
      return apiRequest("POST", "/api/comments", {
        content,
        entityType,
        entityId,
      });
    },
    onSuccess: () => {
      // Invalidate cache to trigger refetch automatically
      queryClient.invalidateQueries({ queryKey: [`/api/comments?entityType=${entityType}&entityId=${entityId}`] });
      setNewComment("");
      toast({
        title: "Succès",
        description: "Commentaire ajouté avec succès !",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Échec de l'ajout du commentaire. Veuillez réessayer.",
        variant: "destructive",
      });
    },
  });

  // Update comment mutation
  const updateCommentMutation = useMutation({
    mutationFn: async ({ id, content }: { id: number; content: string }) => {
      return apiRequest("PUT", `/api/comments/${id}`, { content });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/comments?entityType=${entityType}&entityId=${entityId}`] });
      setEditingComment(null);
      setEditContent("");
      toast({
        title: "Succès",
        description: "Commentaire modifié avec succès !",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Échec de la modification du commentaire. Veuillez réessayer.",
        variant: "destructive",
      });
    },
  });

  // Delete comment mutation
  const deleteCommentMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/comments/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/comments?entityType=${entityType}&entityId=${entityId}`] });
      toast({
        title: "Succès",
        description: "Commentaire supprimé avec succès !",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Échec de la suppression du commentaire. Veuillez réessayer.",
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    const imageFiles = files.filter(file => file.type.startsWith('image/'));
    setSelectedFiles(prev => [...prev, ...imageFiles]);
  };

  const removeFile = (indexToRemove: number) => {
    setSelectedFiles(prev => prev.filter((_, index) => index !== indexToRemove));
  };

  const openFileDialog = () => {
    fileInputRef.current?.click();
  };

  const handleSubmitComment = async () => {
    if (!newComment.trim() && selectedFiles.length === 0) return;
    
    console.log("handleSubmitComment called with:", { newComment, selectedFiles, entityType, entityId });
    setUploading(true);
    try {
      // Créer le commentaire d'abord
      const commentData = {
        content: newComment.trim() || "📎 Image partagée", // Texte par défaut si seule une image est partagée
        entityType,
        entityId,
      };
      
      console.log("Sending comment data:", commentData);
      const commentResponse = await apiRequest("POST", "/api/comments", commentData);
      console.log("Comment response status:", commentResponse.status);
      const comment = await commentResponse.json();
      console.log("Comment created:", comment);
      
      // Ensuite, uploader les fichiers s'il y en a
      if (selectedFiles.length > 0) {
        for (const file of selectedFiles) {
          const formData = new FormData();
          formData.append('file', file);
          
          // Utiliser fetch directement pour l'upload de fichiers
          const uploadResponse = await fetch(`/api/comments/${comment.id}/attachments`, {
            method: 'POST',
            body: formData,
            // Ne pas définir Content-Type, le navigateur le fera automatiquement avec boundary
          });
          
          if (!uploadResponse.ok) {
            throw new Error(`Upload failed: ${uploadResponse.status}`);
          }
        }
      }
      
      // Réinitialiser le formulaire
      setNewComment("");
      setSelectedFiles([]);
      
      // Invalider le cache
      queryClient.invalidateQueries({ queryKey: [`/api/comments?entityType=${entityType}&entityId=${entityId}`] });
      
      toast({
        title: "Succès",
        description: "Commentaire ajouté avec succès !",
      });
    } catch (error) {
      console.error("Error submitting comment:", error);
      toast({
        title: "Erreur",
        description: "Échec de l'ajout du commentaire. Veuillez réessayer.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleEditComment = (comment: CommentWithUser) => {
    setEditingComment(comment.id);
    setEditContent(comment.content);
  };

  const handleUpdateComment = (commentId: number) => {
    if (!editContent.trim()) return;
    updateCommentMutation.mutate({ id: commentId, content: editContent.trim() });
  };

  const handleDeleteComment = (commentId: number) => {
    if (confirm("Êtes-vous sûr de vouloir supprimer ce commentaire ?")) {
      deleteCommentMutation.mutate(commentId);
    }
  };

  const cancelEdit = () => {
    setEditingComment(null);
    setEditContent("");
  };

  const getEntityLabel = () => {
    switch (entityType) {
      case "project":
        return "projet";
      case "task":
        return "tâche";
      case "subtask":
        return "sous-tâche";
      default:
        return "élément";
    }
  };

  const getUserInitials = (comment: CommentWithUser) => {
    if (comment.user?.firstName && comment.user?.lastName) {
      return `${comment.user.firstName[0]}${comment.user.lastName[0]}`.toUpperCase();
    }
    return comment.userId?.slice(0, 2).toUpperCase() || "??";
  };

  const getUserName = (comment: CommentWithUser) => {
    if (comment.user?.firstName && comment.user?.lastName) {
      return `${comment.user.firstName} ${comment.user.lastName}`;
    }
    return comment.userId || "Utilisateur inconnu";
  };

  const isImage = (mimeType: string) => {
    return mimeType.startsWith('image/');
  };

  const renderAttachments = (comment: CommentWithUser) => {
    if (!comment.attachments || comment.attachments.length === 0) {
      return null;
    }

    return (
      <div className="mt-3 space-y-2">
        <div className="grid grid-cols-2 gap-2 max-w-sm">
          {comment.attachments.filter(att => isImage(att.mimeType)).map((attachment) => (
            <Dialog key={attachment.id}>
              <DialogTrigger asChild>
                <button className="relative group overflow-hidden rounded border bg-muted/20 hover:bg-muted/40 transition-colors">
                  <img
                    src={`/api/files/${attachment.filename}`}
                    alt={attachment.originalName}
                    className="w-full h-24 object-cover"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="text-white text-xs">Cliquer pour agrandir</span>
                  </div>
                </button>
              </DialogTrigger>
              <DialogContent className="max-w-4xl max-h-[90vh] p-2">
                <div className="flex items-center justify-center">
                  <img
                    src={`/api/files/${attachment.filename}`}
                    alt={attachment.originalName}
                    className="max-w-full max-h-[85vh] object-contain"
                  />
                </div>
                <div className="text-center mt-2 text-sm text-muted-foreground">
                  {attachment.originalName}
                </div>
              </DialogContent>
            </Dialog>
          ))}
        </div>
        
        {/* Affichage des fichiers non-image */}
        {comment.attachments.filter(att => !isImage(att.mimeType)).map((attachment) => (
          <div key={attachment.id} className="flex items-center space-x-2 p-2 bg-muted/20 rounded border">
            <Paperclip className="h-4 w-4 text-muted-foreground" />
            <a 
              href={`/api/files/${attachment.filename}`}
              download={attachment.originalName}
              className="text-sm text-blue-600 hover:text-blue-800 underline"
            >
              {attachment.originalName}
            </a>
            <span className="text-xs text-muted-foreground">
              ({Math.round(attachment.size / 1024)} KB)
            </span>
          </div>
        ))}
      </div>
    );
  };

  if (isLoading) {
    return (
      <Card className={className}>
        <CardContent className="p-4">
          <div className="flex items-center space-x-2 text-muted-foreground">
            <MessageCircle className="h-4 w-4" />
            <span>Chargement des commentaires...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`${className} border-dashed border-muted-foreground/30 bg-muted/20`}>
      <CardHeader className="pb-2 pt-3 px-4">
        <CardTitle className="flex items-center space-x-2 text-sm font-medium text-muted-foreground">
          <MessageCircle className="h-4 w-4" />
          <span>Commentaires ({comments.length})</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 px-4 pb-3">
        {/* Add comment form */}
        <div className="space-y-3">
          <Textarea
            placeholder={`Ajouter un commentaire sur ce ${getEntityLabel()}...`}
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            rows={3}
            data-testid="textarea-new-comment"
          />
          
          {/* File preview section */}
          {selectedFiles.length > 0 && (
            <div className="grid grid-cols-2 gap-2 p-2 bg-muted/20 rounded-md">
              {selectedFiles.map((file, index) => (
                <div key={index} className="relative group">
                  {file.type.startsWith('image/') ? (
                    <img
                      src={URL.createObjectURL(file)}
                      alt={file.name}
                      className="w-full h-24 object-cover rounded border"
                    />
                  ) : (
                    <div className="w-full h-24 flex flex-col items-center justify-center bg-muted rounded border">
                      <Paperclip className="h-8 w-8 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground mt-1">
                        {file.type.split('/')[1]?.toUpperCase() || 'FICHIER'}
                      </span>
                    </div>
                  )}
                  <button
                    onClick={() => removeFile(index)}
                    className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="h-3 w-3" />
                  </button>
                  <div className="text-xs text-muted-foreground truncate mt-1">
                    {file.name}
                  </div>
                </div>
              ))}
            </div>
          )}
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openFileDialog}
                disabled={uploading}
              >
                <Paperclip className="h-4 w-4 mr-1" />
                Pièces jointes
              </Button>
              {selectedFiles.length > 0 && (
                <span className="text-sm text-muted-foreground">
                  {selectedFiles.length} fichier{selectedFiles.length > 1 ? 's' : ''} sélectionné{selectedFiles.length > 1 ? 's' : ''}
                </span>
              )}
            </div>
            
            <Button 
              onClick={handleSubmitComment}
              disabled={(!newComment.trim() && selectedFiles.length === 0) || uploading}
              size="sm"
              data-testid="button-submit-comment"
            >
              <Send className="h-4 w-4 mr-2" />
              {uploading ? "Envoi..." : "Envoyer"}
            </Button>
          </div>
          
          {/* Hidden file input - accepts all file types */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>

        {comments.length === 0 ? (
          <div className="text-center py-3 text-muted-foreground">
            <p className="text-xs">Aucun commentaire</p>
          </div>
        ) : (
          <div className="space-y-4">
            <Separator />
            {comments.map((comment: CommentWithUser, index: number) => (
              <div key={comment.id} className="space-y-3">
                <div className="flex items-start space-x-3">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={comment.user?.profileImageUrl} />
                    <AvatarFallback className="text-xs">
                      {getUserInitials(comment)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="font-medium text-sm">
                          {getUserName(comment)}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {comment.createdAt ? format(new Date(comment.createdAt), "PPP 'à' HH:mm", { locale: fr }) : "Date inconnue"}
                        </Badge>
                      </div>
                      {/* Afficher les actions pour l'auteur du commentaire ou pour les admins */}
                      {(comment.userId === user?.id || user?.role === "admin") && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="h-8 w-8 p-0"
                              data-testid={`button-comment-menu-${comment.id}`}
                            >
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {comment.userId === user?.id && (
                              <DropdownMenuItem 
                                onClick={() => handleEditComment(comment)}
                                data-testid={`button-edit-comment-${comment.id}`}
                              >
                                <Edit2 className="h-4 w-4 mr-2" />
                                Modifier
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem 
                              onClick={() => handleDeleteComment(comment.id)}
                              className="text-destructive"
                              data-testid={`button-delete-comment-${comment.id}`}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Supprimer
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                    {editingComment === comment.id ? (
                      <div className="mt-2 space-y-2">
                        <Textarea
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          rows={3}
                          data-testid={`textarea-edit-comment-${comment.id}`}
                        />
                        <div className="flex space-x-2">
                          <Button 
                            size="sm" 
                            onClick={() => handleUpdateComment(comment.id)}
                            disabled={!editContent.trim() || updateCommentMutation.isPending}
                            data-testid={`button-save-comment-${comment.id}`}
                          >
                            {updateCommentMutation.isPending ? "Sauvegarde..." : "Sauvegarder"}
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline" 
                            onClick={cancelEdit}
                            data-testid={`button-cancel-edit-comment-${comment.id}`}
                          >
                            Annuler
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2">
                        <p className="text-sm whitespace-pre-wrap break-words">
                          {comment.content}
                        </p>
                        {renderAttachments(comment)}
                      </div>
                    )}
                  </div>
                </div>
                {index < comments.length - 1 && <Separator />}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}