import { useState } from "react";
import { Link } from "wouter";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SpaceModal } from "@/components/SpaceModal";
import { Plus, FolderOpen, Users, Settings, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { Space } from "@shared/schema";

export function Spaces() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  
  const { data: spaces = [], isLoading } = useQuery({
    queryKey: ["/api/spaces"],
    enabled: !!user,
  });

  const [isSpaceModalOpen, setIsSpaceModalOpen] = useState(false);

  const handleSpaceCreated = (newSpace: Space) => {
    queryClient.setQueryData(["/api/spaces"], (old: Space[] = []) => [...old, newSpace]);
    queryClient.invalidateQueries({ queryKey: ["/api/spaces"] });
  };

  const deleteSpaceMutation = useMutation({
    mutationFn: (spaceId: number) => apiRequest(`/api/spaces/${spaceId}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/spaces"] });
    },
  });

  const handleDeleteSpace = (e: React.MouseEvent, spaceId: number, spaceName: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (confirm(`Êtes-vous sûr de vouloir supprimer l'espace "${spaceName}" ? Cette action est irréversible et supprimera tous les projets associés.`)) {
      deleteSpaceMutation.mutate(spaceId);
    }
  };

  return (
    <Layout>
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-foreground">Espaces</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Organisez vos projets par espaces de travail
            </p>
          </div>
          <Button onClick={() => setIsSpaceModalOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Créer un Espace
          </Button>
        </div>

        {isLoading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="text-muted-foreground mt-4">Chargement des espaces...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {spaces.map((space) => (
            <Link key={space.id} href={`/spaces/${space.id}`}>
              <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: space.color }}
                      />
                      <CardTitle className="text-lg">{space.name}</CardTitle>
                    </div>
                    <div className="flex items-center gap-2">
                      <Settings className="h-4 w-4 text-muted-foreground" />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => handleDeleteSpace(e, space.id, space.name)}
                        className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4">
                    {space.description}
                  </p>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                      <div className="flex items-center">
                        <FolderOpen className="h-4 w-4 mr-1" />
                        3 projets
                      </div>
                      <div className="flex items-center">
                        <Users className="h-4 w-4 mr-1" />
                        2 membres
                      </div>
                    </div>
                    <Badge variant="secondary">Actif</Badge>
                  </div>
                </CardContent>
              </Card>
            </Link>
            ))}
          </div>
        )}

        {!isLoading && spaces.length === 0 && (
          <div className="text-center py-12">
            <div className="text-muted-foreground">
              <FolderOpen className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-medium mb-2">Aucun espace</h3>
              <p className="text-sm mb-4">
                Créez votre premier espace pour organiser vos projets
              </p>
              <Button onClick={() => setIsSpaceModalOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Créer un Espace
              </Button>
            </div>
          </div>
        )}
        
        <SpaceModal
          isOpen={isSpaceModalOpen}
          onClose={() => setIsSpaceModalOpen(false)}
          onSpaceCreated={handleSpaceCreated}
        />
      </div>
    </Layout>
  );
}