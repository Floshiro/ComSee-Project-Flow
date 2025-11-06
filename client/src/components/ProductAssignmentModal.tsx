import { useState } from "react";
import { Client, Product } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Package } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface ProductAssignmentModalProps {
  client: Client;
  isOpen: boolean;
  onClose: () => void;
}

interface ClientProduct {
  id: number;
  name: string;
  description: string | null;
  category: string | null;
  status: string;
  notes?: string;
}

export function ProductAssignmentModal({ client, isOpen, onClose }: ProductAssignmentModalProps) {
  const [productNotes, setProductNotes] = useState<Record<number, string>>({});
  const { toast } = useToast();

  const { data: allProducts = [], isLoading: isLoadingProducts } = useQuery<Product[]>({
    queryKey: ["/api/products"],
    enabled: isOpen,
  });

  const { data: clientProducts = [], isLoading: isLoadingClientProducts, refetch } = useQuery<ClientProduct[]>({
    queryKey: [`/api/clients/${client.id}/products`],
    enabled: isOpen,
  });

  const assignProductMutation = useMutation({
    mutationFn: async ({ productId, notes }: { productId: number; notes?: string }) => {
      return await apiRequest("POST", `/api/clients/${client.id}/products/${productId}`, { notes });
    },
    onSuccess: (_, variables) => {
      setProductNotes(prev => {
        const updated = { ...prev };
        delete updated[variables.productId];
        return updated;
      });
      refetch();
      toast({
        title: "Succès",
        description: "Produit assigné avec succès",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Échec de l'assignation du produit. Veuillez réessayer.",
        variant: "destructive",
      });
    },
  });

  const removeProductMutation = useMutation({
    mutationFn: async (productId: number) => {
      return await apiRequest("DELETE", `/api/clients/${client.id}/products/${productId}`);
    },
    onSuccess: () => {
      refetch();
      toast({
        title: "Succès",
        description: "Produit retiré avec succès",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Échec du retrait du produit",
        variant: "destructive",
      });
    },
  });

  const isProductAssigned = (productId: number) => {
    return clientProducts.some((p: ClientProduct) => p.id === productId);
  };

  const handleToggleProduct = (productId: number, isCurrentlyAssigned: boolean) => {
    if (isCurrentlyAssigned) {
      removeProductMutation.mutate(productId);
    } else {
      const notes = productNotes[productId] || "";
      assignProductMutation.mutate({ productId, notes });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active": return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200";
      case "inactive": return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200";
      case "discontinued": return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
      default: return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "active": return "Actif";
      case "inactive": return "Inactif";
      case "discontinued": return "Discontinué";
      default: return status;
    }
  };

  const isLoading = isLoadingProducts || isLoadingClientProducts;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Gérer les produits pour {client.name}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {isLoading ? (
            <div className="flex justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : allProducts.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">Aucun produit disponible</p>
          ) : (
            <div className="space-y-2">
              <div className="text-sm text-muted-foreground mb-4">
                {clientProducts.length} produit{clientProducts.length !== 1 ? 's' : ''} assigné{clientProducts.length !== 1 ? 's' : ''}
              </div>
              
              {allProducts.map((product: Product) => {
                const isAssigned = isProductAssigned(product.id);
                return (
                  <div
                    key={product.id}
                    className={`flex items-start gap-3 p-3 rounded-lg border transition-colors ${
                      isAssigned 
                        ? 'bg-green-50 dark:bg-green-950 border-green-200 dark:border-green-800' 
                        : 'bg-card border-border hover:bg-accent'
                    }`}
                    data-testid={`product-item-${product.id}`}
                  >
                    <Checkbox
                      id={`product-${product.id}`}
                      checked={isAssigned}
                      onCheckedChange={() => handleToggleProduct(product.id, isAssigned)}
                      disabled={assignProductMutation.isPending || removeProductMutation.isPending}
                      className="mt-1"
                      data-testid={`checkbox-product-${product.id}`}
                    />
                    
                    <div className="flex-1 min-w-0">
                      <Label
                        htmlFor={`product-${product.id}`}
                        className="text-sm font-medium cursor-pointer flex items-center gap-2"
                      >
                        {product.name}
                        <Badge variant="outline" className={getStatusColor(product.status)}>
                          {getStatusLabel(product.status)}
                        </Badge>
                      </Label>
                      
                      {product.category && (
                        <p className="text-xs text-muted-foreground mt-1">{product.category}</p>
                      )}
                      
                      {product.description && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                          {product.description}
                        </p>
                      )}
                      
                      {!isAssigned && (
                        <Textarea
                          placeholder="Notes (optionnel)..."
                          value={productNotes[product.id] || ""}
                          onChange={(e) => setProductNotes({ ...productNotes, [product.id]: e.target.value })}
                          className="mt-2 text-xs h-16"
                          data-testid={`notes-product-${product.id}`}
                        />
                      )}
                      
                      {isAssigned && clientProducts.find(cp => cp.id === product.id)?.notes && (
                        <div className="mt-2 p-2 bg-muted rounded text-xs">
                          <strong>Notes:</strong> {clientProducts.find(cp => cp.id === product.id)?.notes}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end space-x-2 mt-6 pt-4 border-t">
          <Button variant="outline" onClick={onClose} data-testid="button-close-products">
            Fermer
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
