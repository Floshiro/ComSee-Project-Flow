import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Edit, Trash2, Menu, MoveUp, MoveDown, Users } from "lucide-react";
import { Link } from "wouter";
import type { MenuItem } from "@shared/schema";
import * as Icons from "lucide-react";

// Available icons from lucide-react
const AVAILABLE_ICONS = [
  "Home", "CheckSquare", "Calendar", "Users", "Building2", "Package",
  "Shield", "FolderOpen", "Settings", "Webhook", "Sliders", "FileText",
  "Lightbulb", "Lock", "LayoutList", "Menu", "Grid3X3", "Mail",
  "LogOut", "Plus", "Edit", "Trash2", "Search", "Bell", "MessageCircle"
];

export default function MenuAdministration() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [formData, setFormData] = useState({
    type: "link" as "link" | "section",
    label: "",
    path: "",
    icon: "Menu",
    order: 0,
    parentId: null as number | null,
    isVisible: true,
    roleScope: ["admin", "collaborator"] as string[],
  });

  const { data: menuItems = [], isLoading } = useQuery<(MenuItem & { children?: MenuItem[] })[]>({
    queryKey: ["/api/menu-items/all"],
  });

  const invalidateMenuQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/menu-items/all"] });
    queryClient.invalidateQueries({ queryKey: ["/api/menu-items"] });
  };

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      return await apiRequest("POST", "/api/menu-items", data);
    },
    onSuccess: () => {
      invalidateMenuQueries();
      toast({ title: "Élément de menu créé avec succès" });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({ title: "Erreur lors de la création", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<typeof formData> }) => {
      return await apiRequest("PATCH", `/api/menu-items/${id}`, data);
    },
    onSuccess: () => {
      invalidateMenuQueries();
      toast({ title: "Élément de menu mis à jour" });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({ title: "Erreur lors de la mise à jour", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest("DELETE", `/api/menu-items/${id}`);
    },
    onSuccess: () => {
      invalidateMenuQueries();
      toast({ title: "Élément supprimé" });
    },
    onError: (error: any) => {
      const message = error.message || "Erreur lors de la suppression";
      toast({ title: message, variant: "destructive" });
    },
  });

  const moveItemMutation = useMutation({
    mutationFn: async ({ id, direction, isSection }: { id: number; direction: "up" | "down"; isSection?: boolean }) => {
      // Find the item and its siblings (items with same parent)
      let currentItem: MenuItem | undefined;
      let siblings: MenuItem[] = [];
      
      if (isSection) {
        // Moving a section - siblings are other root sections
        siblings = menuItems.map(m => ({ ...m, children: undefined })) as MenuItem[];
        currentItem = siblings.find(item => item.id === id);
      } else {
        // Moving a child item - find in parent's children
        for (const section of menuItems) {
          if (section.children) {
            const found = section.children.find(c => c.id === id);
            if (found) {
              currentItem = found;
              siblings = section.children;
              break;
            }
          }
        }
      }
      
      if (!currentItem || siblings.length === 0) return;
      
      // Sort siblings by order
      const sortedSiblings = [...siblings].sort((a, b) => a.order - b.order);
      const currentIndex = sortedSiblings.findIndex(item => item.id === id);
      const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;

      if (targetIndex < 0 || targetIndex >= sortedSiblings.length) return;

      const updates = [
        { id: sortedSiblings[currentIndex].id, parentId: sortedSiblings[currentIndex].parentId, order: sortedSiblings[targetIndex].order },
        { id: sortedSiblings[targetIndex].id, parentId: sortedSiblings[targetIndex].parentId, order: sortedSiblings[currentIndex].order },
      ];

      return await apiRequest("POST", "/api/menu-items/reorder", updates);
    },
    onSuccess: () => {
      invalidateMenuQueries();
      toast({ title: "Ordre mis à jour" });
    },
  });

  const resetForm = () => {
    setFormData({
      type: "link",
      label: "",
      path: "",
      icon: "Menu",
      order: 0,
      parentId: null,
      isVisible: true,
      roleScope: ["admin", "collaborator"],
    });
    setEditingItem(null);
  };

  const handleEdit = (item: MenuItem) => {
    setEditingItem(item);
    setFormData({
      type: item.type as "link" | "section",
      label: item.label,
      path: item.path || "",
      icon: item.icon,
      order: item.order,
      parentId: item.parentId,
      isVisible: item.isVisible,
      roleScope: item.roleScope,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (editingItem) {
      updateMutation.mutate({ id: editingItem.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const getIconComponent = (iconName: string): React.ComponentType<{ className?: string }> => {
    const Icon = Icons[iconName as keyof typeof Icons] as React.ComponentType<{ className?: string }>;
    return Icon || Icons.Menu;
  };
  
  const IconComponent = getIconComponent(formData.icon);

  const sections = menuItems.filter(item => item.type === "section");

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Administration du Menu</h1>
          <p className="text-muted-foreground mt-1">
            Gérez les éléments du menu vertical de l'application
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/user-menu-permissions">
            <Button variant="outline">
              <Users className="mr-2 h-4 w-4" />
              Permissions par utilisateur
            </Button>
          </Link>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={resetForm} data-testid="button-add-menu-item">
              <Plus className="mr-2 h-4 w-4" />
              Nouvel élément
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{editingItem ? "Modifier l'élément" : "Nouvel élément de menu"}</DialogTitle>
              <DialogDescription>
                Configurez les propriétés de l'élément de menu
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4">
              <div>
                <Label>Type</Label>
                <Select value={formData.type} onValueChange={(value: "link" | "section") => setFormData({ ...formData, type: value })}>
                  <SelectTrigger data-testid="select-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="link">Lien</SelectItem>
                    <SelectItem value="section">Section</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Libellé</Label>
                <Input
                  value={formData.label}
                  onChange={(e) => setFormData({ ...formData, label: e.target.value })}
                  placeholder="Ex: Tableau de Bord"
                  data-testid="input-label"
                />
              </div>

              {formData.type === "link" && (
                <div>
                  <Label>Chemin (URL)</Label>
                  <Input
                    value={formData.path}
                    onChange={(e) => setFormData({ ...formData, path: e.target.value })}
                    placeholder="/my-page"
                    data-testid="input-path"
                  />
                </div>
              )}

              <div>
                <Label>Icône</Label>
                <Select value={formData.icon} onValueChange={(value) => setFormData({ ...formData, icon: value })}>
                  <SelectTrigger data-testid="select-icon">
                    <SelectValue>
                      <div className="flex items-center">
                        <IconComponent className="mr-2 h-4 w-4" />
                        {formData.icon}
                      </div>
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px]">
                    {AVAILABLE_ICONS.map(iconName => {
                      const Icon = getIconComponent(iconName);
                      return (
                        <SelectItem key={iconName} value={iconName}>
                          <div className="flex items-center">
                            <Icon className="mr-2 h-4 w-4" />
                            {iconName}
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Section parente</Label>
                <Select 
                  value={formData.parentId?.toString() || "none"} 
                  onValueChange={(value) => setFormData({ ...formData, parentId: value === "none" ? null : parseInt(value) })}
                >
                  <SelectTrigger data-testid="select-parent">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucune (niveau racine)</SelectItem>
                    {sections.map(section => (
                      <SelectItem key={section.id} value={section.id.toString()}>
                        {section.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between">
                <Label>Visible</Label>
                <Switch
                  checked={formData.isVisible}
                  onCheckedChange={(checked) => setFormData({ ...formData, isVisible: checked })}
                  data-testid="switch-visible"
                />
              </div>

              <div>
                <Label>Rôles autorisés</Label>
                <div className="flex gap-2 mt-2">
                  {["admin", "collaborator", "client"].map(role => (
                    <label key={role} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={formData.roleScope.includes(role)}
                        onChange={(e) => {
                          const newRoles = e.target.checked
                            ? [...formData.roleScope, role]
                            : formData.roleScope.filter(r => r !== role);
                          setFormData({ ...formData, roleScope: newRoles });
                        }}
                        data-testid={`checkbox-role-${role}`}
                      />
                      {role}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                Annuler
              </Button>
              <Button onClick={handleSubmit} disabled={!formData.label} data-testid="button-submit">
                {editingItem ? "Mettre à jour" : "Créer"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Éléments du menu</CardTitle>
            <CardDescription>
              Gérez l'ordre et les propriétés des éléments de menu
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {menuItems.map(item => (
                <div key={item.id}>
                  <div className="flex items-center justify-between p-3 border rounded-lg hover:bg-accent/50 transition">
                    <div className="flex items-center gap-3">
                      {(() => {
                        const ItemIcon = getIconComponent(item.icon);
                        return <ItemIcon className="h-4 w-4 text-muted-foreground" />;
                      })()}
                      <div>
                        <div className="font-medium">{item.label}</div>
                        {item.path && (
                          <div className="text-sm text-muted-foreground">{item.path}</div>
                        )}
                      </div>
                      {item.type === "section" && (
                        <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded">Section</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => moveItemMutation.mutate({ id: item.id, direction: "up", isSection: true })}
                        data-testid={`button-move-up-${item.id}`}
                      >
                        <MoveUp className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => moveItemMutation.mutate({ id: item.id, direction: "down", isSection: true })}
                        data-testid={`button-move-down-${item.id}`}
                      >
                        <MoveDown className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(item)}
                        data-testid={`button-edit-${item.id}`}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteMutation.mutate(item.id)}
                        data-testid={`button-delete-${item.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>

                  {item.children && item.children.length > 0 && (
                    <div className="ml-8 space-y-2 mt-2">
                      {item.children.map(child => (
                        <div key={child.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-accent/50 transition bg-muted/30">
                          <div className="flex items-center gap-3">
                            {(() => {
                              const ChildIcon = getIconComponent(child.icon);
                              return <ChildIcon className="h-4 w-4 text-muted-foreground" />;
                            })()}
                            <div>
                              <div className="font-medium">{child.label}</div>
                              {child.path && (
                                <div className="text-sm text-muted-foreground">{child.path}</div>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => moveItemMutation.mutate({ id: child.id, direction: "up" })}
                              data-testid={`button-move-up-${child.id}`}
                            >
                              <MoveUp className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => moveItemMutation.mutate({ id: child.id, direction: "down" })}
                              data-testid={`button-move-down-${child.id}`}
                            >
                              <MoveDown className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEdit(child)}
                              data-testid={`button-edit-${child.id}`}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => deleteMutation.mutate(child.id)}
                              data-testid={`button-delete-${child.id}`}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
