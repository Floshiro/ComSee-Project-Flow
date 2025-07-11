import { useState } from "react";
import { Link } from "wouter";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SpaceModal } from "@/components/SpaceModal";
import { Plus, FolderOpen, Users, Settings } from "lucide-react";
import type { Space } from "@shared/schema";

export function Spaces() {
  const [spaces, setSpaces] = useState<Space[]>([
    {
      id: 1,
      name: "Marketing",
      description: "Tous les projets marketing et communication",
      color: "#FF6B6B",
      ownerId: "demo-user",
      createdAt: new Date("2024-01-01"),
      updatedAt: new Date("2024-01-15"),
    },
    {
      id: 2,
      name: "Développement",
      description: "Projets de développement logiciel",
      color: "#4ECDC4",
      ownerId: "demo-user",
      createdAt: new Date("2024-01-10"),
      updatedAt: new Date("2024-01-20"),
    },
    {
      id: 3,
      name: "Design",
      description: "Projets de design et UX/UI",
      color: "#45B7D1",
      ownerId: "demo-user",
      createdAt: new Date("2024-01-05"),
      updatedAt: new Date("2024-01-25"),
    },
  ]);

  const [isSpaceModalOpen, setIsSpaceModalOpen] = useState(false);

  const handleSpaceCreated = (newSpace: Space) => {
    setSpaces([...spaces, newSpace]);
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
                    <Settings className="h-4 w-4 text-muted-foreground" />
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

        {spaces.length === 0 && (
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
        
        {/* Space Modal */}
        <SpaceModal
          isOpen={isSpaceModalOpen}
          onClose={() => setIsSpaceModalOpen(false)}
          onSpaceCreated={handleSpaceCreated}
        />
      </div>
    </Layout>
  );
}