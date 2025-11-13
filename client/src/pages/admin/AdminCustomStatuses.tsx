import { AdminEntityPage, type EntityConfig } from "@/components/AdminEntityPage";
import { CustomStatusForm } from "@/components/admin/CustomStatusForm";
import { Badge } from "@/components/ui/badge";

interface CustomStatus {
  id: number;
  name: string;
  color: string;
  position: number;
  isDefault: boolean;
  spaceId: number | null;
  projectId: number | null;
}

const customStatusesConfig: EntityConfig<CustomStatus> = {
  entityName: "Statut personnalisé",
  entityNamePlural: "Statuts personnalisés",
  apiPath: "/api/custom-statuses",
  description: "Gérez les statuts personnalisés pour les espaces et projets",
  columns: [
    {
      key: "id",
      label: "ID",
    },
    {
      key: "name",
      label: "Nom",
      render: (status) => (
        <Badge style={{ backgroundColor: status.color, color: "white" }}>
          {status.name}
        </Badge>
      ),
    },
    {
      key: "position",
      label: "Position",
    },
    {
      key: "isDefault",
      label: "Par défaut",
      render: (status) => (status.isDefault ? "Oui" : "Non"),
    },
    {
      key: "spaceId",
      label: "Espace",
      render: (status) => (status.spaceId ? `Espace #${status.spaceId}` : "-"),
    },
    {
      key: "projectId",
      label: "Projet",
      render: (status) => (status.projectId ? `Projet #${status.projectId}` : "-"),
    },
  ],
  FormComponent: CustomStatusForm,
  getItemId: (status) => status.id.toString(),
};

export default function AdminCustomStatuses() {
  return <AdminEntityPage config={customStatusesConfig} />;
}
