import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { 
  Zap, Plus, Play, Pause, Trash2, Settings, History,
  Mail, MessageSquare, Calendar, CheckSquare, Bell
} from "lucide-react";
import type { AutomationRecipe, AutomationLog } from "@shared/schema";

const TRIGGER_TYPES = [
  { value: "task_status_change", label: "Changement de statut de tâche", icon: CheckSquare },
  { value: "task_created", label: "Nouvelle tâche créée", icon: Plus },
  { value: "task_assigned", label: "Tâche assignée", icon: CheckSquare },
  { value: "publication_status_change", label: "Changement de statut de publication", icon: Bell },
  { value: "date_reached", label: "Date atteinte", icon: Calendar },
  { value: "backlink_alert", label: "Alerte backlink", icon: Bell },
];

const ACTION_TYPES = [
  { value: "send_email", label: "Envoyer un email", icon: Mail },
  { value: "send_google_chat", label: "Message Google Chat", icon: MessageSquare },
  { value: "create_task", label: "Créer une tâche", icon: Plus },
  { value: "update_task_status", label: "Mettre à jour le statut", icon: CheckSquare },
  { value: "sync_calendar", label: "Synchroniser calendrier", icon: Calendar },
  { value: "create_notification", label: "Créer une notification", icon: Bell },
];

export default function AutomationBuilder() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newRecipe, setNewRecipe] = useState({
    name: "",
    description: "",
    triggerType: "",
    triggerConfig: {} as any,
    actions: [] as any[],
  });
  const [selectedAction, setSelectedAction] = useState("");

  const { data: recipes, isLoading } = useQuery<AutomationRecipe[]>({
    queryKey: ["/api/automation/recipes"],
  });

  const { data: logs } = useQuery<AutomationLog[]>({
    queryKey: ["/api/automation/logs"],
  });

  const createRecipeMutation = useMutation({
    mutationFn: async (data: any) => apiRequest("POST", "/api/automation/recipes", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/automation/recipes"] });
      setIsDialogOpen(false);
      setNewRecipe({ name: "", description: "", triggerType: "", triggerConfig: {}, actions: [] });
      toast({ title: "Recette créée" });
    },
  });

  const toggleRecipeMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("PATCH", `/api/automation/recipes/${id}/toggle`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/automation/recipes"] });
      toast({ title: "État modifié" });
    },
  });

  const deleteRecipeMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/automation/recipes/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/automation/recipes"] });
      toast({ title: "Recette supprimée" });
    },
  });

  const testRecipeMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("POST", `/api/automation/test/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/automation/logs"] });
      toast({ title: "Test exécuté avec succès" });
    },
  });

  const addAction = () => {
    if (!selectedAction) return;
    setNewRecipe({
      ...newRecipe,
      actions: [...newRecipe.actions, { type: selectedAction, config: {} }],
    });
    setSelectedAction("");
  };

  const removeAction = (index: number) => {
    setNewRecipe({
      ...newRecipe,
      actions: newRecipe.actions.filter((_, i) => i !== index),
    });
  };

  const handleCreateRecipe = () => {
    if (!newRecipe.name || !newRecipe.triggerType) {
      toast({ title: "Erreur", description: "Nom et déclencheur requis", variant: "destructive" });
      return;
    }
    createRecipeMutation.mutate(newRecipe);
  };

  const getTriggerIcon = (type: string) => {
    const trigger = TRIGGER_TYPES.find(t => t.value === type);
    return trigger ? <trigger.icon className="w-4 h-4" /> : <Zap className="w-4 h-4" />;
  };

  const getTriggerLabel = (type: string) => {
    const trigger = TRIGGER_TYPES.find(t => t.value === type);
    return trigger?.label || type;
  };

  const getActionIcon = (type: string) => {
    const action = ACTION_TYPES.find(a => a.value === type);
    return action ? <action.icon className="w-4 h-4" /> : <Zap className="w-4 h-4" />;
  };

  const getActionLabel = (type: string) => {
    const action = ACTION_TYPES.find(a => a.value === type);
    return action?.label || type;
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Zap className="h-8 w-8 text-yellow-500" />
            Automatisations
          </h1>
          <p className="text-muted-foreground">Créez des workflows automatiques sans code</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-automation">
              <Plus className="w-4 h-4 mr-2" />
              Nouvelle automatisation
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Créer une automatisation</DialogTitle>
            </DialogHeader>
            <div className="space-y-6">
              <div className="space-y-4">
                <div>
                  <Label>Nom</Label>
                  <Input 
                    placeholder="Ex: Notification de publication"
                    value={newRecipe.name}
                    onChange={(e) => setNewRecipe({ ...newRecipe, name: e.target.value })}
                    data-testid="input-recipe-name"
                  />
                </div>
                <div>
                  <Label>Description</Label>
                  <Textarea 
                    placeholder="Décrivez ce que fait cette automatisation..."
                    value={newRecipe.description}
                    onChange={(e) => setNewRecipe({ ...newRecipe, description: e.target.value })}
                    data-testid="input-recipe-description"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <Label className="text-lg font-semibold">Déclencheur</Label>
                <Select 
                  value={newRecipe.triggerType} 
                  onValueChange={(v) => setNewRecipe({ ...newRecipe, triggerType: v })}
                >
                  <SelectTrigger data-testid="select-trigger-type">
                    <SelectValue placeholder="Quand déclencher..." />
                  </SelectTrigger>
                  <SelectContent>
                    {TRIGGER_TYPES.map((trigger) => (
                      <SelectItem key={trigger.value} value={trigger.value}>
                        <div className="flex items-center gap-2">
                          <trigger.icon className="w-4 h-4" />
                          {trigger.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-4">
                <Label className="text-lg font-semibold">Actions</Label>
                <div className="flex gap-2">
                  <Select value={selectedAction} onValueChange={setSelectedAction}>
                    <SelectTrigger className="flex-1" data-testid="select-action-type">
                      <SelectValue placeholder="Ajouter une action..." />
                    </SelectTrigger>
                    <SelectContent>
                      {ACTION_TYPES.map((action) => (
                        <SelectItem key={action.value} value={action.value}>
                          <div className="flex items-center gap-2">
                            <action.icon className="w-4 h-4" />
                            {action.label}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button onClick={addAction} variant="outline" data-testid="button-add-action">
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                
                {newRecipe.actions.length > 0 && (
                  <div className="space-y-2">
                    {newRecipe.actions.map((action, index) => (
                      <div key={index} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{index + 1}</Badge>
                          {getActionIcon(action.type)}
                          <span>{getActionLabel(action.type)}</span>
                        </div>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => removeAction(index)}
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <Button 
                className="w-full" 
                onClick={handleCreateRecipe}
                disabled={createRecipeMutation.isPending}
                data-testid="button-save-recipe"
              >
                Créer l'automatisation
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="recipes">
        <TabsList>
          <TabsTrigger value="recipes" data-testid="tab-recipes">
            <Zap className="w-4 h-4 mr-2" />
            Automatisations
          </TabsTrigger>
          <TabsTrigger value="logs" data-testid="tab-logs">
            <History className="w-4 h-4 mr-2" />
            Historique
          </TabsTrigger>
        </TabsList>

        <TabsContent value="recipes">
          <div className="grid gap-4">
            {isLoading ? (
              <Card>
                <CardContent className="py-8 text-center">
                  Chargement...
                </CardContent>
              </Card>
            ) : recipes?.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  Aucune automatisation créée
                </CardContent>
              </Card>
            ) : (
              recipes?.map((recipe) => (
                <Card key={recipe.id} data-testid={`card-recipe-${recipe.id}`}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <div>
                      <CardTitle className="text-lg flex items-center gap-2">
                        {getTriggerIcon(recipe.triggerType)}
                        {recipe.name}
                      </CardTitle>
                      <CardDescription>{recipe.description}</CardDescription>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <Switch 
                          checked={recipe.isActive ?? false}
                          onCheckedChange={() => toggleRecipeMutation.mutate(recipe.id)}
                          data-testid={`switch-recipe-${recipe.id}`}
                        />
                        <span className="text-sm text-muted-foreground">
                          {recipe.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => testRecipeMutation.mutate(recipe.id)}
                        data-testid={`button-test-recipe-${recipe.id}`}
                      >
                        <Play className="w-4 h-4 mr-1" />
                        Tester
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => deleteRecipeMutation.mutate(recipe.id)}
                        data-testid={`button-delete-recipe-${recipe.id}`}
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span>Déclencheur: {getTriggerLabel(recipe.triggerType)}</span>
                      <span>|</span>
                      <span>Actions: {(recipe.actions as any[])?.length || 0}</span>
                      <span>|</span>
                      <span>Exécutions: {recipe.executionCount || 0}</span>
                      {recipe.lastExecutedAt && (
                        <>
                          <span>|</span>
                          <span>Dernière: {new Date(recipe.lastExecutedAt).toLocaleString("fr-FR")}</span>
                        </>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="logs">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Recette</TableHead>
                    <TableHead>Déclencheur</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Détails</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs?.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                        Aucun historique
                      </TableCell>
                    </TableRow>
                  ) : (
                    logs?.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell>
                          {new Date(log.executedAt!).toLocaleString("fr-FR")}
                        </TableCell>
                        <TableCell>
                          {recipes?.find(r => r.id === log.recipeId)?.name || `#${log.recipeId}`}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{log.triggerEntity}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge className={log.status === "success" ? "bg-green-500" : "bg-red-500"}>
                            {log.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate">
                          {log.errorMessage || JSON.stringify(log.actionsExecuted)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
