import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { insertSpaceSchema, type InsertSpace, type Space } from "@shared/schema";

interface SpaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSpaceCreated?: (space: any) => void;
  space?: any; // Pour l'édition
}

const spaceSchema = insertSpaceSchema.extend({
  name: insertSpaceSchema.shape.name.min(1, "Le nom est requis"),
});

export function SpaceModal({ isOpen, onClose, onSpaceCreated, space }: SpaceModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<InsertSpace>({
    resolver: zodResolver(spaceSchema),
    defaultValues: {
      name: space?.name || "",
      description: space?.description || "",
      color: space?.color || "#6366F1",
    },
  });

  const createSpaceMutation = useMutation({
    mutationFn: async (data: InsertSpace) => {
      return await apiRequest("/api/spaces", {
        method: "POST",
        body: data,
      });
    },
    onSuccess: (newSpace: Space) => {
      queryClient.invalidateQueries({ queryKey: ["/api/spaces"] });
      onSpaceCreated?.(newSpace);
      onClose();
      form.reset();
      toast({
        title: "Succès",
        description: "Espace créé avec succès !",
      });
    },
    onError: (error) => {
      console.error("Error creating space:", error);
      toast({
        title: "Erreur",
        description: "Erreur lors de la création de l'espace",
        variant: "destructive",
      });
    },
  });

  const updateSpaceMutation = useMutation({
    mutationFn: async (data: InsertSpace) => {
      return await apiRequest(`/api/spaces/${space.id}`, {
        method: "PUT",
        body: data,
      });
    },
    onSuccess: (updatedSpace: Space) => {
      queryClient.invalidateQueries({ queryKey: ["/api/spaces"] });
      onSpaceCreated?.(updatedSpace);
      onClose();
      form.reset();
      toast({
        title: "Succès",
        description: "Espace mis à jour avec succès !",
      });
    },
    onError: (error) => {
      console.error("Error updating space:", error);
      toast({
        title: "Erreur",
        description: "Erreur lors de la mise à jour de l'espace",
        variant: "destructive",
      });
    },
  });

  const onSubmit = async (data: InsertSpace) => {
    if (space) {
      updateSpaceMutation.mutate(data);
    } else {
      createSpaceMutation.mutate(data);
    }
  };

  const resetForm = () => {
    form.reset();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={resetForm}>
      <DialogContent className="sm:max-w-[500px]" aria-describedby="space-modal-description">
        <DialogHeader>
          <DialogTitle>{space ? "Modifier l'espace" : "Créer un nouvel espace"}</DialogTitle>
          <p id="space-modal-description" className="text-sm text-muted-foreground">
            {space ? "Modifier les détails de l'espace sélectionné" : "Créer un nouvel espace pour organiser vos projets"}
          </p>
        </DialogHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nom de l'Espace</FormLabel>
                  <FormControl>
                    <Input placeholder="Entrer le nom de l'espace..." {...field} />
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
                      placeholder="Entrer la description de l'espace..." 
                      rows={3}
                      {...field}
                      value={field.value || ""}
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
                    <div className="flex items-center space-x-2">
                      <Input
                        type="color"
                        {...field}
                        className="w-12 h-10 p-1 border rounded"
                      />
                      <Input
                        type="text"
                        {...field}
                        placeholder="#6366F1"
                        className="flex-1"
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <div className="flex justify-end space-x-3 pt-4">
              <Button type="button" variant="outline" onClick={resetForm}>
                Annuler
              </Button>
              <Button type="submit" disabled={createSpaceMutation.isPending || updateSpaceMutation.isPending}>
                {createSpaceMutation.isPending || updateSpaceMutation.isPending ? (space ? "Modification..." : "Création...") : (space ? "Modifier l'Espace" : "Créer l'Espace")}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}