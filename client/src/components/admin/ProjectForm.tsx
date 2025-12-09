import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { insertProjectSchema, type InsertProject, type Project, type Space, type Client, type User } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

interface ProjectFormProps {
  item?: Project;
  onClose: () => void;
  onSuccess: () => void;
}

export function ProjectForm({ item, onClose, onSuccess }: ProjectFormProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const isEditing = !!item;

  const { data: spaces, isLoading: spacesLoading } = useQuery<Space[]>({
    queryKey: ["/api/spaces"],
  });

  const { data: clients, isLoading: clientsLoading } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: teamMembers, isLoading: teamLoading } = useQuery<User[]>({
    queryKey: ["/api/team/members"],
  });

  const form = useForm<InsertProject>({
    resolver: zodResolver(insertProjectSchema),
    defaultValues: {
      name: item?.name || "",
      description: item?.description || "",
      color: item?.color || "#6366F1",
      status: item?.status || "active",
      ownerId: user?.id || "admin-user",
      spaceId: item?.spaceId || undefined,
      clientId: item?.clientId || undefined,
      projectManagerId: item?.projectManagerId || undefined,
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: InsertProject) => {
      if (isEditing) {
        return await apiRequest("PUT", `/api/projects/${item.id}`, data);
      } else {
        return await apiRequest("POST", "/api/projects", data);
      }
    },
    onSuccess: () => {
      toast({
        title: isEditing ? "Projet modifié" : "Projet créé",
        description: `Le projet a été ${isEditing ? "modifié" : "créé"} avec succès.`,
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

  const onSubmit = (data: InsertProject) => {
    if (spacesLoading || clientsLoading || teamLoading) {
      toast({
        title: "Chargement",
        description: "Veuillez patienter, chargement des données...",
        variant: "destructive",
      });
      return;
    }
    
    if (!data.spaceId) {
      toast({
        title: "Erreur de validation",
        description: "Vous devez sélectionner un espace.",
        variant: "destructive",
      });
      return;
    }

    if (!user?.id && !isEditing) {
      toast({
        title: "Erreur d'authentification",
        description: "Impossible de créer un projet sans utilisateur authentifié.",
        variant: "destructive",
      });
      return;
    }

    const payload = {
      ...data,
      ownerId: isEditing ? (item.ownerId || user?.id || "admin-user") : (user?.id || "admin-user"),
    };

    mutation.mutate(payload);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nom du projet</FormLabel>
              <FormControl>
                <Input placeholder="Mon projet" {...field} data-testid="input-project-name" />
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
                  placeholder="Description du projet"
                  {...field}
                  value={field.value || ""}
                  data-testid="input-project-description"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="spaceId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Espace</FormLabel>
                <Select
                  onValueChange={(value) => field.onChange(parseInt(value))}
                  defaultValue={field.value?.toString()}
                >
                  <FormControl>
                    <SelectTrigger data-testid="select-project-space">
                      <SelectValue placeholder="Sélectionner un espace" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {spaces?.map((space) => (
                      <SelectItem
                        key={space.id}
                        value={space.id.toString()}
                        data-testid={`option-space-${space.id}`}
                      >
                        {space.name}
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
                <FormLabel>Client (optionnel)</FormLabel>
                <Select
                  onValueChange={(value) => field.onChange(value === "none" ? undefined : parseInt(value))}
                  defaultValue={field.value?.toString() || "none"}
                >
                  <FormControl>
                    <SelectTrigger data-testid="select-project-client">
                      <SelectValue placeholder="Sélectionner un client" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="none" data-testid="option-client-none">
                      Aucun client
                    </SelectItem>
                    {clients?.map((client) => (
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

        <FormField
          control={form.control}
          name="projectManagerId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Chef de projet</FormLabel>
              <Select
                onValueChange={(value) => field.onChange(value === "none" ? undefined : value)}
                defaultValue={field.value || "none"}
              >
                <FormControl>
                  <SelectTrigger data-testid="select-project-manager">
                    <SelectValue placeholder="Sélectionner un chef de projet" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="none" data-testid="option-manager-none">
                    Aucun chef de projet
                  </SelectItem>
                  {teamMembers?.map((member) => (
                    <SelectItem
                      key={member.id}
                      value={member.id}
                      data-testid={`option-manager-${member.id}`}
                    >
                      {member.firstName && member.lastName
                        ? `${member.firstName} ${member.lastName}`
                        : member.username}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormDescription>
                Le chef de projet sera responsable de la gestion du projet
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Statut</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger data-testid="select-project-status">
                      <SelectValue placeholder="Sélectionner un statut" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="active" data-testid="option-status-active">Actif</SelectItem>
                    <SelectItem value="archived" data-testid="option-status-archived">Archivé</SelectItem>
                    <SelectItem value="completed" data-testid="option-status-completed">Terminé</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="color"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Couleur</FormLabel>
                <FormControl>
                  <div className="flex gap-2 items-center">
                    <Input type="color" {...field} className="w-20 h-10" data-testid="input-project-color" />
                    <Input value={field.value} onChange={field.onChange} data-testid="input-project-color-hex" />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel-project">
            Annuler
          </Button>
          <Button
            type="submit"
            disabled={mutation.isPending || spacesLoading || clientsLoading || teamLoading}
            data-testid="button-submit-project"
          >
            {spacesLoading || clientsLoading || teamLoading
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
