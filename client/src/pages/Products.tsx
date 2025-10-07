import { useState } from "react";
import { Product, InsertProduct } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Search, Plus, Package, Edit, Trash2, RotateCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

// Type pour les options de produit
type ProductOption = {
  name: string;
  price?: number;
  productionTime?: number;
  productionTimeUnit?: 'minutes' | 'hours' | 'days';
};

export default function Products() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const { toast } = useToast();

  // Récupérer les produits depuis l'API
  const { data: products = [], isLoading } = useQuery<Product[]>({
    queryKey: ["/api/products"],
  });

  const createProductMutation = useMutation({
    mutationFn: async (productData: InsertProduct) => {
      const response = await fetch("/api/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(productData),
      });
      if (!response.ok) {
        throw new Error("Failed to create product");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      setIsCreateDialogOpen(false);
      createForm.reset();
      toast({
        title: "Succès",
        description: "Le produit a été créé avec succès",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de créer le produit",
        variant: "destructive",
      });
    },
  });

  const updateProductMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertProduct> }) => {
      const response = await fetch(`/api/products/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        throw new Error("Failed to update product");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      setIsEditDialogOpen(false);
      setEditingProduct(null);
      editForm.reset();
      toast({
        title: "Succès",
        description: "Le produit a été modifié avec succès",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de modifier le produit",
        variant: "destructive",
      });
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/products/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error("Failed to delete product");
      }
      return null;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      toast({
        title: "Succès",
        description: "Le produit a été supprimé avec succès",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de supprimer le produit",
        variant: "destructive",
      });
    },
  });

  const createForm = useForm<InsertProduct>({
    defaultValues: {
      name: "",
      description: "",
      category: "",
      price: null,
      productionTime: null,
      productionTimeUnit: "hours",
      isRecurring: false,
      options: [],
      status: "active",
      ownerId: "demo-user",
    },
  });

  const editForm = useForm<InsertProduct>({
    defaultValues: {
      name: "",
      description: "",
      category: "",
      price: null,
      productionTime: null,
      productionTimeUnit: "hours",
      isRecurring: false,
      options: [],
      status: "active",
      ownerId: "demo-user",
    },
  });

  const onCreateSubmit = async (data: InsertProduct) => {
    createProductMutation.mutate(data);
  };

  const onEditSubmit = async (data: InsertProduct) => {
    if (editingProduct) {
      updateProductMutation.mutate({ id: editingProduct.id, data });
    }
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    editForm.reset({
      name: product.name,
      description: product.description || "",
      category: product.category || "",
      price: product.price ? parseFloat(product.price) : null,
      productionTime: product.productionTime || null,
      productionTimeUnit: product.productionTimeUnit || "hours",
      isRecurring: product.isRecurring || false,
      options: (product.options as ProductOption[]) || [],
      status: product.status,
      ownerId: product.ownerId,
    });
    setIsEditDialogOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("Êtes-vous sûr de vouloir supprimer ce produit ?")) {
      deleteProductMutation.mutate(id);
    }
  };

  // Obtenir les catégories uniques
  const categories = Array.from(new Set(products.map(p => p.category).filter(Boolean))) as string[];

  const filteredProducts = products.filter((product: Product) => {
    const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         product.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         product.category?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === "all" || product.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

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

  const getTimeUnitLabel = (unit: string | undefined, value: number) => {
    if (!unit) unit = "hours";
    switch (unit) {
      case "minutes":
        return value > 1 ? "minutes" : "minute";
      case "hours":
        return value > 1 ? "heures" : "heure";
      case "days":
        return value > 1 ? "jours" : "jour";
      default:
        return unit;
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Produits</h1>
            <p className="text-gray-600">Gérez vos produits et services</p>
          </div>
        
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Nouveau Produit
              </Button>
            </DialogTrigger>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>Créer un nouveau produit</DialogTitle>
            </DialogHeader>
            <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">Nom *</Label>
                  <Input
                    id="name"
                    {...createForm.register("name", { required: true })}
                    placeholder="Nom du produit"
                  />
                </div>
                <div>
                  <Label htmlFor="category">Catégorie</Label>
                  <Input
                    id="category"
                    {...createForm.register("category")}
                    placeholder="Catégorie du produit"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  {...createForm.register("description")}
                  placeholder="Description du produit"
                  rows={3}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="price">Prix (€)</Label>
                  <Input
                    id="price"
                    type="number"
                    step="0.01"
                    {...createForm.register("price", { 
                      setValueAs: (v) => v === "" ? null : parseFloat(v) 
                    })}
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <Label htmlFor="productionTime">Temps de production</Label>
                  <div className="flex gap-2">
                    <Input
                      id="productionTime"
                      type="number"
                      {...createForm.register("productionTime", { 
                        setValueAs: (v) => v === "" ? null : parseInt(v) 
                      })}
                      placeholder="Ex: 24"
                      className="flex-1"
                    />
                    <Select
                      value={createForm.watch("productionTimeUnit") || "hours"}
                      onValueChange={(value) => createForm.setValue("productionTimeUnit", value)}
                    >
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="minutes">Minutes</SelectItem>
                        <SelectItem value="hours">Heures</SelectItem>
                        <SelectItem value="days">Jours</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <div>
                <Label>Options</Label>
                <div className="space-y-2">
                  {(createForm.watch("options") || []).map((option, index: number) => (
                    <div key={index} className="grid grid-cols-[2fr,1fr,1.5fr,auto] gap-2">
                      <Input
                        placeholder="Nom de l'option"
                        value={option.name}
                        onChange={(e) => {
                          const options = createForm.watch("options") || [];
                          options[index] = { ...options[index], name: e.target.value };
                          createForm.setValue("options", options);
                        }}
                      />
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="Prix (€)"
                        value={option.price || ""}
                        onChange={(e) => {
                          const options = createForm.watch("options") || [];
                          options[index] = { ...options[index], price: e.target.value ? parseFloat(e.target.value) : undefined };
                          createForm.setValue("options", options);
                        }}
                      />
                      <div className="flex gap-1">
                        <Input
                          type="number"
                          placeholder="Temps"
                          value={option.productionTime || ""}
                          onChange={(e) => {
                            const options = createForm.watch("options") || [];
                            options[index] = { ...options[index], productionTime: e.target.value ? parseInt(e.target.value) : undefined };
                            createForm.setValue("options", options);
                          }}
                          className="flex-1"
                        />
                        <Select
                          value={option.productionTimeUnit || "hours"}
                          onValueChange={(value: 'minutes' | 'hours' | 'days') => {
                            const options = createForm.watch("options") || [];
                            options[index] = { ...options[index], productionTimeUnit: value };
                            createForm.setValue("options", options);
                          }}
                        >
                          <SelectTrigger className="w-20">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="minutes">min</SelectItem>
                            <SelectItem value="hours">h</SelectItem>
                            <SelectItem value="days">j</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          const options = createForm.watch("options") || [];
                          createForm.setValue("options", options.filter((_, i: number) => i !== index));
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const options = createForm.watch("options") || [];
                      createForm.setValue("options", [...options, { name: "", price: undefined }]);
                    }}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Ajouter une option
                  </Button>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  checked={createForm.watch("isRecurring") || false}
                  onCheckedChange={(checked) => createForm.setValue("isRecurring", checked)}
                  id="isRecurring"
                />
                <Label htmlFor="isRecurring" className="flex items-center gap-2 cursor-pointer">
                  <RotateCw className="h-4 w-4" />
                  Produit récurrent (mensuel)
                </Label>
              </div>
              <div>
                <Label htmlFor="status">Statut</Label>
                <Select
                  value={createForm.watch("status")}
                  onValueChange={(value) => createForm.setValue("status", value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Actif</SelectItem>
                    <SelectItem value="inactive">Inactif</SelectItem>
                    <SelectItem value="discontinued">Discontinué</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end space-x-2">
                <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit">
                  Créer le produit
                </Button>
              </div>
            </form>
          </DialogContent>
          </Dialog>
        </div>

        <div className="flex items-center space-x-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="Rechercher des produits..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Filtrer par catégorie" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les catégories</SelectItem>
              {categories.map(category => (
                <SelectItem key={category} value={category}>{category}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product: Product) => (
              <Card key={product.id} className="hover:shadow-lg transition-shadow">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-lg font-semibold">{product.name}</CardTitle>
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEdit(product)}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(product.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex gap-2">
                        <Badge className={getStatusColor(product.status)}>
                          {getStatusLabel(product.status)}
                        </Badge>
                        {product.isRecurring && (
                          <Badge className="bg-blue-100 text-blue-800 flex items-center gap-1">
                            <RotateCw className="h-3 w-3" />
                            Récurrent
                          </Badge>
                        )}
                      </div>
                    </div>
                    {product.category && (
                      <p className="text-sm text-gray-600 flex items-center">
                        <Package className="w-4 h-4 mr-1" />
                        {product.category}
                      </p>
                    )}
                    {product.description && (
                      <p className="text-sm text-gray-700 line-clamp-2">{product.description}</p>
                    )}
                    {product.price && (
                      <p className="text-lg font-semibold text-gray-900">{parseFloat(product.price as string).toFixed(2)} €</p>
                    )}
                    {product.productionTime && (
                      <p className="text-sm text-gray-600">
                        ⏱️ Temps de production : <span className="font-medium">{product.productionTime} {getTimeUnitLabel(product.productionTimeUnit ?? undefined, product.productionTime)}</span>
                      </p>
                    )}
                    {product.options && Array.isArray(product.options) && (product.options as ProductOption[]).length > 0 && (
                      <div className="text-sm text-gray-600">
                        <p className="font-medium">Options disponibles:</p>
                        <ul className="ml-4 list-disc">
                          {(product.options as ProductOption[]).map((option, index) => (
                            <li key={index}>
                              {option.name}
                              {option.price && ` (+${option.price.toFixed(2)} €)`}
                              {option.productionTime && ` • ${option.productionTime} ${getTimeUnitLabel(option.productionTimeUnit ?? undefined, option.productionTime)}`}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {filteredProducts.length === 0 && !isLoading && (
          <div className="text-center py-12">
            <Package className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900">Aucun produit trouvé</h3>
            <p className="text-gray-600">Commencez par créer votre premier produit</p>
          </div>
        )}

        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>Modifier le produit</DialogTitle>
            </DialogHeader>
            <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-name">Nom *</Label>
                  <Input
                    id="edit-name"
                    {...editForm.register("name", { required: true })}
                    placeholder="Nom du produit"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-category">Catégorie</Label>
                  <Input
                    id="edit-category"
                    {...editForm.register("category")}
                    placeholder="Catégorie du produit"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="edit-description">Description</Label>
                <Textarea
                  id="edit-description"
                  {...editForm.register("description")}
                  placeholder="Description du produit"
                  rows={3}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-price">Prix (€)</Label>
                  <Input
                    id="edit-price"
                    type="number"
                    step="0.01"
                    {...editForm.register("price", { 
                      setValueAs: (v) => v === "" ? null : parseFloat(v) 
                    })}
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-productionTime">Temps de production</Label>
                  <div className="flex gap-2">
                    <Input
                      id="edit-productionTime"
                      type="number"
                      {...editForm.register("productionTime", { 
                        setValueAs: (v) => v === "" ? null : parseInt(v) 
                      })}
                      placeholder="Ex: 24"
                      className="flex-1"
                    />
                    <Select
                      value={editForm.watch("productionTimeUnit") || "hours"}
                      onValueChange={(value) => editForm.setValue("productionTimeUnit", value)}
                    >
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="minutes">Minutes</SelectItem>
                        <SelectItem value="hours">Heures</SelectItem>
                        <SelectItem value="days">Jours</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <div>
                <Label>Options</Label>
                <div className="space-y-2">
                  {(editForm.watch("options") || []).map((option, index: number) => (
                    <div key={index} className="grid grid-cols-[2fr,1fr,1.5fr,auto] gap-2">
                      <Input
                        placeholder="Nom de l'option"
                        value={option.name}
                        onChange={(e) => {
                          const options = editForm.watch("options") || [];
                          options[index] = { ...options[index], name: e.target.value };
                          editForm.setValue("options", options);
                        }}
                      />
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="Prix (€)"
                        value={option.price || ""}
                        onChange={(e) => {
                          const options = editForm.watch("options") || [];
                          options[index] = { ...options[index], price: e.target.value ? parseFloat(e.target.value) : undefined };
                          editForm.setValue("options", options);
                        }}
                      />
                      <div className="flex gap-1">
                        <Input
                          type="number"
                          placeholder="Temps"
                          value={option.productionTime || ""}
                          onChange={(e) => {
                            const options = editForm.watch("options") || [];
                            options[index] = { ...options[index], productionTime: e.target.value ? parseInt(e.target.value) : undefined };
                            editForm.setValue("options", options);
                          }}
                          className="flex-1"
                        />
                        <Select
                          value={option.productionTimeUnit || "hours"}
                          onValueChange={(value: 'minutes' | 'hours' | 'days') => {
                            const options = editForm.watch("options") || [];
                            options[index] = { ...options[index], productionTimeUnit: value };
                            editForm.setValue("options", options);
                          }}
                        >
                          <SelectTrigger className="w-20">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="minutes">min</SelectItem>
                            <SelectItem value="hours">h</SelectItem>
                            <SelectItem value="days">j</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          const options = editForm.watch("options") || [];
                          editForm.setValue("options", options.filter((_, i: number) => i !== index));
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const options = editForm.watch("options") || [];
                      editForm.setValue("options", [...options, { name: "", price: undefined }]);
                    }}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Ajouter une option
                  </Button>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  checked={editForm.watch("isRecurring") || false}
                  onCheckedChange={(checked) => editForm.setValue("isRecurring", checked)}
                  id="edit-isRecurring"
                />
                <Label htmlFor="edit-isRecurring" className="flex items-center gap-2 cursor-pointer">
                  <RotateCw className="h-4 w-4" />
                  Produit récurrent (mensuel)
                </Label>
              </div>
              <div>
                <Label htmlFor="edit-status">Statut</Label>
                <Select
                  value={editForm.watch("status")}
                  onValueChange={(value) => editForm.setValue("status", value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Actif</SelectItem>
                    <SelectItem value="inactive">Inactif</SelectItem>
                    <SelectItem value="discontinued">Discontinué</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end space-x-2">
                <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit">
                  Modifier le produit
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}