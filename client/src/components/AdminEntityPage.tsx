import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Shield, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export interface ColumnConfig<T> {
  key: keyof T | string;
  label: string;
  render?: (item: T) => React.ReactNode;
}

export interface EntityConfig<T> {
  entityName: string;
  entityNamePlural: string;
  apiPath: string;
  columns: ColumnConfig<T>[];
  FormComponent: React.ComponentType<{
    item?: T;
    onClose: () => void;
    onSuccess: () => void;
  }>;
  getItemId: (item: T) => number | string;
  description?: string;
}

interface AdminEntityPageProps<T> {
  config: EntityConfig<T>;
}

export function AdminEntityPage<T>({ config }: AdminEntityPageProps<T>) {
  const { user, loading } = useAuth();
  const { toast } = useToast();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<T | null>(null);
  const [deletingItem, setDeletingItem] = useState<T | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const { data: items, isLoading } = useQuery<T[]>({
    queryKey: [config.apiPath],
    enabled: !loading && user?.role === "admin",
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number | string) => {
      await apiRequest("DELETE", `${config.apiPath}/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [config.apiPath] });
      toast({
        title: "Suppression réussie",
        description: `${config.entityName} supprimé avec succès.`,
      });
      setDeletingItem(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message || "Échec de la suppression.",
        variant: "destructive",
      });
    },
  });

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <Card data-testid="card-loading">
          <CardHeader>
            <Skeleton className="h-8 w-64" data-testid="skeleton-title" />
            <Skeleton className="h-4 w-96 mt-2" data-testid="skeleton-description" />
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" data-testid={`skeleton-loading-row-${i}`} />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (user?.role !== "admin") {
    return (
      <div className="container mx-auto p-6">
        <Card className="border-destructive" data-testid="card-access-denied">
          <CardHeader>
            <CardTitle className="text-destructive flex items-center gap-2" data-testid="text-access-denied-title">
              <Shield className="w-5 h-5" />
              Accès refusé
            </CardTitle>
            <CardDescription data-testid="text-access-denied-description">
              Vous n'avez pas les permissions nécessaires pour accéder à cette page.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const handleCreateSuccess = () => {
    setIsCreateOpen(false);
    queryClient.invalidateQueries({ queryKey: [config.apiPath] });
  };

  const handleEditSuccess = () => {
    setEditingItem(null);
    queryClient.invalidateQueries({ queryKey: [config.apiPath] });
  };

  const handleDelete = (item: T) => {
    deleteMutation.mutate(config.getItemId(item));
  };

  // Filter and search logic
  const filteredItems = useMemo(() => {
    if (!items) return [];
    
    if (!searchQuery.trim()) return items;
    
    const query = searchQuery.toLowerCase();
    return items.filter((item) => {
      // Search across all columns
      return config.columns.some((col) => {
        const value = (item as any)[col.key];
        if (value == null) return false;
        return String(value).toLowerCase().includes(query);
      });
    });
  }, [items, searchQuery, config.columns]);

  // Pagination logic
  const totalPages = Math.ceil(filteredItems.length / itemsPerPage);
  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredItems, currentPage, itemsPerPage]);

  // Reset to first page when search changes
  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold" data-testid="text-page-title">
            {config.entityNamePlural}
          </h1>
          {config.description && (
            <p className="text-muted-foreground mt-1" data-testid="text-page-description">
              {config.description}
            </p>
          )}
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2" data-testid="button-create-entity">
              <Plus className="w-4 h-4" />
              Créer {config.entityName}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Créer {config.entityName}</DialogTitle>
              <DialogDescription>
                Ajoutez un nouveau {config.entityName.toLowerCase()} au système.
              </DialogDescription>
            </DialogHeader>
            <config.FormComponent onClose={() => setIsCreateOpen(false)} onSuccess={handleCreateSuccess} />
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle data-testid="text-table-title">Liste des {config.entityNamePlural}</CardTitle>
              <CardDescription data-testid="text-table-description">
                {isLoading ? "Chargement..." : `${filteredItems.length} sur ${items?.length || 0} éléments`}
              </CardDescription>
            </div>
            <div className="relative w-64">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="pl-8"
                data-testid="input-search"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" data-testid={`skeleton-row-${i}`} />
              ))}
            </div>
          ) : items && items.length > 0 ? (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    {config.columns.map((col) => (
                      <TableHead key={String(col.key)} data-testid={`header-${String(col.key)}`}>
                        {col.label}
                      </TableHead>
                    ))}
                    <TableHead className="text-right" data-testid="header-actions">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedItems.length > 0 ? (
                    paginatedItems.map((item) => {
                      const itemId = config.getItemId(item);
                      return (
                        <TableRow key={String(itemId)} data-testid={`row-${itemId}`}>
                          {config.columns.map((col) => (
                            <TableCell key={String(col.key)} data-testid={`cell-${itemId}-${String(col.key)}`}>
                              {col.render ? col.render(item) : String((item as any)[col.key] ?? "-")}
                            </TableCell>
                          ))}
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setEditingItem(item)}
                                data-testid={`button-edit-${itemId}`}
                              >
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setDeletingItem(item)}
                                data-testid={`button-delete-${itemId}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  ) : (
                    <TableRow>
                      <TableCell colSpan={config.columns.length + 1} className="text-center py-8" data-testid="no-results">
                        <p className="text-muted-foreground">Aucun résultat pour "{searchQuery}"</p>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <p className="text-sm text-muted-foreground" data-testid="text-pagination-info">
                    Page {currentPage} sur {totalPages}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      data-testid="button-prev-page"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Précédent
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      data-testid="button-next-page"
                    >
                      Suivant
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-12" data-testid="empty-state">
              <p className="text-muted-foreground">
                Aucun {config.entityName.toLowerCase()} pour le moment.
              </p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => setIsCreateOpen(true)}
                data-testid="button-create-first"
              >
                <Plus className="w-4 h-4 mr-2" />
                Créer le premier {config.entityName.toLowerCase()}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      {editingItem && (
        <Dialog open={!!editingItem} onOpenChange={() => setEditingItem(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Modifier {config.entityName}</DialogTitle>
              <DialogDescription>
                Modifiez les informations de ce {config.entityName.toLowerCase()}.
              </DialogDescription>
            </DialogHeader>
            <config.FormComponent
              item={editingItem}
              onClose={() => setEditingItem(null)}
              onSuccess={handleEditSuccess}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Delete Confirmation */}
      {deletingItem && (
        <AlertDialog open={!!deletingItem} onOpenChange={() => setDeletingItem(null)}>
          <AlertDialogContent data-testid="dialog-delete-confirmation">
            <AlertDialogHeader>
              <AlertDialogTitle data-testid="text-delete-title">Confirmer la suppression</AlertDialogTitle>
              <AlertDialogDescription data-testid="text-delete-description">
                Êtes-vous sûr de vouloir supprimer ce {config.entityName.toLowerCase()} ? Cette action est
                irréversible.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel data-testid="button-cancel-delete">Annuler</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => handleDelete(deletingItem)}
                className="bg-destructive text-destructive-foreground"
                data-testid="button-confirm-delete"
              >
                Supprimer
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
