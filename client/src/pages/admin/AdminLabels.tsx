import { AdminEntityPage, type EntityConfig } from "@/components/AdminEntityPage";
import { LabelForm } from "@/components/admin/LabelForm";
import { Badge } from "@/components/ui/badge";

interface Label {
  id: number;
  name: string;
  color: string;
  projectId: number;
}

const labelsConfig: EntityConfig<Label> = {
  entityName: "Label",
  entityNamePlural: "Labels",
  apiPath: "/api/labels",
  description: "Gérez les labels pour organiser vos tâches",
  columns: [
    {
      key: "id",
      label: "ID",
    },
    {
      key: "name",
      label: "Nom",
      render: (label) => (
        <Badge style={{ backgroundColor: label.color, color: "white" }}>
          {label.name}
        </Badge>
      ),
    },
    {
      key: "projectId",
      label: "Projet",
      render: (label) => `Projet #${label.projectId}`,
    },
  ],
  FormComponent: LabelForm,
  getItemId: (label) => label.id.toString(),
};

export default function AdminLabels() {
  return <AdminEntityPage config={labelsConfig} />;
}
