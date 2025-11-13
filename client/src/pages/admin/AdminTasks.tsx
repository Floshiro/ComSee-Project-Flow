import { AdminEntityPage, type EntityConfig } from "@/components/AdminEntityPage";
import { TaskForm } from "@/components/admin/TaskForm";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface Task {
  id: number;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  assigneeId: string | null;
  projectId: number;
  listId: number | null;
  parentTaskId: number | null;
  position: number;
  clientId: number | null;
  startDate: Date | null;
  duration: number | null;
  dueDate: Date | null;
  deadline: Date | null;
  completed: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

const tasksConfig: EntityConfig<Task> = {
  entityName: "Tâche",
  entityNamePlural: "Tâches",
  apiPath: "/api/tasks",
  description: "Gérez toutes les tâches de la plateforme",
  columns: [
    {
      key: "id",
      label: "ID",
    },
    {
      key: "title",
      label: "Titre",
    },
    {
      key: "projectId",
      label: "Projet ID",
    },
    {
      key: "status",
      label: "Statut",
      render: (task) => {
        const variants: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
          todo: "outline",
          in_progress: "default",
          review: "secondary",
          done: "default",
        };
        const labels: Record<string, string> = {
          todo: "À faire",
          in_progress: "En cours",
          review: "En révision",
          done: "Terminé",
        };
        return <Badge variant={variants[task.status]}>{labels[task.status]}</Badge>;
      },
    },
    {
      key: "priority",
      label: "Priorité",
      render: (task) => {
        const variants: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
          low: "outline",
          medium: "secondary",
          high: "default",
          urgent: "destructive",
        };
        const labels: Record<string, string> = {
          low: "Basse",
          medium: "Moyenne",
          high: "Haute",
          urgent: "Urgente",
        };
        return <Badge variant={variants[task.priority]}>{labels[task.priority]}</Badge>;
      },
    },
    {
      key: "assigneeId",
      label: "Assigné à",
      render: (task) => task.assigneeId ? task.assigneeId.substring(0, 8) + "..." : "-",
    },
    {
      key: "deadline",
      label: "Deadline",
      render: (task) => {
        if (!task.deadline) return "-";
        return format(new Date(task.deadline), "dd MMM yyyy", { locale: fr });
      },
    },
  ],
  FormComponent: TaskForm,
  getItemId: (task) => task.id.toString(),
};

export default function AdminTasks() {
  return <AdminEntityPage config={tasksConfig} />;
}
