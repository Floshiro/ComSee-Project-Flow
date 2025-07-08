import { useState } from "react";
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

  // Demo data - produits disponibles
  const [allProducts] = useState<Product[]>([
    {
      id: 1,
      name: "Site Web Corporate",
      description: "Développement d'un site web professionnel responsive",
      price: "2500€",
      category: "Développement Web",
      status: "active",
      ownerId: "demo-user",
      createdAt: new Date("2024-01-01"),
      updatedAt: new Date("2024-01-01"),
    },
    {
      id: 2,
      name: "Application Mobile",
      description: "Développement d'une application mobile iOS/Android",
      price: "5000€",
      category: "Développement Mobile",
      status: "active",
      ownerId: "demo-user",
      createdAt: new Date("2024-01-15"),
      updatedAt: new Date("2024-01-15"),
    },
    {
      id: 3,
      name: "Consulting SEO",
      description: "Optimisation du référencement naturel",
      price: "800€",
      category: "Marketing Digital",
      status: "active",
      ownerId: "demo-user",
      createdAt: new Date("2024-02-01"),
      updatedAt: new Date("2024-02-01"),
    },
  ]);

  // Produits assignés au client (données de démonstration)
  const [clientProducts, setClientProducts] = useState<Product[]>([]);
  const isLoadingProducts = false;
  const isLoadingClientProducts = false;

  const assignProduct = async (productId: number) => {
    const product = allProducts.find(p => p.id === productId);
    if (product && !isProductAssigned(productId)) {
      setClientProducts([...clientProducts, product]);
      setNotes("");
      toast({
        title: "Succès",
        description: "Produit assigné avec succès",
      });
    }
  };

  const removeProduct = async (productId: number) => {
    setClientProducts(clientProducts.filter(p => p.id !== productId));
    toast({
      title: "Succès",
      description: "Produit retiré avec succès",
    });
  };

  const handleAssignProduct = (productId: number) => {
    assignProduct(productId);
  };

  const handleRemoveProduct = (productId: number) => {
    removeProduct(productId);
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