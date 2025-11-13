import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { z } from "zod";
import type { Project } from "@shared/schema";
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

interface Label {
  id: number;
  name: string;
  color: string;
  projectId: number;
}

interface LabelFormProps {
  item?: Label;
  onClose: () => void;
  onSuccess: () => void;
}

const labelFormSchema = z.object({
  name: z.string().min(1, "Le nom est requis"),
  color: z.string(),
  projectId: z.number(),
});

type LabelFormData = z.infer<typeof labelFormSchema>;

export function LabelForm({ item, onClose, onSuccess }: LabelFormProps) {
  const { toast } = useToast();
  const isEditing = !!item;

  const { data: projects, isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const form = useForm<LabelFormData>({
    resolver: zodResolver(labelFormSchema),
    defaultValues: {
      name: item?.name || "",
      color: item?.color || "#6366F1",
      projectId: item?.projectId || undefined,
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: LabelFormData) => {
      if (isEditing) {
        return await apiRequest("PUT", `/api/labels/${item.id}`, data);
      } else {
        return await apiRequest("POST", "/api/labels", data);
      }
    },
    onSuccess: () => {
      toast({
        title: isEditing ? "Label modifié" : "Label créé",
        description: `Le label a été ${isEditing ? "modifié" : "créé"} avec succès.`,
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

  const onSubmit = (data: LabelFormData) => {
    if (projectsLoading) {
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

    mutation.mutate(data);
  };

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
                  placeholder="Nom du label"
                  {...field}
                  data-testid="input-label-name"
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
                    data-testid="input-label-color"
                  />
                  <Input
                    type="text"
                    {...field}
                    placeholder="#6366F1"
                    data-testid="input-label-color-hex"
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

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
                  <SelectTrigger data-testid="select-label-project">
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

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel-label">
            Annuler
          </Button>
          <Button
            type="submit"
            disabled={mutation.isPending || projectsLoading}
            data-testid="button-submit-label"
          >
            {projectsLoading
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
