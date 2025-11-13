import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { insertEntitySchemaSchema, type EntitySchema } from "@shared/schema";
import { z } from "zod";

const formSchema = insertEntitySchemaSchema.extend({
  slug: z.string().min(1, "Le slug est requis").regex(/^[a-z0-9-]+$/, "Le slug doit contenir uniquement des lettres minuscules, chiffres et tirets"),
  description: z.string().optional().nullable(),
  icon: z.string().optional().nullable(),
  color: z.string().optional().nullable(),
});

type FormData = z.infer<typeof formSchema>;

interface EntitySchemaFormProps {
  item?: EntitySchema;
  onClose: () => void;
  onSuccess: () => void;
}

export function EntitySchemaForm({ item, onClose, onSuccess }: EntitySchemaFormProps) {
  const { toast } = useToast();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: item ? {
      ...item,
      description: item.description || "",
      icon: item.icon || "Box",
      color: item.color || "#6366F1",
    } : {
      name: "",
      slug: "",
      description: "",
      icon: "Box",
      color: "#6366F1",
      isActive: true,
      version: 1,
      createdBy: "",
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: FormData) => {
      if (item) {
        return await apiRequest("PATCH", `/api/dynamic/schemas/${item.id}`, data);
      } else {
        return await apiRequest("POST", "/api/dynamic/schemas", data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/dynamic/schemas"] });
      toast({
        title: "Succès",
        description: `Schéma d'entité ${item ? "modifié" : "créé"} avec succès.`,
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

  const onSubmit = (data: FormData) => {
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
                <Input {...field} placeholder="Facture" data-testid="input-name" />
              </FormControl>
              <FormDescription>Le nom affiché de l'entité (ex: "Facture", "Contrat")</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="slug"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Slug</FormLabel>
              <FormControl>
                <Input {...field} placeholder="facture" data-testid="input-slug" />
              </FormControl>
              <FormDescription>
                Identifiant unique (minuscules, chiffres et tirets uniquement)
              </FormDescription>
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
                  {...field}
                  value={field.value || ""}
                  placeholder="Description de l'entité"
                  data-testid="input-description"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="icon"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Icône</FormLabel>
                <FormControl>
                  <Input {...field} value={field.value || ""} placeholder="Box" data-testid="input-icon" />
                </FormControl>
                <FormDescription>Nom de l'icône Lucide</FormDescription>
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
                  <Input {...field} value={field.value || "#6366F1"} type="color" data-testid="input-color" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <FormLabel className="text-base">Actif</FormLabel>
                <FormDescription>
                  Désactiver ce schéma le rendra invisible dans l'application
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  data-testid="switch-is-active"
                />
              </FormControl>
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={mutation.isPending}
            data-testid="button-cancel"
          >
            Annuler
          </Button>
          <Button type="submit" disabled={mutation.isPending} data-testid="button-submit">
            {mutation.isPending ? "Enregistrement..." : item ? "Modifier" : "Créer"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
