import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TaskModal } from "@/components/TaskModal";
import { Search, Filter, Download, Calendar, Clock } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import type { TaskWithDetails } from "@shared/schema";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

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
} as const;

const priorityLabels = {
  low: "Faible",
  medium: "Moyenne",
  high: "Haute",
  urgent: "Urgente"
} as const;

export default function TasksTable() {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterPriority, setFilterPriority] = useState<string>("all");
  const [filterProject, setFilterProject] = useState<string>("all");
  const [selectedTask, setSelectedTask] = useState<TaskWithDetails | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);

  // Récupérer toutes les tâches
  const { data: tasks = [], isLoading: tasksLoading } = useQuery<TaskWithDetails[]>({
    queryKey: ["/api/tasks"],
    enabled: !!user,
  });

  // Récupérer les projets pour le filtre
  const { data: projects = [] } = useQuery<any[]>({
    queryKey: ["/api/projects"],
  });

  // Récupérer les clients pour affichage
  const { data: clients = [] } = useQuery<any[]>({
    queryKey: ["/api/clients"],
  });

  // Récupérer les utilisateurs
  const { data: users = [] } = useQuery<any[]>({
    queryKey: ["/api/team/users"],
  });

  // Filtrer et rechercher
  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const matchesSearch = task.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          task.description?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = filterStatus === "all" || task.status === filterStatus;
      const matchesPriority = filterPriority === "all" || task.priority === filterPriority;
      const matchesProject = filterProject === "all" || task.projectId?.toString() === filterProject;

      return matchesSearch && matchesStatus && matchesPriority && matchesProject;
    });
  }, [tasks, searchTerm, filterStatus, filterPriority, filterProject]);

  const handleTaskClick = (task: TaskWithDetails) => {
    setSelectedTask(task);
    setIsTaskModalOpen(true);
  };

  const handleTaskModalClose = () => {
    setSelectedTask(null);
    setIsTaskModalOpen(false);
  };

  const formatDate = (date: Date | string | null) => {
    if (!date) return "-";
    try {
      return format(new Date(date), "dd/MM/yyyy HH:mm", { locale: fr });
    } catch {
      return "-";
    }
  };

  const formatDuration = (hours: number | null) => {
    if (!hours) return "-";
    if (hours < 1) return `${hours * 60}min`;
    return `${hours}h`;
  };

  const getProjectName = (projectId: number | null) => {
    if (!projectId) return "-";
    const project = projects.find((p: any) => p.id === projectId);
    return project?.name || "-";
  };

  const getClientName = (clientId: number | null) => {
    if (!clientId) return "-";
    const client = clients.find((c: any) => c.id === clientId);
    return client?.name || "-";
  };

  const getAssigneeName = (assigneeId: string | null) => {
    if (!assigneeId) return "-";
    const assignee = users.find((u: any) => u.id === assigneeId);
    return assignee ? `${assignee.firstName} ${assignee.lastName}` : "-";
  };

  const exportToCSV = () => {
    const headers = [
      "Titre",
      "Statut",
      "Priorité",
      "Date de début",
      "Durée",
      "Date d'échéance",
      "Assigné à",
      "Client",
      "Projet"
    ];

    const rows = filteredTasks.map((task) => [
      task.title,
      statusLabels[task.status] || task.status,
      priorityLabels[task.priority] || task.priority,
      task.startDate ? formatDate(task.startDate) : "-",
      task.duration ? `${task.duration}h` : "-",
      task.dueDate ? formatDate(task.dueDate) : "-",
      getAssigneeName(task.assigneeId),
      getClientName(task.clientId),
      getProjectName(task.projectId)
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `taches-${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-gray-900 dark:text-white">
              Vue Tableau des Tâches
            </h1>
            <p className="text-gray-500 dark:text-gray-400 mt-2">
              Visualisez et gérez toutes vos tâches en un coup d'œil
            </p>
          </div>
          <Button onClick={exportToCSV} variant="outline" data-testid="button-export-csv">
            <Download className="w-4 h-4 mr-2" />
            Exporter CSV
          </Button>
        </div>

        {/* Filtres */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="w-5 h-5" />
              Filtres et Recherche
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="Rechercher..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                  data-testid="input-search"
                />
              </div>

              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger data-testid="select-status">
                  <SelectValue placeholder="Statut" />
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
                <SelectTrigger data-testid="select-priority">
                  <SelectValue placeholder="Priorité" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les priorités</SelectItem>
                  <SelectItem value="low">Faible</SelectItem>
                  <SelectItem value="medium">Moyenne</SelectItem>
                  <SelectItem value="high">Haute</SelectItem>
                  <SelectItem value="urgent">Urgente</SelectItem>
                </SelectContent>
              </Select>

              <Select value={filterProject} onValueChange={setFilterProject}>
                <SelectTrigger data-testid="select-project">
                  <SelectValue placeholder="Projet" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les projets</SelectItem>
                  {projects.map((project: any) => (
                    <SelectItem key={project.id} value={project.id.toString()}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Statistiques rapides */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-gray-900 dark:text-white">
                {filteredTasks.length}
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400">
                Tâches totales
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-blue-600">
                {filteredTasks.filter((t) => t.status === "in_progress").length}
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400">
                En cours
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-green-600">
                {filteredTasks.filter((t) => t.status === "done").length}
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400">
                Terminées
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-red-600">
                {filteredTasks.filter((t) => t.priority === "urgent" || t.priority === "high").length}
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400">
                Priorité haute/urgente
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tableau */}
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[250px]">Titre</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Priorité</TableHead>
                    <TableHead>Date de début</TableHead>
                    <TableHead>Durée</TableHead>
                    <TableHead>Date d'échéance</TableHead>
                    <TableHead>Assigné à</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Projet</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tasksLoading ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-8">
                        Chargement des tâches...
                      </TableCell>
                    </TableRow>
                  ) : filteredTasks.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-8 text-gray-500">
                        Aucune tâche trouvée
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredTasks.map((task) => (
                      <TableRow
                        key={task.id}
                        className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800"
                        onClick={() => handleTaskClick(task)}
                        data-testid={`row-task-${task.id}`}
                      >
                        <TableCell className="font-medium">
                          <div className="flex flex-col">
                            <span className="text-sm font-medium text-gray-900 dark:text-white">
                              {task.title}
                            </span>
                            {task.description && (
                              <span className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[200px]">
                                {task.description}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className={statusColors[task.status as keyof typeof statusColors] || statusColors.todo}>
                            {statusLabels[task.status as keyof typeof statusLabels] || task.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge className={priorityColors[task.priority as keyof typeof priorityColors] || priorityColors.medium}>
                            {priorityLabels[task.priority as keyof typeof priorityLabels] || task.priority}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
                            {task.startDate && <Calendar className="w-3 h-3" />}
                            {formatDate(task.startDate)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
                            {task.duration && <Clock className="w-3 h-3" />}
                            {formatDuration(task.duration)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
                            {task.dueDate && <Calendar className="w-3 h-3" />}
                            {formatDate(task.dueDate)}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-gray-600 dark:text-gray-400">
                          {getAssigneeName(task.assigneeId)}
                        </TableCell>
                        <TableCell className="text-sm text-gray-600 dark:text-gray-400">
                          {getClientName(task.clientId)}
                        </TableCell>
                        <TableCell className="text-sm text-gray-600 dark:text-gray-400">
                          {getProjectName(task.projectId)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Task Modal */}
      {selectedTask && (
        <TaskModal
          isOpen={isTaskModalOpen}
          onClose={handleTaskModalClose}
          task={selectedTask}
          projectId={selectedTask.projectId}
          users={users}
        />
      )}
    </div>
  );
}
