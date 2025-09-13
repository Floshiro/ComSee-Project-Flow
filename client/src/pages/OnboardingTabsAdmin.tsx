import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Save, Trash2, GripVertical, Settings2, Eye, EyeOff } from 'lucide-react';
import type { OnboardingTab } from '@shared/schema';

export default function OnboardingTabsAdmin() {
  const { toast } = useToast();
  const [tabs, setTabs] = useState<OnboardingTab[]>([]);

  // Récupérer les onglets onboarding
  const { data: onboardingTabs, isLoading } = useQuery({
    queryKey: ['/api/onboarding-tabs'],
    enabled: true,
  });

  useEffect(() => {
    if (onboardingTabs) {
      setTabs(onboardingTabs as OnboardingTab[]);
    }
  }, [onboardingTabs]);

  // Mutation pour créer un onglet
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

  // Mutation pour mettre à jour un onglet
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

  // Mutation pour supprimer un onglet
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
    setTimeout(() => {
      updateTab.mutate({ id: tab.id, [field]: value });
    }, 500);
  };

  const handleDeleteTab = (id: number) => {
    if (confirm('Êtes-vous sûr de vouloir supprimer cet onglet ?')) {
      deleteTab.mutate(id);
    }
  };

  const handleReorder = (dragIndex: number, dropIndex: number) => {
    const reorderedTabs = [...tabs];
    const [draggedTab] = reorderedTabs.splice(dragIndex, 1);
    reorderedTabs.splice(dropIndex, 0, draggedTab);
    
    // Mettre à jour les displayOrder
    const updatedTabs = reorderedTabs.map((tab, index) => ({
      ...tab,
      displayOrder: index + 1,
    }));
    
    setTabs(updatedTabs);
    
    // Envoyer les mises à jour au serveur
    updatedTabs.forEach(tab => {
      updateTab.mutate({ id: tab.id, displayOrder: tab.displayOrder });
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Settings2 className="h-8 w-8" />
          Gestion des onglets Onboarding
        </h1>
        <p className="text-muted-foreground mt-2">
          Configurez les onglets qui apparaissent dans la phase d'onboarding
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Onglets configurés</span>
            <Button onClick={handleAddTab} size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Ajouter un onglet
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {tabs.map((tab, index) => (
              <div
                key={tab.id}
                className="flex items-center gap-4 p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('dragIndex', index.toString());
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const dragIndex = parseInt(e.dataTransfer.getData('dragIndex'));
                  handleReorder(dragIndex, index);
                }}
              >
                <GripVertical className="h-5 w-5 text-muted-foreground cursor-move" />
                
                <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor={`key-${tab.id}`} className="text-xs">
                      Clé unique
                    </Label>
                    <Input
                      id={`key-${tab.id}`}
                      value={tab.key}
                      onChange={(e) => handleUpdateTab(tab, 'key', e.target.value)}
                      placeholder="Ex: launch"
                      className="mt-1"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor={`label-${tab.id}`} className="text-xs">
                      Libellé affiché
                    </Label>
                    <Input
                      id={`label-${tab.id}`}
                      value={tab.label}
                      onChange={(e) => handleUpdateTab(tab, 'label', e.target.value)}
                      placeholder="Ex: Lancement"
                      className="mt-1"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor={`icon-${tab.id}`} className="text-xs">
                      Icône (optionnel)
                    </Label>
                    <Input
                      id={`icon-${tab.id}`}
                      value={tab.icon || ''}
                      onChange={(e) => handleUpdateTab(tab, 'icon', e.target.value)}
                      placeholder="Ex: Rocket"
                      className="mt-1"
                    />
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-2">
                    {tab.isActive ? (
                      <Eye className="h-4 w-4 text-green-600" />
                    ) : (
                      <EyeOff className="h-4 w-4 text-muted-foreground" />
                    )}
                    <Switch
                      checked={tab.isActive ?? false}
                      onCheckedChange={(checked) => handleUpdateTab(tab, 'isActive', checked)}
                    />
                  </div>
                  
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDeleteTab(tab.id)}
                    className="text-destructive hover:text-destructive/90"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
            
            {tabs.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                Aucun onglet configuré. Cliquez sur "Ajouter un onglet" pour commencer.
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="mt-6 p-4 bg-muted rounded-lg">
        <h3 className="font-semibold mb-2">Instructions</h3>
        <ul className="space-y-1 text-sm text-muted-foreground">
          <li>• Les onglets apparaîtront dans l'ordre défini ici</li>
          <li>• Glissez-déposez les onglets pour les réorganiser</li>
          <li>• La clé unique doit être en minuscules sans espaces (ex: launch, planning)</li>
          <li>• Les onglets désactivés ne seront pas affichés dans les formulaires</li>
          <li>• Les noms d'icônes doivent correspondre aux icônes Lucide React</li>
        </ul>
      </div>
    </div>
  );
}