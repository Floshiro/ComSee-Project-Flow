import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MessageCircle, Send, MoreVertical, Edit2, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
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
}

export function CommentSection({ entityType, entityId, className = "" }: CommentSectionProps) {
  const [newComment, setNewComment] = useState("");
  const [editingComment, setEditingComment] = useState<number | null>(null);
  const [editContent, setEditContent] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Debug logs
  console.log("[CommentSection] Rendering with:", { entityType, entityId, isValid: !!(entityId && entityId > 0) });

  // Ne pas rendre le composant si entityId n'est pas valide
  if (!entityId || entityId <= 0) {
    console.log("[CommentSection] Invalid entityId, not rendering:", { entityId });
    return null;
  }

  // Fetch comments
  const { data: commentsResponse, isLoading } = useQuery<CommentWithUser[]>({
    queryKey: ["/api/comments", entityType, entityId],
    queryFn: () => apiRequest("GET", `/api/comments?entityType=${entityType}&entityId=${entityId}`),
  });

  // Ensure comments is always an array
  const comments = Array.isArray(commentsResponse) ? commentsResponse : [];

  // Create comment mutation
  const createCommentMutation = useMutation({
    mutationFn: async (content: string) => {
      console.log("[CommentSection] Creating comment with data:", { content, entityType, entityId });
      const result = await apiRequest("POST", "/api/comments", {
        content,
        entityType,
        entityId,
      });
      console.log("[CommentSection] Comment creation result:", result);
      return result;
    },
    onSuccess: async () => {
      // Force refetch des commentaires
      await queryClient.invalidateQueries({ queryKey: ["/api/comments", entityType, entityId] });
      await queryClient.refetchQueries({ queryKey: ["/api/comments", entityType, entityId] });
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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/comments", entityType, entityId] });
      await queryClient.refetchQueries({ queryKey: ["/api/comments", entityType, entityId] });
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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/comments", entityType, entityId] });
      await queryClient.refetchQueries({ queryKey: ["/api/comments", entityType, entityId] });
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

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    createCommentMutation.mutate(newComment.trim());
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
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <MessageCircle className="h-5 w-5" />
          <span>Commentaires ({comments.length})</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Add comment form */}
        <form onSubmit={handleSubmitComment} className="space-y-3">
          <Textarea
            placeholder={`Ajouter un commentaire sur ce ${getEntityLabel()}...`}
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            rows={3}
            data-testid="textarea-new-comment"
          />
          <Button 
            type="submit" 
            disabled={!newComment.trim() || createCommentMutation.isPending}
            size="sm"
            className="ml-auto"
            data-testid="button-submit-comment"
          >
            <Send className="h-4 w-4 mr-2" />
            {createCommentMutation.isPending ? "Envoi..." : "Envoyer"}
          </Button>
        </form>

        {comments.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <MessageCircle className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>Aucun commentaire pour le moment.</p>
            <p className="text-sm">Soyez le premier à commenter !</p>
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
                      {/* Afficher les actions seulement pour l'auteur du commentaire */}
                      {comment.userId === "admin-user" && (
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
                            <DropdownMenuItem 
                              onClick={() => handleEditComment(comment)}
                              data-testid={`button-edit-comment-${comment.id}`}
                            >
                              <Edit2 className="h-4 w-4 mr-2" />
                              Modifier
                            </DropdownMenuItem>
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