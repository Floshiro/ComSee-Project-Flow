import { useState, useEffect } from "react";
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
import { Plus, Edit, Trash2, GripVertical, Settings, X } from "lucide-react";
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

// Les sections d'onglets sont maintenant gérées dynamiquement via l'API discovery-tabs

export default function DiscoveryFieldsAdmin() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingField, setEditingField] = useState<DiscoveryFieldConfig | null>(null);
  const [selectedTab, setSelectedTab] = useState<string>("");
  const [editingTabs, setEditingTabs] = useState<any[]>([]);
  const [isEditingTabs, setIsEditingTabs] = useState(false);

  const queryClient = useQueryClient();

  const { data: fieldConfigs, isLoading } = useQuery({
    queryKey: ["/api/discovery-field-configs"],
  });
  
  const { data: discoveryTabs = [] } = useQuery<{ id: number; key: string; label: string; displayOrder: number; isActive: boolean; }[]>({
    queryKey: ["/api/discovery-tabs"],
  });

  // Définir le premier onglet comme sélectionné par défaut
  useEffect(() => {
    if (discoveryTabs.length > 0 && !selectedTab) {
      const firstActiveTab = discoveryTabs.find(tab => tab.isActive);
      if (firstActiveTab) {
        setSelectedTab(firstActiveTab.key);
      }
    }
  }, [discoveryTabs, selectedTab]);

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
        ? data.options 
        : undefined,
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
      fieldKey: field.fieldKey,
      label: field.label,
      type: field.type,
      required: field.required || false,
      placeholder: field.placeholder || "",
      options: field.options || "",
      tabSection: field.tabSection,
      displayOrder: field.displayOrder || 0,
      isActive: field.isActive ?? true,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("Êtes-vous sûr de vouloir supprimer ce champ ?")) {
      deleteMutation.mutate(id);
    }
  };

  const handleAdd = () => {
    setEditingField(null);
    form.reset();
  };

  if (isLoading) {
    return <div className="flex justify-center p-8">Chargement...</div>;
  }

  // Grouper les champs par section
  const fieldsByTab = (fieldConfigs as DiscoveryFieldConfig[] || []).reduce((acc: any, field: DiscoveryFieldConfig) => {
    if (!acc[field.tabSection]) {
      acc[field.tabSection] = [];
    }
    acc[field.tabSection].push(field);
    return acc;
  }, {});

  const handleSaveTabs = async () => {
    try {
      for (const tab of editingTabs) {
        await apiRequest("PUT", `/api/discovery-tabs/${tab.id}`, {
          label: tab.label
        });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/discovery-tabs"] });
      toast({
        title: "Succès",
        description: "Les noms des onglets ont été mis à jour",
      });
      setIsEditingTabs(false);
      setEditingTabs([]);
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Erreur lors de la mise à jour des onglets",
        variant: "destructive",
      });
    }
  };

  const handleDeleteTab = async (tabId: number) => {
    // Ne pas permettre la suppression s'il ne reste qu'un seul onglet
    if (editingTabs.length <= 1) {
      toast({
        title: "Erreur",
        description: "Vous devez conserver au moins un onglet",
        variant: "destructive",
      });
      return;
    }

    if (confirm("Êtes-vous sûr de vouloir supprimer cet onglet ? Cette action est irréversible.")) {
      try {
        await apiRequest("DELETE", `/api/discovery-tabs/${tabId}`);
        
        // Retirer l'onglet de la liste locale
        setEditingTabs(editingTabs.filter(tab => tab.id !== tabId));
        
        // Rafraîchir les données
        queryClient.invalidateQueries({ queryKey: ["/api/discovery-tabs"] });
        queryClient.invalidateQueries({ queryKey: ["/api/discovery-field-configs"] });
        
        toast({
          title: "Succès",
          description: "L'onglet a été supprimé",
        });
      } catch (error) {
        toast({
          title: "Erreur",
          description: "Erreur lors de la suppression de l'onglet",
          variant: "destructive",
        });
      }
    }
  };

  return (
    <div className="container mx-auto p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Configuration de la découverte client</h1>
        <p className="text-gray-600 mt-1">
          Personnalisez les onglets et les champs du formulaire de découverte
        </p>
      </div>

      <Tabs defaultValue="fields" className="w-full">
        <TabsList className="grid w-full grid-cols-2 mb-6">
          <TabsTrigger value="fields">Gestion des champs</TabsTrigger>
          <TabsTrigger value="tabs">Gestion des onglets</TabsTrigger>
        </TabsList>
        
        <TabsContent value="fields">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-xl font-semibold">Champs de formulaire</h2>
              <p className="text-gray-600 text-sm">
                Ajoutez et configurez les champs pour chaque section
              </p>
            </div>
            
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={() => handleAdd()}>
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
                              {discoveryTabs.filter(tab => tab.isActive).map((tab) => (
                                <SelectItem key={tab.key} value={tab.key}>
                                  {tab.label}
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

          <Tabs value={selectedTab || (discoveryTabs[0]?.key || "")} onValueChange={setSelectedTab}>
            <TabsList 
              className={`grid w-full ${
                discoveryTabs.length === 1 ? 'grid-cols-1' :
                discoveryTabs.length === 2 ? 'grid-cols-2' :
                discoveryTabs.length === 3 ? 'grid-cols-3' :
                discoveryTabs.length === 4 ? 'grid-cols-4' :
                discoveryTabs.length === 5 ? 'grid-cols-5' :
                'grid-cols-6'
              }`}>
              {discoveryTabs.filter(tab => tab.isActive).map((tab) => (
                <TabsTrigger key={tab.key} value={tab.key}>
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
            
            {discoveryTabs.filter(tab => tab.isActive).map((tab) => (
              <TabsContent key={tab.key} value={tab.key} className="mt-6">
                <Card>
                  <CardHeader>
                    <CardTitle>{tab.label}</CardTitle>
                    <CardDescription>
                      Champs configurés pour cette section
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {fieldsByTab[tab.key]?.length > 0 ? (
                        fieldsByTab[tab.key].map((field: DiscoveryFieldConfig) => (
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
        </TabsContent>
        
        <TabsContent value="tabs">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Configuration des onglets</CardTitle>
                  <CardDescription>
                    Personnalisez les noms des onglets de découverte client
                  </CardDescription>
                </div>
                {!isEditingTabs && (
                  <Button
                    onClick={() => {
                      setEditingTabs([...discoveryTabs]);
                      setIsEditingTabs(true);
                    }}
                  >
                    <Settings className="h-4 w-4 mr-2" />
                    Modifier les onglets
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {isEditingTabs ? (
                <div className="space-y-4">
                  <div className="flex justify-between items-center mb-4">
                    <p className="text-sm text-gray-600">Modifiez les noms des onglets ou supprimez ceux qui ne sont plus nécessaires</p>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        try {
                          // Créer un nouvel onglet avec des valeurs par défaut
                          const newTab = await apiRequest("POST", "/api/discovery-tabs", {
                            key: `tab_${Date.now()}`,
                            label: "Nouvel onglet",
                            displayOrder: editingTabs.length,
                            isActive: true
                          });
                          
                          // Ajouter le nouvel onglet à la liste locale
                          setEditingTabs([...editingTabs, newTab]);
                          
                          toast({
                            title: "Succès",
                            description: "Nouvel onglet ajouté",
                          });
                        } catch (error) {
                          toast({
                            title: "Erreur",
                            description: "Erreur lors de l'ajout de l'onglet",
                            variant: "destructive",
                          });
                        }
                      }}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Ajouter un onglet
                    </Button>
                  </div>
                  {editingTabs.map((tab, index) => (
                    <div key={tab.id} className="flex items-center gap-3">
                      <Label className="w-32 text-sm font-medium">
                        Onglet {index + 1}:
                      </Label>
                      <Input
                        value={tab.label}
                        onChange={(e) => {
                          const newTabs = [...editingTabs];
                          newTabs[index].label = e.target.value;
                          setEditingTabs(newTabs);
                        }}
                        className="flex-1"
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteTab(tab.id)}
                        disabled={editingTabs.length <= 1}
                        title={editingTabs.length <= 1 ? "Vous devez conserver au moins un onglet" : "Supprimer cet onglet"}
                      >
                        <X className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  ))}
                  {editingTabs.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      Aucun onglet disponible. Cliquez sur "Ajouter un onglet" pour commencer.
                    </div>
                  )}
                  <div className="flex justify-end gap-2 mt-6">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setIsEditingTabs(false);
                        setEditingTabs([]);
                      }}
                    >
                      Annuler
                    </Button>
                    <Button onClick={handleSaveTabs}>
                      Enregistrer les modifications
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {discoveryTabs.map((tab, index) => (
                    <div key={tab.id} className="flex items-center gap-3 p-3 border rounded-lg">
                      <div className="w-10 text-center text-sm font-medium text-gray-500">
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <div className="font-medium">{tab.label}</div>
                        <div className="text-sm text-gray-500">Clé: {tab.key}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}