import { AdminEntityPage, type EntityConfig } from "@/components/AdminEntityPage";
import { UserForm } from "@/components/admin/UserForm";
import { Badge } from "@/components/ui/badge";

interface User {
  id: string;
  username: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  role: "admin" | "collaborator" | "client";
  createdAt: Date | null;
  updatedAt: Date | null;
}

const usersConfig: EntityConfig<User> = {
  entityName: "Utilisateur",
  entityNamePlural: "Utilisateurs",
  apiPath: "/api/team/users",
  description: "Gérez tous les utilisateurs de la plateforme",
  columns: [
    {
      key: "id",
      label: "ID",
      render: (user) => user.id.substring(0, 8) + "...",
    },
    {
      key: "username",
      label: "Nom d'utilisateur",
    },
    {
      key: "firstName",
      label: "Prénom",
      render: (user) => user.firstName || "-",
    },
    {
      key: "lastName",
      label: "Nom",
      render: (user) => user.lastName || "-",
    },
    {
      key: "email",
      label: "Email",
      render: (user) => user.email || "-",
    },
    {
      key: "role",
      label: "Rôle",
      render: (user) => {
        const variants: Record<string, "default" | "secondary" | "outline"> = {
          admin: "default",
          collaborator: "secondary",
          client: "outline",
        };
        const labels: Record<string, string> = {
          admin: "Admin",
          collaborator: "Collaborateur",
          client: "Client",
        };
        return <Badge variant={variants[user.role]}>{labels[user.role]}</Badge>;
      },
    },
  ],
  FormComponent: UserForm,
  getItemId: (user) => user.id,
};

export default function AdminUsers() {
  return <AdminEntityPage config={usersConfig} />;
}
