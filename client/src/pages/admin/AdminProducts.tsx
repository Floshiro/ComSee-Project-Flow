import { AdminEntityPage, type EntityConfig } from "@/components/AdminEntityPage";
import { ProductForm } from "@/components/admin/ProductForm";
import { Badge } from "@/components/ui/badge";

interface Product {
  id: number;
  name: string;
  description: string | null;
  category: string | null;
  productionTime: number | null;
  productionTimeUnit: string | null;
  isRecurring: boolean;
  status: string;
}

const productsConfig: EntityConfig<Product> = {
  entityName: "Produit",
  entityNamePlural: "Produits",
  apiPath: "/api/products",
  description: "Gérez le catalogue de produits",
  columns: [
    {
      key: "id",
      label: "ID",
    },
    {
      key: "name",
      label: "Nom",
    },
    {
      key: "category",
      label: "Catégorie",
      render: (product) => product.category || "-",
    },
    {
      key: "productionTime",
      label: "Temps de production",
      render: (product) => {
        if (!product.productionTime) return "-";
        const units: Record<string, string> = {
          minutes: "min",
          hours: "h",
          days: "j",
        };
        return `${product.productionTime} ${units[product.productionTimeUnit || "hours"] || "h"}`;
      },
    },
    {
      key: "isRecurring",
      label: "Récurrent",
      render: (product) => (product.isRecurring ? "Oui" : "Non"),
    },
    {
      key: "status",
      label: "Statut",
      render: (product) => {
        const variants: Record<string, "default" | "secondary" | "destructive"> = {
          active: "default",
          inactive: "secondary",
          discontinued: "destructive",
        };
        const labels: Record<string, string> = {
          active: "Actif",
          inactive: "Inactif",
          discontinued: "Discontinué",
        };
        return <Badge variant={variants[product.status]}>{labels[product.status]}</Badge>;
      },
    },
  ],
  FormComponent: ProductForm,
  getItemId: (product) => product.id.toString(),
};

export default function AdminProducts() {
  return <AdminEntityPage config={productsConfig} />;
}
