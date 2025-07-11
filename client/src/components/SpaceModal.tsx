import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { insertSpaceSchema, type InsertSpace } from "@shared/schema";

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
  const [isCreating, setIsCreating] = useState(false);

  const form = useForm<InsertSpace>({
    resolver: zodResolver(spaceSchema),
    defaultValues: {
      name: space?.name || "",
      description: space?.description || "",
      color: space?.color || "#6366F1",
      ownerId: "demo-user",
    },
  });

  const onSubmit = async (data: InsertSpace) => {
    setIsCreating(true);
    
    try {
      // Demo mode - simulate space creation/update
      const newSpace = {
        id: space?.id || Date.now(),
        ...data,
        createdAt: space?.createdAt || new Date(),
        updatedAt: new Date(),
      };

      console.log(space ? "Updated space:" : "Created space:", newSpace);
      
      toast({
        title: "Succès",
        description: space ? "Espace mis à jour avec succès !" : "Espace créé avec succès !",
      });
      
      if (onSpaceCreated) {
        onSpaceCreated(newSpace);
      }
      
      onClose();
      form.reset();
    } catch (error) {
      console.error("Error creating/updating space:", error);
      toast({
        title: "Erreur",
        description: "Une erreur est survenue lors de la création/modification de l'espace",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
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
              <Button type="submit" disabled={isCreating}>
                {isCreating ? (space ? "Modification..." : "Création...") : (space ? "Modifier l'Espace" : "Créer l'Espace")}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}