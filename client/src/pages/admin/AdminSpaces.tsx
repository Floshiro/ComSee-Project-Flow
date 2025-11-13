import { AdminEntityPage, type EntityConfig } from "@/components/AdminEntityPage";
import { SpaceForm } from "@/components/admin/SpaceForm";
import { type Space } from "@shared/schema";
import { Badge } from "@/components/ui/badge";

const spacesConfig: EntityConfig<Space> = {
  entityName: "Espace",
  entityNamePlural: "Espaces",
  apiPath: "/api/spaces",
  description: "Gérez tous les espaces de la plateforme",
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
      key: "description",
      label: "Description",
      render: (space) => space.description || "-",
    },
    {
      key: "color",
      label: "Couleur",
      render: (space) => (
        <div className="flex items-center gap-2">
          <div
            className="w-6 h-6 rounded border"
            style={{ backgroundColor: space.color }}
          />
          <span className="text-sm text-muted-foreground">{space.color}</span>
        </div>
      ),
    },
    {
      key: "ownerId",
      label: "Propriétaire",
    },
  ],
  FormComponent: SpaceForm,
  getItemId: (space) => space.id,
};

export default function AdminSpaces() {
  return <AdminEntityPage config={spacesConfig} />;
}
