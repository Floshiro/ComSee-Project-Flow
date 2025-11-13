import { AdminEntityPage, type EntityConfig } from "@/components/AdminEntityPage";
import { ProjectForm } from "@/components/admin/ProjectForm";
import { type Project } from "@shared/schema";
import { Badge } from "@/components/ui/badge";

const projectsConfig: EntityConfig<Project> = {
  entityName: "Projet",
  entityNamePlural: "Projets",
  apiPath: "/api/projects",
  description: "Gérez tous les projets de la plateforme",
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
      render: (project) => project.description || "-",
    },
    {
      key: "spaceId",
      label: "Espace ID",
    },
    {
      key: "clientId",
      label: "Client ID",
      render: (project) => project.clientId || "-",
    },
    {
      key: "status",
      label: "Statut",
      render: (project) => {
        const variants: Record<string, "default" | "secondary" | "outline"> = {
          active: "default",
          archived: "secondary",
          completed: "outline",
        };
        return (
          <Badge variant={variants[project.status] || "default"}>
            {project.status === "active" ? "Actif" : project.status === "archived" ? "Archivé" : "Terminé"}
          </Badge>
        );
      },
    },
    {
      key: "color",
      label: "Couleur",
      render: (project) => (
        <div className="flex items-center gap-2">
          <div
            className="w-6 h-6 rounded border"
            style={{ backgroundColor: project.color }}
          />
          <span className="text-sm text-muted-foreground">{project.color}</span>
        </div>
      ),
    },
  ],
  FormComponent: ProjectForm,
  getItemId: (project) => project.id,
};

export default function AdminProjects() {
  return <AdminEntityPage config={projectsConfig} />;
}
