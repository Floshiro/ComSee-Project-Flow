import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Card } from "@/components/ui/card";
import { Plus, Mail, Phone, Edit, Trash2, User, Smartphone, Star } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertClientContactSchema, type Client, type ClientContact, type InsertClientContact } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

interface ClientContactsModalProps {
  client: Client;
  isOpen: boolean;
  onClose: () => void;
}

const contactRoles = [
  "Contact principal",
  "Direction",
  "Responsable marketing",
  "Responsable technique",
  "Responsable commercial",
  "Comptabilité",
  "Assistant(e)",
  "Chef de projet",
  "Autre"
];

export function ClientContactsModal({ client, isOpen, onClose }: ClientContactsModalProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isCreateMode, setIsCreateMode] = useState(false);
  const [editingContact, setEditingContact] = useState<ClientContact | null>(null);

  // Récupérer les contacts du client
  const { data: contacts = [], isLoading } = useQuery<ClientContact[]>({
    queryKey: [`/api/client-contacts/${client.id}`],
    queryFn: async () => {
      const response = await fetch(`/api/client-contacts/${client.id}`);
      if (!response.ok) {
        throw new Error('Failed to fetch contacts');
      }
      return response.json();
    },
    enabled: isOpen,
  });

  // Mutation pour créer un contact
  const createContactMutation = useMutation({
    mutationFn: async (contactData: InsertClientContact) => {
      const response = await fetch('/api/client-contacts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...contactData,
          clientId: client.id,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create contact');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/client-contacts/${client.id}`] });
      setIsCreateMode(false);
      form.reset();
      toast({
        title: "Succès",
        description: "Contact créé avec succès !",
      });
    },
    onError: (error) => {
      console.error('Error creating contact:', error);
      toast({
        title: "Erreur",
        description: "Échec de la création du contact. Veuillez réessayer.",
        variant: "destructive",
      });
    },
  });

  // Mutation pour mettre à jour un contact
  const updateContactMutation = useMutation({
    mutationFn: async ({ id, contactData }: { id: number; contactData: Partial<InsertClientContact> }) => {
      const response = await fetch(`/api/client-contacts/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(contactData),
      });

      if (!response.ok) {
        throw new Error('Failed to update contact');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/client-contacts/${client.id}`] });
      setEditingContact(null);
      form.reset();
      toast({
        title: "Succès",
        description: "Contact modifié avec succès !",
      });
    },
    onError: (error) => {
      console.error('Error updating contact:', error);
      toast({
        title: "Erreur",
        description: "Échec de la modification du contact. Veuillez réessayer.",
        variant: "destructive",
      });
    },
  });

  // Mutation pour supprimer un contact
  const deleteContactMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/client-contacts/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete contact');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/client-contacts/${client.id}`] });
      toast({
        title: "Succès",
        description: "Contact supprimé avec succès !",
      });
    },
    onError: (error) => {
      console.error('Error deleting contact:', error);
      toast({
        title: "Erreur",
        description: "Échec de la suppression du contact. Veuillez réessayer.",
        variant: "destructive",
      });
    },
  });

  const form = useForm<InsertClientContact>({
    resolver: zodResolver(insertClientContactSchema),
    defaultValues: {
      clientId: client.id,
      firstName: "",
      lastName: "",
      role: "Contact principal",
      email: "",
      phone: "",
      mobile: "",
      position: "",
      notes: "",
      isPrimary: false,
      isActive: true,
    },
  });

  const onSubmit = (data: InsertClientContact) => {
    if (editingContact) {
      updateContactMutation.mutate({ id: editingContact.id, contactData: data });
    } else {
      createContactMutation.mutate(data);
    }
  };

  const handleEdit = (contact: ClientContact) => {
    setEditingContact(contact);
    setIsCreateMode(true);
    form.reset({
      clientId: contact.clientId,
      firstName: contact.firstName,
      lastName: contact.lastName,
      role: contact.role,
      email: contact.email || "",
      phone: contact.phone || "",
      mobile: contact.mobile || "",
      position: contact.position || "",
      notes: contact.notes || "",
      isPrimary: contact.isPrimary || false,
      isActive: contact.isActive || true,
    });
  };

  const handleDelete = (id: number) => {
    if (confirm("Êtes-vous sûr de vouloir supprimer ce contact ?")) {
      deleteContactMutation.mutate(id);
    }
  };

  const resetForm = () => {
    form.reset();
    setIsCreateMode(false);
    setEditingContact(null);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) {
        resetForm();
      }
      onClose();
    }}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Contacts de {client.company || client.name}</DialogTitle>
          <DialogDescription>
            Gérez les personnes de contact pour cette entreprise
          </DialogDescription>
        </DialogHeader>

        {!isCreateMode ? (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Button onClick={() => setIsCreateMode(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Nouveau Contact
              </Button>
            </div>

            {isLoading ? (
              <div className="text-center py-8">Chargement des contacts...</div>
            ) : contacts.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <User className="h-12 w-12 mx-auto mb-4" />
                <p>Aucun contact pour ce client</p>
                <Button 
                  variant="outline" 
                  className="mt-4"
                  onClick={() => setIsCreateMode(true)}
                >
                  Ajouter le premier contact
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {contacts.map((contact) => (
                  <Card key={contact.id} className="p-4">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h4 className="font-semibold">
                            {contact.firstName} {contact.lastName}
                          </h4>
                          {contact.isPrimary && (
                            <Badge variant="default" className="bg-yellow-500">
                              <Star className="h-3 w-3 mr-1" />
                              Principal
                            </Badge>
                          )}
                          <Badge variant="outline">{contact.role}</Badge>
                          {!contact.isActive && (
                            <Badge variant="secondary">Inactif</Badge>
                          )}
                        </div>
                        
                        {contact.position && (
                          <p className="text-sm text-muted-foreground mb-1">{contact.position}</p>
                        )}
                        
                        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                          {contact.email && (
                            <div className="flex items-center gap-1">
                              <Mail className="h-3 w-3" />
                              {contact.email}
                            </div>
                          )}
                          {contact.phone && (
                            <div className="flex items-center gap-1">
                              <Phone className="h-3 w-3" />
                              {contact.phone}
                            </div>
                          )}
                          {contact.mobile && (
                            <div className="flex items-center gap-1">
                              <Smartphone className="h-3 w-3" />
                              {contact.mobile}
                            </div>
                          )}
                        </div>
                        
                        {contact.notes && (
                          <p className="text-sm text-muted-foreground mt-2">{contact.notes}</p>
                        )}
                      </div>
                      
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(contact)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(contact.id)}
                          className="text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Prénom *</FormLabel>
                      <FormControl>
                        <Input placeholder="Jean" {...field} />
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
                      <FormLabel>Nom *</FormLabel>
                      <FormControl>
                        <Input placeholder="Dupont" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Rôle *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {contactRoles.map(role => (
                            <SelectItem key={role} value={role}>
                              {role}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="position"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Poste</FormLabel>
                      <FormControl>
                        <Input placeholder="Directeur marketing" {...field} value={field.value || ""} />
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
                      <Input type="email" placeholder="jean.dupont@entreprise.com" {...field} value={field.value || ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Téléphone fixe</FormLabel>
                      <FormControl>
                        <Input placeholder="+33 1 23 45 67 89" {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="mobile"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Téléphone portable</FormLabel>
                      <FormControl>
                        <Input placeholder="+33 6 12 34 56 78" {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Informations complémentaires sur ce contact..."
                        {...field}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex gap-4">
                <FormField
                  control={form.control}
                  name="isPrimary"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value ?? false}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>Contact principal</FormLabel>
                      </div>
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value ?? true}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>Contact actif</FormLabel>
                      </div>
                    </FormItem>
                  )}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={resetForm}>
                  Annuler
                </Button>
                <Button 
                  type="submit" 
                  disabled={createContactMutation.isPending || updateContactMutation.isPending}
                >
                  {editingContact ? 
                    (updateContactMutation.isPending ? "Modification..." : "Modifier") :
                    (createContactMutation.isPending ? "Création..." : "Créer")
                  }
                </Button>
              </div>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}