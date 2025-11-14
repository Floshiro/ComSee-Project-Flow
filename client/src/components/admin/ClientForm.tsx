import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { insertClientSchema, type InsertClient, type Client } from "@shared/schema";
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

interface ClientFormProps {
  item?: Client;
  onClose: () => void;
  onSuccess: () => void;
}

export function ClientForm({ item, onClose, onSuccess }: ClientFormProps) {
  const { toast } = useToast();
  const isEditing = !!item;

  const form = useForm<InsertClient>({
    resolver: zodResolver(insertClientSchema),
    defaultValues: {
      name: item?.name || "",
      email: item?.email || "",
      phone: item?.phone || "",
      company: item?.company || "",
      address: item?.address || "",
      status: item?.status || "active",
      notes: item?.notes || "",
      seoContext: item?.seoContext || "",
      reportContent: item?.reportContent || "",
      additionalInfo: item?.additionalInfo || "",
      ownerId: "admin-user",
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: InsertClient) => {
      if (isEditing) {
        return await apiRequest("PATCH", `/api/clients/${item.id}`, data);
      } else {
        return await apiRequest("POST", "/api/clients", data);
      }
    },
    onSuccess: () => {
      toast({
        title: isEditing ? "Client modifié" : "Client créé",
        description: `Le client a été ${isEditing ? "modifié" : "créé"} avec succès.`,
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

  const onSubmit = (data: InsertClient) => {
    console.log("Form submitted with data:", data);
    console.log("Form errors:", form.formState.errors);
    mutation.mutate(data);
  };

  // Log validation errors when they occur
  if (Object.keys(form.formState.errors).length > 0) {
    console.log("Form validation errors:", form.formState.errors);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {/* Hidden field for ownerId */}
        <input type="hidden" {...form.register("ownerId")} />
        
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nom du client</FormLabel>
              <FormControl>
                <Input placeholder="Nom" {...field} data-testid="input-client-name" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    placeholder="email@example.com"
                    {...field}
                    value={field.value || ""}
                    data-testid="input-client-email"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Téléphone</FormLabel>
                <FormControl>
                  <Input
                    placeholder="+33 6 12 34 56 78"
                    {...field}
                    value={field.value || ""}
                    data-testid="input-client-phone"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="company"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Entreprise</FormLabel>
                <FormControl>
                  <Input
                    placeholder="Nom de l'entreprise"
                    {...field}
                    value={field.value || ""}
                    data-testid="input-client-company"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Statut</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger data-testid="select-client-status">
                      <SelectValue placeholder="Sélectionner un statut" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="active" data-testid="option-status-active">Actif</SelectItem>
                    <SelectItem value="inactive" data-testid="option-status-inactive">Inactif</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="address"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Adresse</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Adresse complète"
                  {...field}
                  value={field.value || ""}
                  data-testid="input-client-address"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notes</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Notes internes"
                  {...field}
                  value={field.value || ""}
                  data-testid="input-client-notes"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="seoContext"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Contexte SEO</FormLabel>
              <FormDescription>Informations pour la génération de contenu SEO</FormDescription>
              <FormControl>
                <Textarea
                  placeholder="Contexte pour le SEO..."
                  {...field}
                  value={field.value || ""}
                  data-testid="input-client-seo-context"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="reportContent"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Compte rendu</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Compte rendu..."
                  {...field}
                  value={field.value || ""}
                  data-testid="input-client-report"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="additionalInfo"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Informations complémentaires</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Informations complémentaires..."
                  {...field}
                  value={field.value || ""}
                  data-testid="input-client-additional-info"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel-client">
            Annuler
          </Button>
          <Button type="submit" disabled={mutation.isPending} data-testid="button-submit-client">
            {mutation.isPending ? "Enregistrement..." : isEditing ? "Modifier" : "Créer"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
