import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Client, Product } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Package, Plus, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ProductAssignmentModalProps {
  client: Client;
  isOpen: boolean;
  onClose: () => void;
}

export function ProductAssignmentModal({ client, isOpen, onClose }: ProductAssignmentModalProps) {
  const [notes, setNotes] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: allProducts = [], isLoading: isLoadingProducts } = useQuery({
    queryKey: ["/api/products"],
    enabled: isOpen,
  });

  const { data: clientProducts = [], isLoading: isLoadingClientProducts } = useQuery({
    queryKey: ["/api/clients", client.id, "products"],
    enabled: isOpen,
  });

  const assignProductMutation = useMutation({
    mutationFn: async ({ productId, notes }: { productId: number; notes?: string }) => {
      return await apiRequest(`/api/clients/${client.id}/products/${productId}`, {
        method: "POST",
        body: JSON.stringify({ notes }),
        headers: { "Content-Type": "application/json" },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", client.id, "products"] });
      toast({
        title: "Succès",
        description: "Produit assigné avec succès",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message.includes("already assigned") 
          ? "Ce produit est déjà assigné à ce client"
          : "Erreur lors de l'assignation du produit",
        variant: "destructive",
      });
    },
  });

  const removeProductMutation = useMutation({
    mutationFn: async (productId: number) => {
      return await apiRequest(`/api/clients/${client.id}/products/${productId}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", client.id, "products"] });
      toast({
        title: "Succès",
        description: "Produit retiré avec succès",
      });
    },
  });

  const handleAssignProduct = (productId: number) => {
    assignProductMutation.mutate({ productId, notes });
    setNotes("");
  };

  const handleRemoveProduct = (productId: number) => {
    removeProductMutation.mutate(productId);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active": return "bg-green-100 text-green-800";
      case "inactive": return "bg-gray-100 text-gray-800";
      case "discontinued": return "bg-red-100 text-red-800";
      default: return "bg-gray-100 text-gray-800";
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

  const isProductAssigned = (productId: number) => {
    return clientProducts.some((p: Product) => p.id === productId);
  };

  const availableProducts = allProducts.filter((product: Product) => !isProductAssigned(product.id));
  const assignedProducts = clientProducts;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[800px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Gérer les produits pour {client.name}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Produits assignés */}
          <div>
            <h3 className="text-lg font-semibold mb-3">Produits assignés</h3>
            {isLoadingClientProducts ? (
              <div className="flex justify-center p-4">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
              </div>
            ) : assignedProducts.length === 0 ? (
              <p className="text-gray-500 text-center py-4">Aucun produit assigné</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {assignedProducts.map((product: Product) => (
                  <Card key={product.id} className="border-green-200">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <CardTitle className="text-sm font-medium">{product.name}</CardTitle>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveProduct(product.id)}
                          disabled={removeProductMutation.isPending}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Badge className={getStatusColor(product.status)}>
                            {getStatusLabel(product.status)}
                          </Badge>
                          {product.price && (
                            <span className="text-sm font-bold text-green-600">{product.price}</span>
                          )}
                        </div>
                        {product.category && (
                          <p className="text-xs text-gray-600">{product.category}</p>
                        )}
                        {product.description && (
                          <p className="text-xs text-gray-700 line-clamp-2">{product.description}</p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Produits disponibles */}
          <div>
            <h3 className="text-lg font-semibold mb-3">Produits disponibles</h3>
            {isLoadingProducts ? (
              <div className="flex justify-center p-4">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
              </div>
            ) : availableProducts.length === 0 ? (
              <p className="text-gray-500 text-center py-4">Tous les produits sont déjà assignés</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {availableProducts.map((product: Product) => (
                  <Card key={product.id} className="border-blue-200">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <CardTitle className="text-sm font-medium">{product.name}</CardTitle>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleAssignProduct(product.id)}
                          disabled={assignProductMutation.isPending}
                        >
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Badge className={getStatusColor(product.status)}>
                            {getStatusLabel(product.status)}
                          </Badge>
                          {product.price && (
                            <span className="text-sm font-bold text-green-600">{product.price}</span>
                          )}
                        </div>
                        {product.category && (
                          <p className="text-xs text-gray-600">{product.category}</p>
                        )}
                        {product.description && (
                          <p className="text-xs text-gray-700 line-clamp-2">{product.description}</p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Notes pour l'assignation */}
          <div>
            <Label htmlFor="notes">Notes pour l'assignation (optionnel)</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes sur l'assignation du produit..."
              rows={3}
            />
          </div>
        </div>

        <div className="flex justify-end space-x-2 mt-6">
          <Button variant="outline" onClick={onClose}>
            Fermer
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}