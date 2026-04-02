import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Users, Eye, EyeOff, Save, ChevronDown, ChevronRight } from "lucide-react";
import type { MenuItem } from "@shared/schema";

interface TeamUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
}

interface UserMenuOverride {
  id: number;
  userId: string;
  menuItemId: number;
  isHidden: boolean;
}

interface MenuItemWithChildren extends MenuItem {
  children?: MenuItemWithChildren[];
}

export default function UserMenuPermissions() {
  const { toast } = useToast();
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [localHidden, setLocalHidden] = useState<Set<number>>(new Set());
  const [expandedSections, setExpandedSections] = useState<Set<number>>(new Set());

  const { data: users = [], isLoading: usersLoading } = useQuery<TeamUser[]>({
    queryKey: ["/api/team/users"],
  });

  const { data: allMenuItems = [], isLoading: menuLoading } = useQuery<MenuItemWithChildren[]>({
    queryKey: ["/api/menu-items/all"],
  });

  const { data: overrides = [], isLoading: overridesLoading } = useQuery<UserMenuOverride[]>({
    queryKey: ["/api/menu-items/user-overrides", selectedUserId],
    enabled: !!selectedUserId,
    queryFn: async () => {
      if (!selectedUserId) return [];
      const res = await fetch(`/api/menu-items/user-overrides/${encodeURIComponent(selectedUserId)}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch overrides");
      return res.json();
    },
  });

  // Auto-expand all sections when menu items load
  useEffect(() => {
    if (allMenuItems.length > 0) {
      const sectionIds = allMenuItems.filter(i => i.type === "section").map(i => i.id);
      setExpandedSections(new Set(sectionIds));
    }
  }, [allMenuItems.length]);

  const selectUser = (userId: string) => {
    setSelectedUserId(userId);
    setLocalHidden(new Set());
  };

  // Sync localHidden when overrides change
  const overridesKey = overrides.map(o => o.menuItemId).join(",");
  const [lastOverridesKey, setLastOverridesKey] = useState<string>("");
  if (overridesKey !== lastOverridesKey && selectedUserId) {
    setLastOverridesKey(overridesKey);
    setLocalHidden(new Set(overrides.filter(o => o.isHidden).map(o => o.menuItemId)));
  }

  const saveMutation = useMutation({
    mutationFn: async ({ userId, hiddenItemIds }: { userId: string; hiddenItemIds: number[] }) => {
      return apiRequest("POST", `/api/menu-items/user-overrides/${encodeURIComponent(userId)}/bulk`, { hiddenItemIds });
    },
    onSuccess: () => {
      toast({ title: "Permissions sauvegardées", description: "Le menu de cet utilisateur a été mis à jour." });
      queryClient.invalidateQueries({ queryKey: ["/api/menu-items/user-overrides", selectedUserId] });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de sauvegarder les permissions.", variant: "destructive" });
    },
  });

  const toggleItem = (itemId: number) => {
    setLocalHidden(prev => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
  };

  const toggleSection = (sectionId: number) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }
      return next;
    });
  };

  const handleSave = () => {
    if (!selectedUserId) return;
    saveMutation.mutate({ userId: selectedUserId, hiddenItemIds: Array.from(localHidden) });
  };

  const selectedUser = users.find(u => u.id === selectedUserId);

  const getRoleBadgeColor = (role: string) => {
    if (role === "admin") return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300";
    if (role === "collaborator") return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300";
    return "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300";
  };

  const getRoleLabel = (role: string) => {
    if (role === "admin") return "Admin";
    if (role === "collaborator") return "Collaborateur";
    return "Client";
  };

  // Flatten all menu items from hierarchy for counting
  const flattenItems = (items: MenuItemWithChildren[]): MenuItemWithChildren[] => {
    return items.reduce<MenuItemWithChildren[]>((acc, item) => {
      acc.push(item);
      if (item.children) acc.push(...flattenItems(item.children));
      return acc;
    }, []);
  };
  const allFlat = flattenItems(allMenuItems);
  const totalLinks = allFlat.filter(i => i.type === "link").length;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Permissions du menu par utilisateur</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">
          Personnalisez les éléments du menu visibles pour chaque utilisateur.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* User list */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="w-4 h-4" />
              Utilisateurs
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {usersLoading ? (
              <div className="flex justify-center p-6"><Loader2 className="animate-spin w-5 h-5" /></div>
            ) : (
              <ul className="divide-y divide-gray-100 dark:divide-gray-700">
                {users.map(user => {
                  const isSelected = user.id === selectedUserId;
                  return (
                    <li key={user.id}>
                      <button
                        onClick={() => selectUser(user.id)}
                        className={`w-full text-left px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors ${
                          isSelected ? "bg-blue-50 dark:bg-blue-900/20 border-r-2 border-blue-500" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className={`text-sm font-medium ${isSelected ? "text-blue-700 dark:text-blue-300" : "text-gray-900 dark:text-white"}`}>
                              {user.firstName} {user.lastName}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{user.email}</p>
                          </div>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getRoleBadgeColor(user.role)}`}>
                            {getRoleLabel(user.role)}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Menu permissions editor */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  {selectedUser
                    ? `Menu de ${selectedUser.firstName} ${selectedUser.lastName}`
                    : "Sélectionnez un utilisateur"}
                </CardTitle>
                {selectedUser && (
                  <CardDescription>
                    {totalLinks - localHidden.size} éléments visibles sur {totalLinks}
                  </CardDescription>
                )}
              </div>
              {selectedUser && (
                <Button onClick={handleSave} disabled={saveMutation.isPending} size="sm">
                  {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                  Sauvegarder
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {!selectedUser ? (
              <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>Choisissez un utilisateur pour configurer son menu</p>
              </div>
            ) : menuLoading || overridesLoading ? (
              <div className="flex justify-center p-8"><Loader2 className="animate-spin w-6 h-6" /></div>
            ) : (
              <div className="space-y-2">
                {allMenuItems.map(section => {
                  const isExpanded = expandedSections.has(section.id);
                  const sectionLinks = section.children?.filter(c => c.type === "link") ?? [];

                  if (section.type === "section") {
                    const hiddenCount = sectionLinks.filter(c => localHidden.has(c.id)).length;
                    return (
                      <div key={section.id} className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                        <button
                          onClick={() => toggleSection(section.id)}
                          className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 dark:bg-gray-800/50 hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            {isExpanded ? <ChevronDown className="w-4 h-4 text-gray-500" /> : <ChevronRight className="w-4 h-4 text-gray-500" />}
                            <span className="font-medium text-sm text-gray-700 dark:text-gray-300">{section.label}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {hiddenCount > 0 && (
                              <span className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 px-2 py-0.5 rounded-full">
                                {hiddenCount} masqué{hiddenCount > 1 ? "s" : ""}
                              </span>
                            )}
                            <span className="text-xs text-gray-400">{sectionLinks.length} élément{sectionLinks.length > 1 ? "s" : ""}</span>
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="divide-y divide-gray-100 dark:divide-gray-700">
                            {sectionLinks.length === 0 ? (
                              <p className="px-6 py-3 text-xs text-gray-400">Aucun élément</p>
                            ) : (
                              sectionLinks.map(child => {
                                const isHidden = localHidden.has(child.id);
                                return (
                                  <div
                                    key={child.id}
                                    className={`flex items-center justify-between px-6 py-3 transition-colors ${
                                      isHidden ? "opacity-50 bg-gray-50/50 dark:bg-gray-800/20" : "bg-white dark:bg-gray-800/0"
                                    }`}
                                  >
                                    <div className="flex items-center gap-3">
                                      {isHidden
                                        ? <EyeOff className="w-4 h-4 text-gray-400" />
                                        : <Eye className="w-4 h-4 text-green-500" />
                                      }
                                      <span className={`text-sm ${isHidden ? "line-through text-gray-400" : "text-gray-800 dark:text-gray-200"}`}>
                                        {child.label}
                                      </span>
                                      {child.path && (
                                        <span className="text-xs text-gray-400 font-mono">{child.path}</span>
                                      )}
                                    </div>
                                    <Switch
                                      checked={!isHidden}
                                      onCheckedChange={() => toggleItem(child.id)}
                                    />
                                  </div>
                                );
                              })
                            )}
                          </div>
                        )}
                      </div>
                    );
                  }

                  // Root-level link (not in a section)
                  if (section.type === "link") {
                    const isHidden = localHidden.has(section.id);
                    return (
                      <div
                        key={section.id}
                        className={`flex items-center justify-between px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-lg transition-colors ${
                          isHidden ? "opacity-50" : ""
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          {isHidden
                            ? <EyeOff className="w-4 h-4 text-gray-400" />
                            : <Eye className="w-4 h-4 text-green-500" />
                          }
                          <span className={`text-sm ${isHidden ? "line-through text-gray-400" : "text-gray-800 dark:text-gray-200"}`}>
                            {section.label}
                          </span>
                        </div>
                        <Switch
                          checked={!isHidden}
                          onCheckedChange={() => toggleItem(section.id)}
                        />
                      </div>
                    );
                  }

                  return null;
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
