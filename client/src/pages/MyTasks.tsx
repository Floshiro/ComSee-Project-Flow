import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { TaskModal } from "@/components/TaskModal";
import { 
  Calendar, 
  Clock, 
  AlertCircle, 
  CheckCircle2, 
  Search,
  Filter,
  User,
  Briefcase
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import type { TaskWithDetails } from "@shared/schema";

const priorityColors = {
  low: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100",
  medium: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-100",
  high: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100",
  urgent: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-100"
};

const statusColors = {
  todo: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100",
  in_progress: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100",
  review: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-100",
  done: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100"
};

const statusLabels = {
  todo: "À faire",
  in_progress: "En cours",
  review: "En révision",
  done: "Terminé"
};

const priorityLabels = {
  low: "Faible",
  medium: "Moyenne",
  high: "Haute",
  urgent: "Urgente"
};

export default function MyTasks() {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterPriority, setFilterPriority] = useState<string>("all");
  const [activeTab, setActiveTab] = useState("all");
  const [selectedTask, setSelectedTask] = useState<TaskWithDetails | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  
  // Récupérer les utilisateurs pour TaskModal
  const { data: users = [] } = useQuery({
    queryKey: ["/api/team/users"],
  });

  const handleTaskClick = (task: TaskWithDetails) => {
    setSelectedTask(task);
    setIsTaskModalOpen(true);
  };

  const handleTaskModalClose = () => {
    setSelectedTask(null);
    setIsTaskModalOpen(false);
  };

  // Récupérer les tâches assignées à l'utilisateur depuis l'API
  const { data: allTasks = [], isLoading: tasksLoading } = useQuery<TaskWithDetails[]>({
    queryKey: ["/api/tasks"],
    enabled: !!user && !!user.id,
  });

  // Filtrer les tâches assignées à l'utilisateur actuel  
  const myTasks = useMemo(() => {
    return allTasks.filter(task => task.assigneeId === user?.id);
  }, [allTasks, user?.id]);

  // Données demo obsolètes - remplacées par la vraie API
  const _unusedDemoTasks = [
    {
      id: 1,
      title: "Concevoir l'interface utilisateur",
      description: "Créer les maquettes et le design de l'application",
      status: "in_progress",
      priority: "high",
      projectId: 1,
      assigneeId: "demo-user",
      clientId: null,
      listId: null,
      parentTaskId: null,
      position: 0,
      startDate: null,
      duration: null,
      calendarEventId: null,
      dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      completed: false,
      createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      updatedAt: new Date(),
      comments: [],
      files: [],
      labels: [],
      subtasks: [
        {
          id: 101,
          title: "Créer les wireframes",
          description: "Définir la structure de base des pages",
          status: "done",
          priority: "medium",
          projectId: 1,
          assigneeId: "demo-user",
          clientId: null,
          listId: null,
          parentTaskId: 1,
          position: 0,
          startDate: null,
          duration: null,
          calendarEventId: null,
          dueDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000),
          completed: true,
          createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
          updatedAt: new Date(),
          comments: [],
          files: [],
          labels: [],
          subtasks: [],
        },
        {
          id: 102,
          title: "Choisir la palette de couleurs",
          description: "Définir les couleurs principales et secondaires",
          status: "in_progress",
          priority: "low",
          projectId: 1,
          assigneeId: "demo-user",
          clientId: null,
          listId: null,
          parentTaskId: 1,
          position: 0,
          startDate: null,
          duration: null,
          calendarEventId: null,
          dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
          completed: false,
          createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          updatedAt: new Date(),
          comments: [],
          files: [],
          labels: [],
          subtasks: [],
        }
      ],
    },
    {
      id: 4,
      title: "Tester l'application mobile",
      description: "Effectuer les tests fonctionnels et d'interface",
      status: "todo",
      priority: "medium",
      projectId: 2,
      assigneeId: "demo-user",
      clientId: null,
      listId: null,
      parentTaskId: null,
      position: 0,
      startDate: null,
      duration: null,
      calendarEventId: null,
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      completed: false,
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      updatedAt: new Date(),
      comments: [],
      files: [],
      labels: [],
      subtasks: [],
    },
    {
      id: 5,
      title: "Réviser le design final",
      description: "Valider les dernières modifications du design",
      status: "review",
      priority: "urgent",
      projectId: 3,
      assigneeId: "demo-user",
      clientId: null,
      listId: null,
      parentTaskId: null,
      position: 0,
      startDate: null,
      duration: null,
      calendarEventId: null,
      dueDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000),
      completed: false,
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      updatedAt: new Date(),
      comments: [],
      files: [],
      labels: [],
      subtasks: [],
    },
    {
      id: 6,
      title: "Documentation technique",
      description: "Rédiger la documentation pour l'équipe",
      status: "done",
      priority: "low",
      projectId: 1,
      assigneeId: "demo-user",
      clientId: null,
      listId: null,
      parentTaskId: null,
      position: 0,
      startDate: null,
      duration: null,
      calendarEventId: null,
      dueDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      completed: true,
      createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      updatedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      comments: [],
      files: [],
      labels: [],
      subtasks: [],
    }
  ];

  // Récupérer les projets depuis l'API
  const { data: projects = [] } = useQuery<any[]>({
    queryKey: ["/api/projects"],
    enabled: !!user,
  });

  // Filtrage des tâches
  const filteredTasks = useMemo(() => {
    let filtered = myTasks;

    // Filtrer par statut d'onglet
    if (activeTab !== "all") {
      filtered = filtered.filter(task => task.status === activeTab);
    }

    // Filtrer par terme de recherche
    if (searchTerm) {
      filtered = filtered.filter(task => 
        task.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.description?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Filtrer par statut
    if (filterStatus !== "all") {
      filtered = filtered.filter(task => task.status === filterStatus);
    }

    // Filtrer par priorité
    if (filterPriority !== "all") {
      filtered = filtered.filter(task => task.priority === filterPriority);
    }

    return filtered;
  }, [myTasks, activeTab, searchTerm, filterStatus, filterPriority]);

  // Statistiques des tâches
  const stats = useMemo(() => {
    const total = myTasks.length;
    const completed = myTasks.filter(task => task.status === "done").length;
    const inProgress = myTasks.filter(task => task.status === "in_progress").length;
    const overdue = myTasks.filter(task => 
      task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "done"
    ).length;

    return { total, completed, inProgress, overdue };
  }, [myTasks]);

  const getProjectName = (projectId: number) => {
    const project = projects.find((p) => p.id === projectId);
    return project?.name || "Projet inconnu";
  };

  const getProjectColor = (projectId: number) => {
    const project = projects.find((p) => p.id === projectId);
    return project?.color || "#6B7280";
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(new Date(date));
  };

  const isOverdue = (dueDate: Date | null, status: string) => {
    return dueDate && new Date(dueDate) < new Date() && status !== "done";
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Mes Tâches</h1>
          <p className="text-muted-foreground mt-2">
            Toutes les tâches qui vous sont assignées
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Avatar className="w-8 h-8">
            <AvatarImage src="" alt={user?.firstName || ""} />
            <AvatarFallback>
              {user?.firstName?.[0]}{user?.lastName?.[0]}
            </AvatarFallback>
          </Avatar>
          <span className="text-sm font-medium">
            {user?.firstName} {user?.lastName}
          </span>
        </div>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
              <div className="text-sm text-muted-foreground">tâches</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Terminées
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.completed}</div>
              <div className="text-sm text-muted-foreground">tâches</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                En cours
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.inProgress}</div>
              <div className="text-sm text-muted-foreground">tâches</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                En retard
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{stats.overdue}</div>
              <div className="text-sm text-muted-foreground">tâches</div>
            </CardContent>
          </Card>
      </div>

      {/* Filtres */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              placeholder="Rechercher une tâche..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Filtrer par statut" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les statuts</SelectItem>
              <SelectItem value="todo">À faire</SelectItem>
              <SelectItem value="in_progress">En cours</SelectItem>
              <SelectItem value="review">En révision</SelectItem>
              <SelectItem value="done">Terminé</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterPriority} onValueChange={setFilterPriority}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Filtrer par priorité" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les priorités</SelectItem>
              <SelectItem value="low">Faible</SelectItem>
              <SelectItem value="medium">Moyenne</SelectItem>
              <SelectItem value="high">Haute</SelectItem>
              <SelectItem value="urgent">Urgente</SelectItem>
            </SelectContent>
          </Select>
      </div>

      {/* Onglets */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="all">Toutes ({myTasks.length})</TabsTrigger>
            <TabsTrigger value="todo">
              À faire ({myTasks.filter(t => t.status === "todo").length})
            </TabsTrigger>
            <TabsTrigger value="in_progress">
              En cours ({myTasks.filter(t => t.status === "in_progress").length})
            </TabsTrigger>
            <TabsTrigger value="review">
              En révision ({myTasks.filter(t => t.status === "review").length})
            </TabsTrigger>
            <TabsTrigger value="done">
              Terminé ({myTasks.filter(t => t.status === "done").length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value={activeTab} className="mt-6">
            <div className="space-y-4">
              {filteredTasks.length === 0 ? (
                <Card>
                  <CardContent className="flex items-center justify-center py-12">
                    <div className="text-center">
                      <CheckCircle2 className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-foreground mb-2">
                        Aucune tâche trouvée
                      </h3>
                      <p className="text-muted-foreground">
                        Aucune tâche ne correspond à vos critères de recherche.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                filteredTasks.map((task) => (
                  <Card 
                    key={task.id} 
                    className="hover:shadow-md transition-shadow cursor-pointer"
                    onClick={() => handleTaskClick(task)}
                    data-testid={`task-card-${task.id}`}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-2">
                            <CardTitle className="text-lg">{task.title}</CardTitle>
                            {task.dueDate && isOverdue(task.dueDate, task.status) && (
                              <AlertCircle className="w-4 h-4 text-red-500" />
                            )}
                          </div>
                          <CardDescription className="text-sm">
                            {task.description}
                          </CardDescription>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Badge className={priorityColors[task.priority as keyof typeof priorityColors]}>
                            {priorityLabels[task.priority as keyof typeof priorityLabels]}
                          </Badge>
                          <Badge className={statusColors[task.status as keyof typeof statusColors]}>
                            {statusLabels[task.status as keyof typeof statusLabels]}
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          <div className="flex items-center space-x-2">
                            <Briefcase className="w-4 h-4 text-muted-foreground" />
                            <span 
                              className="text-sm font-medium"
                              style={{ color: getProjectColor(task.projectId) }}
                            >
                              {getProjectName(task.projectId)}
                            </span>
                          </div>
                          {task.dueDate && (
                            <div className="flex items-center space-x-2">
                              <Calendar className="w-4 h-4 text-muted-foreground" />
                              <span className={`text-sm ${
                                isOverdue(task.dueDate, task.status) 
                                  ? 'text-red-500 font-medium' 
                                  : 'text-muted-foreground'
                              }`}>
                                {task.dueDate ? formatDate(task.dueDate) : 'N/A'}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center space-x-2">
                          {task.subtasks && task.subtasks.length > 0 && (
                            <Badge variant="secondary" className="text-xs">
                              {task.subtasks.filter(st => st.completed).length}/{task.subtasks.length} sous-tâches
                            </Badge>
                          )}
                          <span className="text-xs text-muted-foreground">
                            Mis à jour {formatDate(new Date(task.updatedAt))}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>
      </Tabs>

      {/* Modal de tâche */}
      <TaskModal
        isOpen={isTaskModalOpen}
        onClose={handleTaskModalClose}
        task={selectedTask}
        projectId={selectedTask?.projectId || undefined}
        users={users as any}
      />
    </div>
  );
}