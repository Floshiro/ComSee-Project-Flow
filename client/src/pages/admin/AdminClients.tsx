import { AdminEntityPage, type EntityConfig } from "@/components/AdminEntityPage";
import { ClientForm } from "@/components/admin/ClientForm";
import { type Client } from "@shared/schema";
import { Badge } from "@/components/ui/badge";

const clientsConfig: EntityConfig<Client> = {
  entityName: "Client",
  entityNamePlural: "Clients",
  apiPath: "/api/clients",
  description: "Gérez tous les clients de la plateforme",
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
      key: "email",
      label: "Email",
      render: (client) => client.email || "-",
    },
    {
      key: "company",
      label: "Entreprise",
      render: (client) => client.company || "-",
    },
    {
      key: "phone",
      label: "Téléphone",
      render: (client) => client.phone || "-",
    },
    {
      key: "status",
      label: "Statut",
      render: (client) => (
        <Badge variant={client.status === "active" ? "default" : "secondary"}>
          {client.status === "active" ? "Actif" : "Inactif"}
        </Badge>
      ),
    },
  ],
  FormComponent: ClientForm,
  getItemId: (client) => client.id,
};

export default function AdminClients() {
  return <AdminEntityPage config={clientsConfig} />;
}
