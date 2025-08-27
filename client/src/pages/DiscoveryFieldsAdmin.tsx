import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "@/hooks/use-toast";
import { Plus, Edit, Trash2, GripVertical } from "lucide-react";
import { insertDiscoveryFieldConfigSchema, type DiscoveryFieldConfig, type InsertDiscoveryFieldConfig } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";

const fieldConfigFormSchema = insertDiscoveryFieldConfigSchema.extend({
  options: z.string().optional()
});

type FieldConfigForm = z.infer<typeof fieldConfigFormSchema>;

const fieldTypes = [
  { value: "text", label: "Texte court" },
  { value: "textarea", label: "Texte long" },
  { value: "select", label: "Liste déroulante" },
  { value: "checkbox", label: "Case à cocher" },
  { value: "radio", label: "Boutons radio" },
  { value: "email", label: "Email" },
  { value: "tel", label: "Téléphone" },
  { value: "url", label: "URL" },
  { value: "number", label: "Nombre" },
  { value: "date", label: "Date" },
];

const tabSections = [
  { value: "context", label: "Contexte & Objectifs" },
  { value: "target", label: "Cible & Personas" },
  { value: "branding", label: "Communication & Branding" },
  { value: "digital", label: "Outils Digitaux" },
  { value: "validation", label: "Validation" },
];

export default function DiscoveryFieldsAdmin() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingField, setEditingField] = useState<DiscoveryFieldConfig | null>(null);
  const [selectedTab, setSelectedTab] = useState("context");

  const queryClient = useQueryClient();

  const { data: fieldConfigs, isLoading } = useQuery({
    queryKey: ["/api/discovery-field-configs"],
  });

  const form = useForm<FieldConfigForm>({
    resolver: zodResolver(fieldConfigFormSchema),
    defaultValues: {
      fieldKey: "",
      label: "",
      type: "text",
      required: false,
      placeholder: "",
      options: "",
      tabSection: "context",
      displayOrder: 0,
      isActive: true,
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: InsertDiscoveryFieldConfig) => 
      fetch("/api/discovery-field-configs", { 
        method: "POST", 
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data) 
      }).then(res => res.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/discovery-field-configs"] });
      toast({ title: "Champ créé avec succès" });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast({ title: "Erreur lors de la création", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...data }: { id: number } & Partial<InsertDiscoveryFieldConfig>) =>
      fetch(`/api/discovery-field-configs/${id}`, { 
        method: "PUT", 
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data) 
      }).then(res => res.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/discovery-field-configs"] });
      toast({ title: "Champ modifié avec succès" });
      setIsDialogOpen(false);
      setEditingField(null);
      form.reset();
    },
    onError: () => {
      toast({ title: "Erreur lors de la modification", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => 
      fetch(`/api/discovery-field-configs/${id}`, { method: "DELETE" }).then(res => res.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/discovery-field-configs"] });
      toast({ title: "Champ supprimé avec succès" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la suppression", variant: "destructive" });
    },
  });

  const onSubmit = (data: FieldConfigForm) => {
    // Convertir les options en JSON si c'est un select ou radio
    const processedData: InsertDiscoveryFieldConfig = {
      ...data,
      options: (data.type === "select" || data.type === "radio") && data.options 
        ? JSON.stringify(data.options.split('\n').filter(opt => opt.trim()).map(opt => opt.trim()))
        : null,
    };

    if (editingField) {
      updateMutation.mutate({ id: editingField.id, ...processedData });
    } else {
      createMutation.mutate(processedData);
    }
  };

  const handleEdit = (field: DiscoveryFieldConfig) => {
    setEditingField(field);
    form.reset({
      ...field,
      options: field.options ? JSON.parse(field.options).join('\n') : "",
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("Êtes-vous sûr de vouloir supprimer ce champ ?")) {
      deleteMutation.mutate(id);
    }
  };

  const fieldsByTab = (fieldConfigs as DiscoveryFieldConfig[] || []).reduce((acc: Record<string, DiscoveryFieldConfig[]>, field: DiscoveryFieldConfig) => {
    if (!acc[field.tabSection]) acc[field.tabSection] = [];
    acc[field.tabSection].push(field);
    return acc;
  }, {});

  // Trier les champs par displayOrder
  Object.keys(fieldsByTab).forEach(tab => {
    fieldsByTab[tab].sort((a: DiscoveryFieldConfig, b: DiscoveryFieldConfig) => a.displayOrder - b.displayOrder);
  });

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Administration des champs découverte</h1>
          <p className="text-muted-foreground">
            Configurez les champs du formulaire de découverte client
          </p>
        </div>
        
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => { setEditingField(null); form.reset(); }}>
              <Plus className="h-4 w-4 mr-2" />
              Ajouter un champ
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editingField ? "Modifier le champ" : "Ajouter un champ"}
              </DialogTitle>
              <DialogDescription>
                Configurez les propriétés du champ de formulaire
              </DialogDescription>
            </DialogHeader>
            
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="fieldKey"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Clé du champ *</FormLabel>
                      <FormControl>
                        <Input placeholder="ex: company_presentation" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="label"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Libellé *</FormLabel>
                      <FormControl>
                        <Input placeholder="ex: Présentation de l'entreprise" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type de champ</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner un type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {fieldTypes.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              {type.label}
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
                  name="tabSection"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Section</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner une section" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {tabSections.map((section) => (
                            <SelectItem key={section.value} value={section.value}>
                              {section.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                {(form.watch("type") === "select" || form.watch("type") === "radio") && (
                  <FormField
                    control={form.control}
                    name="options"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Options (une par ligne)</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Option 1&#10;Option 2&#10;Option 3"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
                
                <FormField
                  control={form.control}
                  name="placeholder"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Placeholder</FormLabel>
                      <FormControl>
                        <Input placeholder="Texte d'aide" value={field.value || ""} onChange={field.onChange} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="flex items-center justify-between">
                  <FormField
                    control={form.control}
                    name="required"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                        <FormControl>
                          <Switch
                            checked={field.value || false}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <FormLabel>Champ obligatoire</FormLabel>
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="isActive"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                        <FormControl>
                          <Switch
                            checked={field.value || false}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <FormLabel>Actif</FormLabel>
                      </FormItem>
                    )}
                  />
                </div>
                
                <div className="flex justify-end space-x-2 pt-4">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setIsDialogOpen(false)}
                  >
                    Annuler
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={createMutation.isPending || updateMutation.isPending}
                  >
                    {editingField ? "Modifier" : "Ajouter"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList className="grid w-full grid-cols-5">
          {tabSections.map((section) => (
            <TabsTrigger key={section.value} value={section.value}>
              {section.label}
            </TabsTrigger>
          ))}
        </TabsList>
        
        {tabSections.map((section) => (
          <TabsContent key={section.value} value={section.value} className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>{section.label}</CardTitle>
                <CardDescription>
                  Champs configurés pour cette section
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {fieldsByTab[section.value]?.length > 0 ? (
                    fieldsByTab[section.value].map((field) => (
                      <div 
                        key={field.id} 
                        className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50"
                      >
                        <div className="flex items-center space-x-3">
                          <GripVertical className="h-4 w-4 text-gray-400" />
                          <div>
                            <div className="font-medium">{field.label}</div>
                            <div className="text-sm text-gray-600">
                              {field.fieldKey} • {fieldTypes.find(t => t.value === field.type)?.label}
                              {field.required && " • Obligatoire"}
                              {!field.isActive && " • Inactif"}
                            </div>
                          </div>
                        </div>
                        <div className="flex space-x-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEdit(field)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDelete(field.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      Aucun champ configuré pour cette section
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}