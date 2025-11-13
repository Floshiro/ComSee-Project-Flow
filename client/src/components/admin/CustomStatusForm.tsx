import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { z } from "zod";
import type { Space, Project } from "@shared/schema";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Checkbox } from "@/components/ui/checkbox";

interface CustomStatus {
  id: number;
  name: string;
  color: string;
  position: number;
  isDefault: boolean;
  spaceId: number | null;
  projectId: number | null;
}

interface CustomStatusFormProps {
  item?: CustomStatus;
  onClose: () => void;
  onSuccess: () => void;
}

const customStatusFormSchema = z.object({
  name: z.string().min(1, "Le nom est requis"),
  color: z.string(),
  position: z.number(),
  isDefault: z.boolean(),
  scope: z.enum(["space", "project", "none"]),
  spaceId: z.number().optional(),
  projectId: z.number().optional(),
});

type CustomStatusFormData = z.infer<typeof customStatusFormSchema>;

export function CustomStatusForm({ item, onClose, onSuccess }: CustomStatusFormProps) {
  const { toast } = useToast();
  const isEditing = !!item;

  const { data: spaces, isLoading: spacesLoading } = useQuery<Space[]>({
    queryKey: ["/api/spaces"],
  });

  const { data: projects, isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const form = useForm<CustomStatusFormData>({
    resolver: zodResolver(customStatusFormSchema),
    defaultValues: {
      name: item?.name || "",
      color: item?.color || "#6366F1",
      position: item?.position || 0,
      isDefault: item?.isDefault || false,
      scope: item?.spaceId ? "space" : item?.projectId ? "project" : "none",
      spaceId: item?.spaceId || undefined,
      projectId: item?.projectId || undefined,
    },
  });

  const scopeValue = form.watch("scope");

  const mutation = useMutation({
    mutationFn: async (data: CustomStatusFormData) => {
      const payload = {
        name: data.name,
        color: data.color,
        position: data.position,
        isDefault: data.isDefault,
        spaceId: data.scope === "space" ? data.spaceId : null,
        projectId: data.scope === "project" ? data.projectId : null,
      };

      if (isEditing) {
        return await apiRequest("PUT", `/api/custom-statuses/${item.id}`, payload);
      } else {
        return await apiRequest("POST", "/api/custom-statuses", payload);
      }
    },
    onSuccess: () => {
      toast({
        title: isEditing ? "Statut modifié" : "Statut créé",
        description: `Le statut a été ${isEditing ? "modifié" : "créé"} avec succès.`,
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

  const onSubmit = (data: CustomStatusFormData) => {
    if (spacesLoading || projectsLoading) {
      toast({
        title: "Chargement",
        description: "Veuillez patienter, chargement des données...",
        variant: "destructive",
      });
      return;
    }

    if (data.scope === "space" && !data.spaceId) {
      toast({
        title: "Erreur de validation",
        description: "Vous devez sélectionner un espace.",
        variant: "destructive",
      });
      return;
    }

    if (data.scope === "project" && !data.projectId) {
      toast({
        title: "Erreur de validation",
        description: "Vous devez sélectionner un projet.",
        variant: "destructive",
      });
      return;
    }

    mutation.mutate(data);
  };

  const isLoading = spacesLoading || projectsLoading;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nom</FormLabel>
              <FormControl>
                <Input
                  placeholder="Nom du statut"
                  {...field}
                  data-testid="input-status-name"
                />
              </FormControl>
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
                <div className="flex gap-2">
                  <Input
                    type="color"
                    {...field}
                    className="w-20 h-10"
                    data-testid="input-status-color"
                  />
                  <Input
                    type="text"
                    {...field}
                    placeholder="#6366F1"
                    data-testid="input-status-color-hex"
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="position"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Position</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  placeholder="0"
                  {...field}
                  onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                  data-testid="input-status-position"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="isDefault"
          render={({ field }) => (
            <FormItem className="flex flex-row items-start space-x-3 space-y-0">
              <FormControl>
                <Checkbox
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  data-testid="checkbox-status-default"
                />
              </FormControl>
              <div className="space-y-1 leading-none">
                <FormLabel>Statut par défaut</FormLabel>
              </div>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="scope"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Portée</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger data-testid="select-status-scope">
                    <SelectValue placeholder="Sélectionner une portée" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="none" data-testid="option-scope-none">
                    Global
                  </SelectItem>
                  <SelectItem value="space" data-testid="option-scope-space">
                    Espace spécifique
                  </SelectItem>
                  <SelectItem value="project" data-testid="option-scope-project">
                    Projet spécifique
                  </SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {scopeValue === "space" && (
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
                    <SelectTrigger data-testid="select-status-space">
                      <SelectValue placeholder="Sélectionner un espace" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {spaces?.map((space: Space) => (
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
        )}

        {scopeValue === "project" && (
          <FormField
            control={form.control}
            name="projectId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Projet</FormLabel>
                <Select
                  onValueChange={(value) => field.onChange(parseInt(value))}
                  defaultValue={field.value?.toString()}
                >
                  <FormControl>
                    <SelectTrigger data-testid="select-status-project">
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
        )}

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel-status">
            Annuler
          </Button>
          <Button
            type="submit"
            disabled={mutation.isPending || isLoading}
            data-testid="button-submit-status"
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
