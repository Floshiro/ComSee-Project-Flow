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
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "@/hooks/use-toast";
import { Plus, Edit, Trash2, GripVertical, Settings, X } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

// Schéma de validation pour les champs
const fieldConfigFormSchema = z.object({
  fieldKey: z.string().min(1, "La clé du champ est requise"),
  label: z.string().min(1, "Le libellé est requis"),
  type: z.string(),
  required: z.boolean().optional(),
  placeholder: z.string().optional(),
  options: z.string().optional(),
  tabSection: z.string(),
  displayOrder: z.number().optional(),
  isActive: z.boolean().optional(),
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

export default function OnboardingTabsAdmin() {
  const [isFieldDialogOpen, setIsFieldDialogOpen] = useState(false);
  const [editingField, setEditingField] = useState<any>(null);
  const [selectedTab, setSelectedTab] = useState<string>("");
  const [editingTabs, setEditingTabs] = useState<any[]>([]);
  const [isEditingTabs, setIsEditingTabs] = useState(false);

  const queryClient = useQueryClient();

  // Récupérer les onglets
  const { data: onboardingTabs = [], isLoading: isLoadingTabs } = useQuery<{ 
    id: number; 
    key: string; 
    label: string; 
    displayOrder: number; 
    isActive: boolean; 
  }[]>({
    queryKey: ["/api/onboarding-tabs"],
  });

  // Récupérer les champs configurés
  const { data: fieldConfigs = [], isLoading: isLoadingFields } = useQuery<{
    id: number;
    fieldKey: string;
    label: string;
    type: string;
    required?: boolean;
    placeholder?: string;
    options?: string;
    tabSection: string;
    displayOrder?: number;
    isActive?: boolean;
  }[]>({
    queryKey: ["/api/onboarding-field-configs"],
  });

  // Définir le premier onglet comme sélectionné par défaut
  useEffect(() => {
    if (onboardingTabs.length > 0 && !selectedTab) {
      const firstActiveTab = onboardingTabs.find(tab => tab.isActive);
      if (firstActiveTab) {
        setSelectedTab(firstActiveTab.key);
      }
    }
  }, [onboardingTabs, selectedTab]);

  const fieldForm = useForm<FieldConfigForm>({
    resolver: zodResolver(fieldConfigFormSchema),
    defaultValues: {
      fieldKey: "",
      label: "",
      type: "text",
      required: false,
      placeholder: "",
      options: "",
      tabSection: "",
      displayOrder: 0,
      isActive: true,
    },
  });

  // Mutations pour les onglets
  const updateTabMutation = useMutation({
    mutationFn: ({ id, ...data }: { id: number; label: string; displayOrder: number; isActive: boolean }) =>
      apiRequest("PUT", `/api/onboarding-tabs/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/onboarding-tabs"] });
      toast({ title: "Onglet modifié avec succès" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la modification", variant: "destructive" });
    },
  });

  const createTabMutation = useMutation({
    mutationFn: (data: { key: string; label: string; displayOrder: number; isActive: boolean }) =>
      apiRequest("POST", "/api/onboarding-tabs", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/onboarding-tabs"] });
      toast({ title: "Onglet créé avec succès" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la création", variant: "destructive" });
    },
  });

  const deleteTabMutation = useMutation({
    mutationFn: (id: number) =>
      apiRequest("DELETE", `/api/onboarding-tabs/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/onboarding-tabs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/onboarding-field-configs"] });
      toast({ title: "Onglet supprimé avec succès" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la suppression", variant: "destructive" });
    },
  });

  // Mutations pour les champs
  const createFieldMutation = useMutation({
    mutationFn: (data: any) => 
      apiRequest("POST", "/api/onboarding-field-configs", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/onboarding-field-configs"] });
      toast({ title: "Champ créé avec succès" });
      setIsFieldDialogOpen(false);
      fieldForm.reset();
    },
    onError: () => {
      toast({ title: "Erreur lors de la création", variant: "destructive" });
    },
  });

  const updateFieldMutation = useMutation({
    mutationFn: ({ id, ...data }: { id: number } & any) =>
      apiRequest("PUT", `/api/onboarding-field-configs/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/onboarding-field-configs"] });
      toast({ title: "Champ modifié avec succès" });
      setIsFieldDialogOpen(false);
      setEditingField(null);
      fieldForm.reset();
    },
    onError: () => {
      toast({ title: "Erreur lors de la modification", variant: "destructive" });
    },
  });

  const deleteFieldMutation = useMutation({
    mutationFn: (id: number) => 
      apiRequest("DELETE", `/api/onboarding-field-configs/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/onboarding-field-configs"] });
      toast({ title: "Champ supprimé avec succès" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la suppression", variant: "destructive" });
    },
  });

  const handleToggleFieldActive = async (field: any) => {
    try {
      await updateFieldMutation.mutateAsync({
        id: field.id,
        isActive: !field.isActive
      });
    } catch (error) {
      console.error("Erreur lors de la mise à jour du statut:", error);
    }
  };

  const onSubmitField = (data: FieldConfigForm) => {
    // Pour un nouveau champ, s'assurer que la clé est bien générée
    if (!editingField && !data.fieldKey) {
      data.fieldKey = generateFieldKey(data.label);
    }
    
    const processedData = {
      ...data,
      fieldKey: data.fieldKey || generateFieldKey(data.label), // Fallback au cas où
      options: (data.type === "select" || data.type === "radio") && data.options 
        ? data.options 
        : undefined,
    };

    if (editingField) {
      updateFieldMutation.mutate({ id: editingField.id, ...processedData });
    } else {
      createFieldMutation.mutate(processedData);
    }
  };

  const handleEditField = (field: any) => {
    setEditingField(field);
    fieldForm.reset({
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
    setIsFieldDialogOpen(true);
  };

  const handleDeleteField = (id: number) => {
    if (confirm("Êtes-vous sûr de vouloir supprimer ce champ ?")) {
      deleteFieldMutation.mutate(id);
    }
  };

  // Fonction pour générer une clé à partir du label
  const generateFieldKey = (label: string) => {
    return label
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "") // Supprimer les accents
      .replace(/[^a-z0-9]+/g, "_") // Remplacer les caractères spéciaux par _
      .replace(/^_+|_+$/g, "") // Supprimer les _ au début et à la fin
      .replace(/_+/g, "_"); // Remplacer les _ multiples par un seul
  };

  const handleAddField = () => {
    setEditingField(null);
    fieldForm.reset({
      fieldKey: "",
      label: "",
      type: "text",
      required: false,
      placeholder: "",
      options: "",
      tabSection: selectedTab || onboardingTabs[0]?.key || "",
      displayOrder: 0,
      isActive: true,
    });
    setIsFieldDialogOpen(true);
  };

  const handleSaveTabs = async () => {
    try {
      // Filtrer et vérifier que chaque onglet a un ID valide
      const validTabs = editingTabs.filter(tab => tab && tab.id && !isNaN(tab.id));
      
      if (validTabs.length !== editingTabs.length) {
        console.warn("Certains onglets n'ont pas d'ID valide:", editingTabs);
      }
      
      for (let i = 0; i < validTabs.length; i++) {
        const tab = validTabs[i];
        await updateTabMutation.mutateAsync({
          id: tab.id,
          label: tab.label || `Onglet ${i + 1}`,
          displayOrder: i, // Utiliser l'index pour garantir un ordre correct
          isActive: tab.isActive !== undefined ? tab.isActive : true
        });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/onboarding-tabs"] });
      toast({
        title: "Succès",
        description: "Les onglets ont été mis à jour",
      });
      setIsEditingTabs(false);
      setEditingTabs([]);
    } catch (error) {
      console.error("Erreur lors de la mise à jour des onglets:", error);
      toast({
        title: "Erreur",
        description: "Erreur lors de la mise à jour des onglets",
        variant: "destructive",
      });
    }
  };

  const handleDeleteTab = async (tabId: number) => {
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
        await deleteTabMutation.mutateAsync(tabId);
        setEditingTabs(editingTabs.filter(tab => tab.id !== tabId));
      } catch (error) {
        console.error("Erreur lors de la suppression:", error);
      }
    }
  };

  const handleAddTab = async () => {
    try {
      const newTab = await createTabMutation.mutateAsync({
        key: `tab_${Date.now()}`,
        label: "Nouvel onglet",
        displayOrder: editingTabs.length,
        isActive: true
      });
      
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
  };

  if (isLoadingTabs || isLoadingFields) {
    return <div className="flex justify-center p-8">Chargement...</div>;
  }

  // Grouper les champs par section
  const fieldsByTab = fieldConfigs.reduce((acc: any, field: any) => {
    if (!acc[field.tabSection]) {
      acc[field.tabSection] = [];
    }
    acc[field.tabSection].push(field);
    return acc;
  }, {});

  return (
    <div className="container mx-auto p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Configuration de l'onboarding</h1>
        <p className="text-gray-600 mt-1">
          Personnalisez les onglets et les champs du formulaire d'onboarding
        </p>
      </div>

      <Tabs defaultValue="fields" className="w-full">
        <TabsList className="grid w-full grid-cols-2 mb-6">
          <TabsTrigger value="fields">Gestion des champs</TabsTrigger>
          <TabsTrigger value="tabs">Gestion des onglets</TabsTrigger>
        </TabsList>
        
        {/* Gestion des champs */}
        <TabsContent value="fields">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-xl font-semibold">Champs de formulaire</h2>
              <p className="text-gray-600 text-sm">
                Ajoutez et configurez les champs pour chaque section
              </p>
            </div>
            
            <Dialog open={isFieldDialogOpen} onOpenChange={setIsFieldDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={handleAddField}>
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
                
                <Form {...fieldForm}>
                  <form onSubmit={fieldForm.handleSubmit(onSubmitField)} className="space-y-4">
                    <FormField
                      control={fieldForm.control}
                      name="label"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Libellé *</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="ex: Date de lancement" 
                              {...field}
                              onChange={(e) => {
                                field.onChange(e);
                                // Générer automatiquement la clé si c'est un nouveau champ
                                if (!editingField) {
                                  const generatedKey = generateFieldKey(e.target.value);
                                  fieldForm.setValue("fieldKey", generatedKey);
                                }
                              }}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={fieldForm.control}
                      name="fieldKey"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Clé du champ (générée automatiquement)</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="Sera générée automatiquement" 
                              {...field}
                              disabled={!editingField}
                              readOnly
                              className="bg-gray-50"
                            />
                          </FormControl>
                          <FormDescription>
                            {!editingField && "Cette clé sera générée automatiquement à partir du libellé"}
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={fieldForm.control}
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
                      control={fieldForm.control}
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
                              {onboardingTabs.filter(tab => tab.isActive).map((tab) => (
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
                    
                    {(fieldForm.watch("type") === "select" || fieldForm.watch("type") === "radio") && (
                      <FormField
                        control={fieldForm.control}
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
                      control={fieldForm.control}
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
                    
                    <FormField
                      control={fieldForm.control}
                      name="displayOrder"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Ordre d'affichage</FormLabel>
                          <FormControl>
                            <Input 
                              type="number" 
                              {...field} 
                              onChange={e => field.onChange(parseInt(e.target.value, 10))}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <div className="flex space-x-6">
                      <FormField
                        control={fieldForm.control}
                        name="required"
                        render={({ field }) => (
                          <FormItem className="flex items-center space-x-2">
                            <FormControl>
                              <Switch
                                checked={field.value || false}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                            <FormLabel>Obligatoire</FormLabel>
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={fieldForm.control}
                        name="isActive"
                        render={({ field }) => (
                          <FormItem className="flex items-center space-x-2">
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
                        onClick={() => setIsFieldDialogOpen(false)}
                      >
                        Annuler
                      </Button>
                      <Button 
                        type="submit" 
                        disabled={createFieldMutation.isPending || updateFieldMutation.isPending}
                      >
                        {editingField ? "Modifier" : "Ajouter"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </div>

          <Tabs value={selectedTab || (onboardingTabs[0]?.key || "")} onValueChange={setSelectedTab}>
            <TabsList 
              className={`grid w-full ${
                onboardingTabs.length === 1 ? 'grid-cols-1' :
                onboardingTabs.length === 2 ? 'grid-cols-2' :
                onboardingTabs.length === 3 ? 'grid-cols-3' :
                onboardingTabs.length === 4 ? 'grid-cols-4' :
                onboardingTabs.length === 5 ? 'grid-cols-5' :
                'grid-cols-6'
              }`}>
              {onboardingTabs.filter(tab => tab.isActive).map((tab) => (
                <TabsTrigger key={tab.key} value={tab.key}>
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
            
            {onboardingTabs.filter(tab => tab.isActive).map((tab) => (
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
                        fieldsByTab[tab.key]
                          .sort((a: any, b: any) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
                          .map((field: any) => (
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
                              <div className="flex items-center gap-2">
                                <Switch
                                  checked={field.isActive ?? false}
                                  onCheckedChange={() => handleToggleFieldActive(field)}
                                />
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleEditField(field)}
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleDeleteField(field.id)}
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
        
        {/* Gestion des onglets */}
        <TabsContent value="tabs">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Configuration des onglets</CardTitle>
                  <CardDescription>
                    Personnalisez les noms des onglets d'onboarding
                  </CardDescription>
                </div>
                {!isEditingTabs && (
                  <Button
                    onClick={() => {
                      setEditingTabs([...onboardingTabs]);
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
                      onClick={handleAddTab}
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
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={tab.isActive}
                          onCheckedChange={(checked) => {
                            const newTabs = [...editingTabs];
                            newTabs[index].isActive = checked;
                            setEditingTabs(newTabs);
                          }}
                        />
                        <Label className="text-sm">Actif</Label>
                      </div>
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
                  {onboardingTabs
                    .sort((a, b) => a.displayOrder - b.displayOrder)
                    .map((tab, index) => (
                      <div key={tab.id} className="flex items-center gap-3 p-3 border rounded-lg">
                        <div className="w-10 text-center text-sm font-medium text-gray-500">
                          {index + 1}
                        </div>
                        <div className="flex-1">
                          <div className="font-medium">{tab.label}</div>
                          <div className="text-sm text-gray-500">
                            Clé: {tab.key} • {tab.isActive ? "Actif" : "Inactif"}
                          </div>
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