import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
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
import { Checkbox } from "@/components/ui/checkbox";

interface Product {
  id: number;
  name: string;
  description: string | null;
  category: string | null;
  productionTime: number | null;
  productionTimeUnit: string | null;
  isRecurring: boolean;
  status: string;
}

interface ProductFormProps {
  item?: Product;
  onClose: () => void;
  onSuccess: () => void;
}

const productFormSchema = z.object({
  name: z.string().min(1, "Le nom est requis"),
  description: z.string().optional(),
  category: z.string().optional(),
  productionTime: z.number().optional(),
  productionTimeUnit: z.string().optional(),
  isRecurring: z.boolean(),
  status: z.string(),
});

type ProductFormData = z.infer<typeof productFormSchema>;

export function ProductForm({ item, onClose, onSuccess }: ProductFormProps) {
  const { toast } = useToast();
  const isEditing = !!item;

  const form = useForm<ProductFormData>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: item?.name || "",
      description: item?.description || "",
      category: item?.category || "",
      productionTime: item?.productionTime || undefined,
      productionTimeUnit: item?.productionTimeUnit || "hours",
      isRecurring: item?.isRecurring || false,
      status: item?.status || "active",
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: ProductFormData) => {
      if (isEditing) {
        return await apiRequest("PUT", `/api/products/${item.id}`, data);
      } else {
        return await apiRequest("POST", "/api/products", data);
      }
    },
    onSuccess: () => {
      toast({
        title: isEditing ? "Produit modifié" : "Produit créé",
        description: `Le produit a été ${isEditing ? "modifié" : "créé"} avec succès.`,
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

  const onSubmit = (data: ProductFormData) => {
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
                  placeholder="Nom du produit"
                  {...field}
                  data-testid="input-product-name"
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
                  placeholder="Description du produit..."
                  {...field}
                  value={field.value || ""}
                  data-testid="input-product-description"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="category"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Catégorie</FormLabel>
              <FormControl>
                <Input
                  placeholder="Catégorie"
                  {...field}
                  value={field.value || ""}
                  data-testid="input-product-category"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="productionTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Temps de production</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    placeholder="0"
                    {...field}
                    value={field.value || ""}
                    onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)}
                    data-testid="input-product-time"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="productionTimeUnit"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Unité</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger data-testid="select-product-unit">
                      <SelectValue placeholder="Sélectionner une unité" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="minutes" data-testid="option-unit-minutes">
                      Minutes
                    </SelectItem>
                    <SelectItem value="hours" data-testid="option-unit-hours">
                      Heures
                    </SelectItem>
                    <SelectItem value="days" data-testid="option-unit-days">
                      Jours
                    </SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="isRecurring"
          render={({ field }) => (
            <FormItem className="flex flex-row items-start space-x-3 space-y-0">
              <FormControl>
                <Checkbox
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  data-testid="checkbox-product-recurring"
                />
              </FormControl>
              <div className="space-y-1 leading-none">
                <FormLabel>Produit récurrent (mensuel)</FormLabel>
              </div>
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
                  <SelectTrigger data-testid="select-product-status">
                    <SelectValue placeholder="Sélectionner un statut" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="active" data-testid="option-status-active">
                    Actif
                  </SelectItem>
                  <SelectItem value="inactive" data-testid="option-status-inactive">
                    Inactif
                  </SelectItem>
                  <SelectItem value="discontinued" data-testid="option-status-discontinued">
                    Discontinué
                  </SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel-product">
            Annuler
          </Button>
          <Button type="submit" disabled={mutation.isPending} data-testid="button-submit-product">
            {mutation.isPending ? "Enregistrement..." : isEditing ? "Modifier" : "Créer"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
