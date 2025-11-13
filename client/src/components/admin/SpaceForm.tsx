import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { insertSpaceSchema, type InsertSpace, type Space } from "@shared/schema";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

interface SpaceFormProps {
  item?: Space;
  onClose: () => void;
  onSuccess: () => void;
}

export function SpaceForm({ item, onClose, onSuccess }: SpaceFormProps) {
  const { toast } = useToast();
  const isEditing = !!item;

  const form = useForm<InsertSpace>({
    resolver: zodResolver(insertSpaceSchema),
    defaultValues: {
      name: item?.name || "",
      description: item?.description || "",
      color: item?.color || "#6366F1",
      ownerId: "admin-user",
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: InsertSpace) => {
      if (isEditing) {
        return await apiRequest("PUT", `/api/spaces/${item.id}`, data);
      } else {
        return await apiRequest("POST", "/api/spaces", data);
      }
    },
    onSuccess: () => {
      toast({
        title: isEditing ? "Espace modifié" : "Espace créé",
        description: `L'espace a été ${isEditing ? "modifié" : "créé"} avec succès.`,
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

  const onSubmit = (data: InsertSpace) => {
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
              <FormLabel>Nom de l'espace</FormLabel>
              <FormControl>
                <Input placeholder="Mon espace" {...field} data-testid="input-space-name" />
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
                  placeholder="Description de l'espace"
                  {...field}
                  value={field.value || ""}
                  data-testid="input-space-description"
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
                <div className="flex gap-2 items-center">
                  <Input type="color" {...field} className="w-20 h-10" data-testid="input-space-color" />
                  <Input value={field.value} onChange={field.onChange} data-testid="input-space-color-hex" />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel-space">
            Annuler
          </Button>
          <Button type="submit" disabled={mutation.isPending} data-testid="button-submit-space">
            {mutation.isPending ? "Enregistrement..." : isEditing ? "Modifier" : "Créer"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
