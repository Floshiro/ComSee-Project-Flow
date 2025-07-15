import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

const createSpaceSchema = z.object({
  name: z.string().min(1, "Le nom est obligatoire").max(100, "Le nom est trop long"),
  description: z.string().optional(),
  color: z.string().min(1, "Veuillez choisir une couleur"),
});

type CreateSpaceFormData = z.infer<typeof createSpaceSchema>;

interface SpaceCreationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSpaceCreated: (space: any) => void;
  onSpaceUpdated?: (space: any) => void;
  space?: any; // Pour l'édition
}

const predefinedColors = [
  "#3B82F6", // Bleu
  "#10B981", // Vert
  "#F59E0B", // Orange
  "#EF4444", // Rouge
  "#8B5CF6", // Violet
  "#06B6D4", // Cyan
  "#84CC16", // Lime
  "#F97316", // Orange foncé
  "#EC4899", // Rose
  "#6B7280", // Gris
];

export function SpaceCreationModal({ isOpen, onClose, onSpaceCreated, onSpaceUpdated, space }: SpaceCreationModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
    setValue,
  } = useForm<CreateSpaceFormData>({
    resolver: zodResolver(createSpaceSchema),
    defaultValues: {
      name: space?.name || "",
      description: space?.description || "",
      color: space?.color || predefinedColors[0],
    },
  });

  const selectedColor = watch("color");

  const createSpaceMutation = useMutation({
    mutationFn: async (data: CreateSpaceFormData) => {
      const response = await apiRequest("POST", "/api/spaces", data);
      return await response.json();
    },
    onSuccess: (newSpace) => {
      queryClient.invalidateQueries({ queryKey: ["/api/spaces"] });
      onSpaceCreated(newSpace);
      reset();
      onClose();
      toast({
        title: "Espace créé",
        description: `L'espace "${newSpace.name}" a été créé avec succès.`,
      });
    },
    onError: (error) => {
      console.error("Error creating space:", error);
      toast({
        title: "Erreur",
        description: "Une erreur est survenue lors de la création de l'espace.",
        variant: "destructive",
      });
    },
  });

  const updateSpaceMutation = useMutation({
    mutationFn: async (data: CreateSpaceFormData) => {
      const response = await apiRequest("PUT", `/api/spaces/${space!.id}`, data);
      return await response.json();
    },
    onSuccess: (updatedSpace) => {
      queryClient.invalidateQueries({ queryKey: ["/api/spaces"] });
      onSpaceUpdated?.(updatedSpace);
      reset();
      onClose();
      toast({
        title: "Espace modifié",
        description: `L'espace "${updatedSpace.name}" a été modifié avec succès.`,
      });
    },
    onError: (error) => {
      console.error("Error updating space:", error);
      toast({
        title: "Erreur",
        description: "Une erreur est survenue lors de la modification de l'espace.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = async (data: CreateSpaceFormData) => {
    if (space) {
      updateSpaceMutation.mutate(data);
    } else {
      createSpaceMutation.mutate(data);
    }
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{space ? "Modifier l'espace" : "Créer un nouvel espace"}</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nom de l'espace</Label>
            <Input
              id="name"
              placeholder="Ex: Projets Clients, Équipe Marketing..."
              {...register("name")}
              className={errors.name ? "border-red-500" : ""}
            />
            {errors.name && (
              <p className="text-sm text-red-500">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description (optionnelle)</Label>
            <Textarea
              id="description"
              placeholder="Décrivez l'objectif de cet espace..."
              rows={3}
              {...register("description")}
            />
            {errors.description && (
              <p className="text-sm text-red-500">{errors.description.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Couleur</Label>
            <div className="flex flex-wrap gap-2">
              {predefinedColors.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`w-8 h-8 rounded-full border-2 ${
                    selectedColor === color
                      ? "border-gray-800 dark:border-gray-200"
                      : "border-gray-300"
                  }`}
                  style={{ backgroundColor: color }}
                  onClick={() => setValue("color", color)}
                />
              ))}
            </div>
            {errors.color && (
              <p className="text-sm text-red-500">{errors.color.message}</p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose}>
              Annuler
            </Button>
            <Button type="submit" disabled={createSpaceMutation.isPending || updateSpaceMutation.isPending}>
              {createSpaceMutation.isPending || updateSpaceMutation.isPending ? 
                (space ? "Modification..." : "Création...") : 
                (space ? "Modifier l'espace" : "Créer l'espace")
              }
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}