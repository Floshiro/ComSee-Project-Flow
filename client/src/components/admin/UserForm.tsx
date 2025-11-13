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
  FormDescription,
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

interface User {
  id: string;
  username: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  role: "admin" | "collaborator" | "client";
  createdAt: Date | null;
  updatedAt: Date | null;
}

interface UserFormProps {
  item?: User;
  onClose: () => void;
  onSuccess: () => void;
}

const userFormSchema = z.object({
  username: z.string().min(3, "Le nom d'utilisateur doit contenir au moins 3 caractères"),
  email: z.string().email("Email invalide").optional().or(z.literal("")),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  role: z.enum(["admin", "collaborator", "client"]),
  password: z.string().min(6, "Le mot de passe doit contenir au moins 6 caractères").or(z.literal("")).optional(),
});

type UserFormData = z.infer<typeof userFormSchema>;

export function UserForm({ item, onClose, onSuccess }: UserFormProps) {
  const { toast } = useToast();
  const isEditing = !!item;

  const form = useForm<UserFormData>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      username: item?.username || "",
      email: item?.email || "",
      firstName: item?.firstName || "",
      lastName: item?.lastName || "",
      role: item?.role || "collaborator",
      password: "",
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: UserFormData) => {
      if (isEditing) {
        return await apiRequest("PATCH", `/api/team/users/${item.id}`, data);
      } else {
        return await apiRequest("POST", "/api/team/users", data);
      }
    },
    onSuccess: () => {
      toast({
        title: isEditing ? "Utilisateur modifié" : "Utilisateur créé",
        description: `L'utilisateur a été ${isEditing ? "modifié" : "créé"} avec succès.`,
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

  const onSubmit = (data: UserFormData) => {
    const cleanedData = {
      ...data,
      email: data.email === "" ? undefined : data.email,
      password: data.password && data.password.trim() !== "" ? data.password : undefined,
    };
    mutation.mutate(cleanedData);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="username"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nom d'utilisateur</FormLabel>
              <FormControl>
                <Input
                  placeholder="johndoe"
                  {...field}
                  disabled={isEditing}
                  data-testid="input-user-username"
                />
              </FormControl>
              {isEditing && (
                <FormDescription>Le nom d'utilisateur ne peut pas être modifié</FormDescription>
              )}
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="firstName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Prénom</FormLabel>
                <FormControl>
                  <Input
                    placeholder="John"
                    {...field}
                    value={field.value || ""}
                    data-testid="input-user-firstname"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="lastName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Nom</FormLabel>
                <FormControl>
                  <Input
                    placeholder="Doe"
                    {...field}
                    value={field.value || ""}
                    data-testid="input-user-lastname"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  placeholder="john@example.com"
                  {...field}
                  value={field.value || ""}
                  data-testid="input-user-email"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="role"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Rôle</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger data-testid="select-user-role">
                    <SelectValue placeholder="Sélectionner un rôle" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="admin" data-testid="option-role-admin">
                    Administrateur
                  </SelectItem>
                  <SelectItem value="collaborator" data-testid="option-role-collaborator">
                    Collaborateur
                  </SelectItem>
                  <SelectItem value="client" data-testid="option-role-client">
                    Client
                  </SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {!isEditing && (
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Mot de passe</FormLabel>
                <FormControl>
                  <Input
                    type="password"
                    placeholder="••••••"
                    {...field}
                    data-testid="input-user-password"
                  />
                </FormControl>
                <FormDescription>Minimum 6 caractères</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel-user">
            Annuler
          </Button>
          <Button type="submit" disabled={mutation.isPending} data-testid="button-submit-user">
            {mutation.isPending ? "Enregistrement..." : isEditing ? "Modifier" : "Créer"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
