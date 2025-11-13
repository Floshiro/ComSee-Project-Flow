import { AdminEntityPage, EntityConfig, ColumnConfig } from "@/components/AdminEntityPage";
import { EntitySchemaForm } from "@/components/admin/EntitySchemaForm";
import { type EntitySchema } from "@shared/schema";
import { Badge } from "@/components/ui/badge";

const columns: ColumnConfig<EntitySchema>[] = [
  { key: "name", label: "Nom" },
  { key: "slug", label: "Slug" },
  {
    key: "isActive",
    label: "Statut",
    render: (item) => (
      <Badge variant={item.isActive ? "default" : "secondary"}>
        {item.isActive ? "Actif" : "Inactif"}
      </Badge>
    ),
  },
  { key: "version", label: "Version" },
  {
    key: "createdAt",
    label: "Créé le",
    render: (item) => new Date(item.createdAt!).toLocaleDateString("fr-FR"),
  },
];

const config: EntityConfig<EntitySchema> = {
  entityName: "Schéma d'Entité",
  entityNamePlural: "Schémas d'Entités",
  apiPath: "/api/dynamic/schemas",
  columns,
  FormComponent: EntitySchemaForm,
  getItemId: (item) => item.id,
  description: "Créez et gérez les types d'entités personnalisées de votre application",
};

export default function AdminSchemaBuilder() {
  return <AdminEntityPage config={config} />;
}
