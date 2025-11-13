import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { type InsertTask, type Project, type User, type Client } from "@shared/schema";
import { z } from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

interface List {
  id: number;
  name: string;
  projectId: number;
}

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

interface TaskFormProps {
  item?: Task;
  onClose: () => void;
  onSuccess: () => void;
}

const taskFormSchema = z.object({
  title: z.string().min(1, "Le titre est requis"),
  description: z.string().optional(),
  status: z.string(),
  priority: z.string(),
  assigneeId: z.string().optional().nullable(),
  projectId: z.number(),
  listId: z.number().optional().nullable(),
  parentTaskId: z.number().optional().nullable(),
  position: z.number(),
  clientId: z.number().optional().nullable(),
  startDate: z.string().optional(),
  duration: z.number().optional().nullable(),
  dueDate: z.string().optional(),
  deadline: z.string().optional(),
  completed: z.boolean().optional(),
});

type TaskFormData = z.infer<typeof taskFormSchema>;

export function TaskForm({ item, onClose, onSuccess }: TaskFormProps) {
  const { toast } = useToast();
  const isEditing = !!item;

  const { data: projects, isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const { data: lists, isLoading: listsLoading } = useQuery<List[]>({
    queryKey: ["/api/lists"],
  });

  const { data: users, isLoading: usersLoading } = useQuery<User[]>({
    queryKey: ["/api/team/users"],
  });

  const { data: clients, isLoading: clientsLoading } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const form = useForm<TaskFormData>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: item?.title || "",
      description: item?.description || "",
      status: item?.status || "todo",
      priority: item?.priority || "medium",
      assigneeId: item?.assigneeId || undefined,
      projectId: item?.projectId || undefined,
      listId: item?.listId || undefined,
      parentTaskId: item?.parentTaskId || undefined,
      position: item?.position || 0,
      clientId: item?.clientId || undefined,
      startDate: item?.startDate ? item.startDate.toISOString().split('T')[0] : undefined,
      duration: item?.duration || undefined,
      dueDate: item?.dueDate ? item.dueDate.toISOString().split('T')[0] : undefined,
      deadline: item?.deadline ? item.deadline.toISOString().split('T')[0] : undefined,
      completed: item?.completed || false,
    },
  });

  const selectedProjectId = form.watch("projectId");
  const filteredLists = lists?.filter((list: List) => list.projectId === selectedProjectId) || [];

  const mutation = useMutation({
    mutationFn: async (data: TaskFormData) => {
      if (isEditing) {
        return await apiRequest("PUT", `/api/tasks/${item.id}`, data);
      } else {
        return await apiRequest("POST", "/api/tasks", data);
      }
    },
    onSuccess: () => {
      toast({
        title: isEditing ? "Tâche modifiée" : "Tâche créée",
        description: `La tâche a été ${isEditing ? "modifiée" : "créée"} avec succès.`,
      });
      onSuccess();
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message || "Une erreur est survenue.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: TaskFormData) => {
    if (projectsLoading || listsLoading || usersLoading || clientsLoading) {
      toast({
        title: "Chargement",
        description: "Veuillez patienter, chargement des données...",
        variant: "destructive",
      });
      return;
    }

    if (!data.projectId) {
      toast({
        title: "Erreur de validation",
        description: "Vous devez sélectionner un projet.",
        variant: "destructive",
      });
      return;
    }

    const payload: any = {
      title: data.title,
      description: data.description || null,
      status: data.status,
      priority: data.priority,
      assigneeId: data.assigneeId === "none" || !data.assigneeId ? null : data.assigneeId,
      projectId: data.projectId,
      listId: !data.listId || data.listId === 0 ? null : data.listId,
      clientId: !data.clientId || data.clientId === 0 ? null : data.clientId,
      parentTaskId: !data.parentTaskId || data.parentTaskId === 0 ? null : data.parentTaskId,
      position: data.position,
      duration: data.duration || null,
      completed: data.completed || false,
      startDate: data.startDate && data.startDate.trim() !== "" ? data.startDate : null,
      dueDate: data.dueDate && data.dueDate.trim() !== "" ? data.dueDate : null,
      deadline: data.deadline && data.deadline.trim() !== "" ? data.deadline : null,
    };

    mutation.mutate(payload);
  };

  const isLoading = projectsLoading || listsLoading || usersLoading || clientsLoading;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Titre</FormLabel>
              <FormControl>
                <Input
                  placeholder="Titre de la tâche"
                  {...field}
                  data-testid="input-task-title"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Description de la tâche..."
                  {...field}
                  value={field.value || ""}
                  data-testid="input-task-description"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="projectId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Projet *</FormLabel>
                <Select
                  onValueChange={(value) => field.onChange(parseInt(value))}
                  defaultValue={field.value?.toString()}
                >
                  <FormControl>
                    <SelectTrigger data-testid="select-task-project">
                      <SelectValue placeholder="Sélectionner un projet" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {projects?.map((project: Project) => (
                      <SelectItem
                        key={project.id}
                        value={project.id.toString()}
                        data-testid={`option-project-${project.id}`}
                      >
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="listId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Liste</FormLabel>
                <Select
                  onValueChange={(value) => field.onChange(value === "0" ? undefined : parseInt(value))}
                  defaultValue={field.value?.toString() || "0"}
                >
                  <FormControl>
                    <SelectTrigger data-testid="select-task-list">
                      <SelectValue placeholder="Aucune liste" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="0" data-testid="option-list-none">
                      Aucune liste
                    </SelectItem>
                    {filteredLists.map((list: List) => (
                      <SelectItem
                        key={list.id}
                        value={list.id.toString()}
                        data-testid={`option-list-${list.id}`}
                      >
                        {list.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Statut</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger data-testid="select-task-status">
                      <SelectValue placeholder="Sélectionner un statut" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="todo" data-testid="option-status-todo">
                      À faire
                    </SelectItem>
                    <SelectItem value="in_progress" data-testid="option-status-inprogress">
                      En cours
                    </SelectItem>
                    <SelectItem value="review" data-testid="option-status-review">
                      En révision
                    </SelectItem>
                    <SelectItem value="done" data-testid="option-status-done">
                      Terminé
                    </SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="priority"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Priorité</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger data-testid="select-task-priority">
                      <SelectValue placeholder="Sélectionner une priorité" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="low" data-testid="option-priority-low">
                      Basse
                    </SelectItem>
                    <SelectItem value="medium" data-testid="option-priority-medium">
                      Moyenne
                    </SelectItem>
                    <SelectItem value="high" data-testid="option-priority-high">
                      Haute
                    </SelectItem>
                    <SelectItem value="urgent" data-testid="option-priority-urgent">
                      Urgente
                    </SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="assigneeId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Assigné à</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value || "none"}
                >
                  <FormControl>
                    <SelectTrigger data-testid="select-task-assignee">
                      <SelectValue placeholder="Non assigné" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="none" data-testid="option-assignee-none">
                      Non assigné
                    </SelectItem>
                    {users?.map((user: User) => (
                      <SelectItem
                        key={user.id}
                        value={user.id}
                        data-testid={`option-assignee-${user.id}`}
                      >
                        {user.firstName && user.lastName
                          ? `${user.firstName} ${user.lastName}`
                          : user.username}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="clientId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Client</FormLabel>
                <Select
                  onValueChange={(value) => field.onChange(value === "0" ? undefined : parseInt(value))}
                  defaultValue={field.value?.toString() || "0"}
                >
                  <FormControl>
                    <SelectTrigger data-testid="select-task-client">
                      <SelectValue placeholder="Aucun client" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="0" data-testid="option-client-none">
                      Aucun client
                    </SelectItem>
                    {clients?.map((client: Client) => (
                      <SelectItem
                        key={client.id}
                        value={client.id.toString()}
                        data-testid={`option-client-${client.id}`}
                      >
                        {client.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Date de début</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    {...field}
                    value={field.value || ""}
                    data-testid="input-task-startdate"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="deadline"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Deadline</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    {...field}
                    value={field.value || ""}
                    data-testid="input-task-deadline"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="duration"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Durée (heures)</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  placeholder="0"
                  {...field}
                  value={field.value || ""}
                  onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)}
                  data-testid="input-task-duration"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel-task">
            Annuler
          </Button>
          <Button
            type="submit"
            disabled={mutation.isPending || isLoading}
            data-testid="button-submit-task"
          >
            {isLoading
              ? "Chargement..."
              : mutation.isPending
              ? "Enregistrement..."
              : isEditing
              ? "Modifier"
              : "Créer"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
