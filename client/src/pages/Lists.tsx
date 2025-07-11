import { useState } from "react";
import { Link, useParams } from "wouter";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, List, CheckSquare, Users, ArrowLeft } from "lucide-react";
import type { List as ListType, Project } from "@shared/schema";

export function Lists() {
  const { projectId } = useParams<{ projectId: string }>();
  const [lists, setLists] = useState<ListType[]>([
    {
      id: 1,
      name: "À Faire",
      description: "Tâches à commencer",
      color: "#EF4444",
      projectId: parseInt(projectId || "1"),
      position: 0,
      createdAt: new Date("2024-01-15"),
      updatedAt: new Date("2024-01-15"),
    },
    {
      id: 2,
      name: "En Cours",
      description: "Tâches en développement",
      color: "#F59E0B",
      projectId: parseInt(projectId || "1"),
      position: 1,
      createdAt: new Date("2024-01-15"),
      updatedAt: new Date("2024-01-20"),
    },
    {
      id: 3,
      name: "Terminées",
      description: "Tâches complétées",
      color: "#10B981",
      projectId: parseInt(projectId || "1"),
      position: 2,
      createdAt: new Date("2024-01-15"),
      updatedAt: new Date("2024-01-25"),
    },
  ]);

  const [project] = useState<Project>({
    id: parseInt(projectId || "1"),
    name: "Site Web E-commerce",
    description: "Développement d'une plateforme de vente en ligne moderne",
    color: "#3B82F6",
    status: "active",
    ownerId: "demo-user",
    spaceId: 1,
    createdAt: new Date("2024-01-15"),
    updatedAt: new Date("2024-01-20"),
  });

  const [isCreating, setIsCreating] = useState(false);

  const handleCreateList = () => {
    setIsCreating(true);
    // Simulate list creation
    setTimeout(() => {
      const newList: ListType = {
        id: Date.now(),
        name: "Nouvelle Liste",
        description: "Description de la liste",
        color: "#6366F1",
        projectId: parseInt(projectId || "1"),
        position: lists.length,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      setLists([...lists, newList]);
      setIsCreating(false);
    }, 1000);
  };

  return (
    <Layout>
      <div className="p-6">
        <div className="flex items-center mb-6">
          <Link href={`/projects/${projectId}`}>
            <Button variant="ghost" size="sm" className="mr-4">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Retour au projet
            </Button>
          </Link>
          <div className="flex-1">
            <h1 className="text-2xl font-semibold text-foreground">{project.name}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Listes du projet • {lists.length} liste{lists.length > 1 ? 's' : ''}
            </p>
          </div>
          <Button onClick={handleCreateList} disabled={isCreating}>
            <Plus className="h-4 w-4 mr-2" />
            {isCreating ? "Création..." : "Créer une Liste"}
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {lists.map((list) => (
            <Link key={list.id} href={`/projects/${projectId}/lists/${list.id}`}>
              <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: list.color }}
                      />
                      <CardTitle className="text-lg">{list.name}</CardTitle>
                    </div>
                    <List className="h-4 w-4 text-muted-foreground" />
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4">
                    {list.description}
                  </p>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                      <div className="flex items-center">
                        <CheckSquare className="h-4 w-4 mr-1" />
                        {Math.floor(Math.random() * 10) + 1} tâches
                      </div>
                      <div className="flex items-center">
                        <Users className="h-4 w-4 mr-1" />
                        {Math.floor(Math.random() * 3) + 1} assignées
                      </div>
                    </div>
                    <Badge variant="secondary">Active</Badge>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        {lists.length === 0 && (
          <div className="text-center py-12">
            <div className="text-muted-foreground">
              <List className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-medium mb-2">Aucune liste</h3>
              <p className="text-sm mb-4">
                Créez votre première liste pour organiser vos tâches
              </p>
              <Button onClick={handleCreateList} disabled={isCreating}>
                <Plus className="h-4 w-4 mr-2" />
                {isCreating ? "Création..." : "Créer une Liste"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}