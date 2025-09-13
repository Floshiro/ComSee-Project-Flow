import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Save, Trash2, GripVertical, Settings2, Eye, EyeOff, Edit, Settings, X } from 'lucide-react';
import type { OnboardingTab, OnboardingFieldConfig, InsertOnboardingFieldConfig } from '@shared/schema';
import { insertOnboardingFieldConfigSchema } from "@shared/schema";

const fieldConfigFormSchema = insertOnboardingFieldConfigSchema.extend({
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

export default function OnboardingTabsAdmin() {
  const { toast } = useToast();
  const [tabs, setTabs] = useState<OnboardingTab[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingField, setEditingField] = useState<OnboardingFieldConfig | null>(null);
  const [selectedTab, setSelectedTab] = useState<string>("");
  const [activeTabView, setActiveTabView] = useState<string>("tabs");

  // Récupérer les onglets onboarding
  const { data: onboardingTabs, isLoading: isLoadingTabs } = useQuery({
    queryKey: ['/api/onboarding-tabs'],
    enabled: true,
  });

  // Récupérer les configurations de champs
  const { data: fieldConfigs, isLoading: isLoadingFields } = useQuery({
    queryKey: ["/api/onboarding-field-configs"],
  });

  useEffect(() => {
    if (onboardingTabs && Array.isArray(onboardingTabs)) {
      setTabs(onboardingTabs as OnboardingTab[]);
      // Définir le premier onglet actif comme sélectionné par défaut
      if (!selectedTab && onboardingTabs.length > 0) {
        const firstActiveTab = onboardingTabs.find((tab: any) => tab.isActive);
        if (firstActiveTab) {
          setSelectedTab(firstActiveTab.key);
        }
      }
    }
  }, [onboardingTabs, selectedTab]);

  // Form pour les champs
  const form = useForm<FieldConfigForm>({
    resolver: zodResolver(fieldConfigFormSchema),
    defaultValues: {
      fieldKey: "",
      label: "",
      type: "text",
      required: false,
      placeholder: "",
      options: "",
      tabSection: "launch",
      displayOrder: 0,
      isActive: true,
    },
  });

  // Mutations pour les onglets
  const createTab = useMutation({
    mutationFn: (data: Partial<OnboardingTab>) =>
      apiRequest('/api/onboarding-tabs', 'POST', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/onboarding-tabs'] });
      toast({
        title: 'Succès',
        description: 'Onglet créé avec succès',
      });
    },
    onError: () => {
      toast({
        title: 'Erreur',
        description: 'Impossible de créer l\'onglet',
        variant: 'destructive',
      });
    },
  });

  const updateTab = useMutation({
    mutationFn: ({ id, ...data }: Partial<OnboardingTab> & { id: number }) =>
      apiRequest(`/api/onboarding-tabs/${id}`, 'PUT', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/onboarding-tabs'] });
      toast({
        title: 'Succès',
        description: 'Onglet mis à jour avec succès',
      });
    },
    onError: () => {
      toast({
        title: 'Erreur',
        description: 'Impossible de mettre à jour l\'onglet',
        variant: 'destructive',
      });
    },
  });

  const deleteTab = useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/api/onboarding-tabs/${id}`, 'DELETE'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/onboarding-tabs'] });
      toast({
        title: 'Succès',
        description: 'Onglet supprimé avec succès',
      });
    },
    onError: () => {
      toast({
        title: 'Erreur',
        description: 'Impossible de supprimer l\'onglet',
        variant: 'destructive',
      });
    },
  });

  // Mutations pour les champs
  const createFieldMutation = useMutation({
    mutationFn: (data: InsertOnboardingFieldConfig) => 
      fetch("/api/onboarding-field-configs", { 
        method: "POST", 
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data) 
      }).then(res => res.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/onboarding-field-configs"] });
      toast({ title: "Champ créé avec succès" });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast({ title: "Erreur lors de la création", variant: "destructive" });
    },
  });

  const updateFieldMutation = useMutation({
    mutationFn: ({ id, ...data }: { id: number } & Partial<InsertOnboardingFieldConfig>) =>
      fetch(`/api/onboarding-field-configs/${id}`, { 
        method: "PUT", 
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data) 
      }).then(res => res.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/onboarding-field-configs"] });
      toast({ title: "Champ modifié avec succès" });
      setIsDialogOpen(false);
      setEditingField(null);
      form.reset();
    },
    onError: () => {
      toast({ title: "Erreur lors de la modification", variant: "destructive" });
    },
  });

  const deleteFieldMutation = useMutation({
    mutationFn: (id: number) => 
      fetch(`/api/onboarding-field-configs/${id}`, { method: "DELETE" }).then(res => res.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/onboarding-field-configs"] });
      toast({ title: "Champ supprimé avec succès" });
    },
    onError: () => {
      toast({ title: "Erreur lors de la suppression", variant: "destructive" });
    },
  });

  const handleAddTab = () => {
    const newTab = {
      key: `tab_${Date.now()}`,
      label: 'Nouvel onglet',
      displayOrder: tabs.length + 1,
      isActive: true,
    };
    createTab.mutate(newTab);
  };

  const handleUpdateTab = (tab: OnboardingTab, field: string, value: any) => {
    const updatedTabs = tabs.map(t =>
      t.id === tab.id ? { ...t, [field]: value } : t
    );
    setTabs(updatedTabs);
    
    // Envoyer la mise à jour au serveur avec debounce
    const timeoutId = setTimeout(() => {
      updateTab.mutate({ id: tab.id, [field]: value });
    }, 500);
    
    return () => clearTimeout(timeoutId);
  };

  const handleDeleteTab = (id: number) => {
    if (confirm('Êtes-vous sûr de vouloir supprimer cet onglet ?')) {
      deleteTab.mutate(id);
    }
  };

  const handleOpenFieldDialog = (field?: OnboardingFieldConfig) => {
    if (field) {
      setEditingField(field);
      form.reset({
        fieldKey: field.fieldKey,
        label: field.label,
        type: field.type,
        required: field.required ?? false,
        placeholder: field.placeholder ?? "",
        options: field.options ?? "",
        tabSection: field.tabSection,
        displayOrder: field.displayOrder ?? 0,
        isActive: field.isActive ?? true,
      });
    } else {
      setEditingField(null);
      form.reset();
    }
    setIsDialogOpen(true);
  };

  const onSubmitField = (data: FieldConfigForm) => {
    const { options, ...configData } = data;
    const finalData = {
      ...configData,
      options: options || null,
    };

    if (editingField) {
      updateFieldMutation.mutate({ id: editingField.id, ...finalData });
    } else {
      createFieldMutation.mutate(finalData as InsertOnboardingFieldConfig);
    }
  };

  const handleToggleFieldActive = (field: OnboardingFieldConfig) => {
    updateFieldMutation.mutate({
      id: field.id,
      isActive: !field.isActive,
    });
  };

  const handleDeleteField = (id: number) => {
    if (confirm("Êtes-vous sûr de vouloir supprimer ce champ ?")) {
      deleteFieldMutation.mutate(id);
    }
  };

  // Filtrer les champs par onglet
  const getFieldsForTab = (tabKey: string) => {
    if (!fieldConfigs) return [];
    return (fieldConfigs as OnboardingFieldConfig[])
      .filter(field => field.tabSection === tabKey)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  };

  const sortedTabs = tabs.sort((a, b) => a.displayOrder - b.displayOrder);

  if (isLoadingTabs || isLoadingFields) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>Configuration des onglets et champs d'onboarding</CardTitle>
          <CardDescription>
            Gérez les onglets et les champs du formulaire d'onboarding client
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTabView} onValueChange={setActiveTabView} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="tabs">Onglets</TabsTrigger>
              <TabsTrigger value="fields">Champs</TabsTrigger>
            </TabsList>

            <TabsContent value="tabs" className="space-y-4">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold">Gestion des onglets</h3>
                <Button onClick={handleAddTab} size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Ajouter un onglet
                </Button>
              </div>

              <div className="space-y-2">
                {sortedTabs.map((tab) => (
                  <Card key={tab.id} className="p-4">
                    <div className="flex items-center gap-4">
                      <GripVertical className="h-5 w-5 text-muted-foreground cursor-move" />
                      
                      <div className="flex-1 grid grid-cols-3 gap-4">
                        <div>
                          <Label className="text-xs">Clé unique</Label>
                          <Input
                            value={tab.key}
                            onChange={(e) => handleUpdateTab(tab, 'key', e.target.value)}
                            placeholder="ex: launch"
                            className="h-8 text-sm"
                          />
                        </div>
                        
                        <div>
                          <Label className="text-xs">Libellé</Label>
                          <Input
                            value={tab.label}
                            onChange={(e) => handleUpdateTab(tab, 'label', e.target.value)}
                            placeholder="ex: Lancement"
                            className="h-8 text-sm"
                          />
                        </div>
                        
                        <div>
                          <Label className="text-xs">Ordre d'affichage</Label>
                          <Input
                            type="number"
                            value={tab.displayOrder}
                            onChange={(e) => handleUpdateTab(tab, 'displayOrder', parseInt(e.target.value))}
                            className="h-8 text-sm"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Switch
                          checked={tab.isActive}
                          onCheckedChange={(checked) => handleUpdateTab(tab, 'isActive', checked)}
                        />
                        {tab.isActive ? (
                          <Eye className="h-4 w-4 text-green-600" />
                        ) : (
                          <EyeOff className="h-4 w-4 text-gray-400" />
                        )}
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteTab(tab.id)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="fields" className="space-y-4">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold">Configuration des champs</h3>
                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                  <DialogTrigger asChild>
                    <Button onClick={() => handleOpenFieldDialog()} size="sm">
                      <Plus className="h-4 w-4 mr-2" />
                      Ajouter un champ
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl">
                    <DialogHeader>
                      <DialogTitle>
                        {editingField ? "Modifier le champ" : "Ajouter un champ"}
                      </DialogTitle>
                      <DialogDescription>
                        Configurez les propriétés du champ de formulaire
                      </DialogDescription>
                    </DialogHeader>
                    <Form {...form}>
                      <form onSubmit={form.handleSubmit(onSubmitField)} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="fieldKey"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Clé du champ</FormLabel>
                                <FormControl>
                                  <Input placeholder="ex: projectTimeline" {...field} />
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
                                <FormLabel>Libellé</FormLabel>
                                <FormControl>
                                  <Input placeholder="ex: Calendrier du projet" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="type"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Type de champ</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                  <FormControl>
                                    <SelectTrigger>
                                      <SelectValue placeholder="Sélectionnez un type" />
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
                                <FormLabel>Onglet</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                  <FormControl>
                                    <SelectTrigger>
                                      <SelectValue placeholder="Sélectionnez un onglet" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    {sortedTabs
                                      .filter(tab => tab.isActive)
                                      .map((tab) => (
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
                        </div>

                        <FormField
                          control={form.control}
                          name="placeholder"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Placeholder</FormLabel>
                              <FormControl>
                                <Input 
                                  placeholder="Texte d'aide pour l'utilisateur" 
                                  {...field} 
                                  value={field.value ?? ""}
                                />
                              </FormControl>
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
                                    rows={4}
                                    {...field}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        )}

                        <div className="grid grid-cols-3 gap-4">
                          <FormField
                            control={form.control}
                            name="displayOrder"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Ordre d'affichage</FormLabel>
                                <FormControl>
                                  <Input 
                                    type="number" 
                                    {...field}
                                    value={field.value ?? 0}
                                    onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          
                          <FormField
                            control={form.control}
                            name="required"
                            render={({ field }) => (
                              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                                <div className="space-y-0.5">
                                  <FormLabel>Requis</FormLabel>
                                </div>
                                <FormControl>
                                  <Switch
                                    checked={field.value ?? false}
                                    onCheckedChange={field.onChange}
                                  />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                          
                          <FormField
                            control={form.control}
                            name="isActive"
                            render={({ field }) => (
                              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                                <div className="space-y-0.5">
                                  <FormLabel>Actif</FormLabel>
                                </div>
                                <FormControl>
                                  <Switch
                                    checked={field.value ?? false}
                                    onCheckedChange={field.onChange}
                                  />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                        </div>

                        <div className="flex justify-end space-x-2">
                          <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                            Annuler
                          </Button>
                          <Button type="submit">
                            {editingField ? "Modifier" : "Créer"}
                          </Button>
                        </div>
                      </form>
                    </Form>
                  </DialogContent>
                </Dialog>
              </div>

              <Tabs value={selectedTab} onValueChange={setSelectedTab} className="w-full">
                <TabsList className="grid grid-cols-3 lg:grid-cols-5 w-full">
                  {sortedTabs
                    .filter(tab => tab.isActive)
                    .map((tab) => (
                      <TabsTrigger key={tab.key} value={tab.key}>
                        {tab.label}
                      </TabsTrigger>
                    ))}
                </TabsList>

                {sortedTabs
                  .filter(tab => tab.isActive)
                  .map((tab) => (
                    <TabsContent key={tab.key} value={tab.key} className="space-y-4">
                      <div className="grid gap-4">
                        {getFieldsForTab(tab.key).map((field) => (
                          <Card key={field.id} className="p-4">
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="font-medium">{field.label}</span>
                                  <span className="text-xs text-muted-foreground">({field.fieldKey})</span>
                                  {field.required && (
                                    <span className="text-xs text-red-500">*</span>
                                  )}
                                </div>
                                <div className="text-sm text-muted-foreground">
                                  Type: {fieldTypes.find(t => t.value === field.type)?.label}
                                  {field.placeholder && ` • Placeholder: ${field.placeholder}`}
                                </div>
                                {field.options && (
                                  <div className="text-sm text-muted-foreground mt-1">
                                    Options: {field.options.split('\n').join(', ')}
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <Switch
                                  checked={field.isActive ?? false}
                                  onCheckedChange={() => handleToggleFieldActive(field)}
                                />
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleOpenFieldDialog(field)}
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleDeleteField(field.id)}
                                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </Card>
                        ))}
                        {getFieldsForTab(tab.key).length === 0 && (
                          <div className="text-center text-muted-foreground py-8">
                            Aucun champ configuré pour cet onglet
                          </div>
                        )}
                      </div>
                    </TabsContent>
                  ))}
              </Tabs>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}