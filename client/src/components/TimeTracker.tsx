import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Play, Square, Clock, Timer } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

interface TimeEntry {
  id: number;
  taskId: number;
  userId: string;
  startTime: string;
  endTime: string | null;
  duration: number | null;
  description: string | null;
  isRunning: boolean;
  taskTitle?: string;
}

interface TimeTrackerProps {
  taskId: number;
  taskTitle?: string;
  compact?: boolean;
  showTotal?: boolean;
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes.toString().padStart(2, "0")}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${secs.toString().padStart(2, "0")}s`;
  }
  return `${secs}s`;
}

function formatDurationLong(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  const parts = [];
  if (hours > 0) parts.push(`${hours} heure${hours > 1 ? "s" : ""}`);
  if (minutes > 0) parts.push(`${minutes} minute${minutes > 1 ? "s" : ""}`);
  if (secs > 0 && hours === 0) parts.push(`${secs} seconde${secs > 1 ? "s" : ""}`);

  return parts.join(" ") || "0 seconde";
}

export function TimeTracker({ taskId, taskTitle, compact = false, showTotal = true }: TimeTrackerProps) {
  const { toast } = useToast();
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [manualDialogOpen, setManualDialogOpen] = useState(false);
  const [manualHours, setManualHours] = useState("0");
  const [manualMinutes, setManualMinutes] = useState("0");
  const [manualDescription, setManualDescription] = useState("");

  const { data: activeEntry, isLoading: activeLoading } = useQuery<TimeEntry | null>({
    queryKey: ["/api/time-tracking/active"],
  });

  const { data: totalData } = useQuery<{ totalSeconds: number }>({
    queryKey: [`/api/time-tracking/task/${taskId}/total`],
  });

  const isActiveForThisTask = activeEntry?.taskId === taskId && activeEntry?.isRunning;

  useEffect(() => {
    if (isActiveForThisTask && activeEntry) {
      const startTime = new Date(activeEntry.startTime).getTime();
      const updateElapsed = () => {
        const now = Date.now();
        setElapsedSeconds(Math.floor((now - startTime) / 1000));
      };
      
      updateElapsed();
      const interval = setInterval(updateElapsed, 1000);
      return () => clearInterval(interval);
    } else {
      setElapsedSeconds(0);
    }
  }, [isActiveForThisTask, activeEntry]);

  const startMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/time-tracking/start", { taskId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-tracking/active"] });
      queryClient.invalidateQueries({ queryKey: [`/api/time-tracking/task/${taskId}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/time-tracking/task/${taskId}/total`] });
      toast({
        title: "Chronomètre démarré",
        description: taskTitle ? `Suivi du temps pour: ${taskTitle}` : "Le suivi du temps a commencé",
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Erreur",
        description: "Impossible de démarrer le chronomètre",
      });
    },
  });

  const stopMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/time-tracking/stop", { entryId: activeEntry?.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-tracking/active"] });
      queryClient.invalidateQueries({ queryKey: [`/api/time-tracking/task/${taskId}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/time-tracking/task/${taskId}/total`] });
      toast({
        title: "Chronomètre arrêté",
        description: `Temps enregistré: ${formatDurationLong(elapsedSeconds)}`,
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Erreur",
        description: "Impossible d'arrêter le chronomètre",
      });
    },
  });

  const addManualMutation = useMutation({
    mutationFn: async () => {
      const totalSeconds = parseInt(manualHours) * 3600 + parseInt(manualMinutes) * 60;
      return apiRequest("POST", "/api/time-tracking/add", {
        taskId,
        duration: totalSeconds,
        description: manualDescription || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/time-tracking/task/${taskId}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/time-tracking/task/${taskId}/total`] });
      setManualDialogOpen(false);
      setManualHours("0");
      setManualMinutes("0");
      setManualDescription("");
      toast({
        title: "Temps ajouté",
        description: "Le temps a été enregistré manuellement",
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Erreur",
        description: "Impossible d'ajouter le temps",
      });
    },
  });

  const handleToggle = () => {
    if (isActiveForThisTask) {
      stopMutation.mutate();
    } else {
      startMutation.mutate();
    }
  };

  const totalSeconds = totalData?.totalSeconds || 0;
  const isPending = startMutation.isPending || stopMutation.isPending;

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <Button
          variant={isActiveForThisTask ? "destructive" : "outline"}
          size="sm"
          onClick={handleToggle}
          disabled={isPending || activeLoading}
          className="h-7 px-2"
          data-testid="button-time-toggle"
        >
          {isActiveForThisTask ? (
            <>
              <Square className="h-3 w-3 mr-1" />
              {formatDuration(elapsedSeconds)}
            </>
          ) : (
            <Play className="h-3 w-3" />
          )}
        </Button>
        {showTotal && totalSeconds > 0 && (
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatDuration(totalSeconds)}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 p-4 border rounded-lg bg-card">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Timer className="h-5 w-5 text-muted-foreground" />
          <span className="font-medium">Suivi du temps</span>
        </div>
        {showTotal && (
          <div className="text-sm text-muted-foreground">
            Total: {formatDuration(totalSeconds)}
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        <Button
          variant={isActiveForThisTask ? "destructive" : "default"}
          onClick={handleToggle}
          disabled={isPending || activeLoading}
          className={cn(
            "flex-1",
            isActiveForThisTask && "animate-pulse"
          )}
          data-testid="button-time-toggle-main"
        >
          {isActiveForThisTask ? (
            <>
              <Square className="h-4 w-4 mr-2" />
              Arrêter ({formatDuration(elapsedSeconds)})
            </>
          ) : (
            <>
              <Play className="h-4 w-4 mr-2" />
              Démarrer
            </>
          )}
        </Button>

        <Dialog open={manualDialogOpen} onOpenChange={setManualDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" size="icon" data-testid="button-add-time-manual">
              <Clock className="h-4 w-4" />
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Ajouter du temps manuellement</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="hours">Heures</Label>
                  <Input
                    id="hours"
                    type="number"
                    min="0"
                    value={manualHours}
                    onChange={(e) => setManualHours(e.target.value)}
                    data-testid="input-manual-hours"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="minutes">Minutes</Label>
                  <Input
                    id="minutes"
                    type="number"
                    min="0"
                    max="59"
                    value={manualMinutes}
                    onChange={(e) => setManualMinutes(e.target.value)}
                    data-testid="input-manual-minutes"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description (optionnel)</Label>
                <Input
                  id="description"
                  value={manualDescription}
                  onChange={(e) => setManualDescription(e.target.value)}
                  placeholder="Décrivez le travail effectué..."
                  data-testid="input-manual-description"
                />
              </div>
              <Button
                onClick={() => addManualMutation.mutate()}
                disabled={addManualMutation.isPending || (parseInt(manualHours) === 0 && parseInt(manualMinutes) === 0)}
                data-testid="button-submit-manual-time"
              >
                Ajouter le temps
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isActiveForThisTask && (
        <div className="text-center py-2 bg-primary/10 rounded-md">
          <span className="text-2xl font-mono font-bold text-primary">
            {formatDuration(elapsedSeconds)}
          </span>
        </div>
      )}
    </div>
  );
}

export function GlobalTimeTracker() {
  const { toast } = useToast();
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const { data: activeEntry, isLoading } = useQuery<TimeEntry | null>({
    queryKey: ["/api/time-tracking/active"],
    refetchInterval: 30000,
  });

  useEffect(() => {
    if (activeEntry?.isRunning) {
      const startTime = new Date(activeEntry.startTime).getTime();
      const updateElapsed = () => {
        const now = Date.now();
        setElapsedSeconds(Math.floor((now - startTime) / 1000));
      };
      
      updateElapsed();
      const interval = setInterval(updateElapsed, 1000);
      return () => clearInterval(interval);
    } else {
      setElapsedSeconds(0);
    }
  }, [activeEntry]);

  const stopMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/time-tracking/stop", { entryId: activeEntry?.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-tracking/active"] });
      if (activeEntry) {
        queryClient.invalidateQueries({ queryKey: [`/api/time-tracking/task/${activeEntry.taskId}`] });
        queryClient.invalidateQueries({ queryKey: [`/api/time-tracking/task/${activeEntry.taskId}/total`] });
      }
      toast({
        title: "Chronomètre arrêté",
        description: `Temps enregistré: ${formatDurationLong(elapsedSeconds)}`,
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Erreur",
        description: "Impossible d'arrêter le chronomètre",
      });
    },
  });

  if (isLoading || !activeEntry?.isRunning) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 bg-primary text-primary-foreground rounded-lg shadow-lg p-3 flex items-center gap-3 animate-pulse">
      <Timer className="h-5 w-5" />
      <div className="flex flex-col">
        <span className="font-mono font-bold">{formatDuration(elapsedSeconds)}</span>
        <span className="text-xs opacity-80 max-w-[150px] truncate">
          {activeEntry.taskTitle || `Tâche #${activeEntry.taskId}`}
        </span>
      </div>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => stopMutation.mutate()}
        disabled={stopMutation.isPending}
        data-testid="button-stop-global-timer"
      >
        <Square className="h-4 w-4" />
      </Button>
    </div>
  );
}

export function TimeEntriesList({ taskId }: { taskId: number }) {
  const { toast } = useToast();

  const { data: entries, isLoading } = useQuery<TimeEntry[]>({
    queryKey: [`/api/time-tracking/task/${taskId}`],
  });

  const deleteMutation = useMutation({
    mutationFn: async (entryId: number) => {
      return apiRequest("DELETE", `/api/time-tracking/${entryId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/time-tracking/task/${taskId}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/time-tracking/task/${taskId}/total`] });
      toast({
        title: "Entrée supprimée",
        description: "L'entrée de temps a été supprimée",
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Erreur",
        description: "Impossible de supprimer l'entrée",
      });
    },
  });

  if (isLoading) {
    return <div className="text-sm text-muted-foreground">Chargement...</div>;
  }

  if (!entries || entries.length === 0) {
    return (
      <div className="text-sm text-muted-foreground text-center py-4">
        Aucun temps enregistré
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {entries.filter(e => !e.isRunning).map((entry) => (
        <div
          key={entry.id}
          className="flex items-center justify-between p-2 border rounded text-sm"
          data-testid={`time-entry-${entry.id}`}
        >
          <div className="flex flex-col">
            <span className="font-medium">
              {formatDuration(entry.duration || 0)}
            </span>
            <span className="text-xs text-muted-foreground">
              {new Date(entry.startTime).toLocaleDateString("fr-FR", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
            {entry.description && (
              <span className="text-xs text-muted-foreground mt-1">
                {entry.description}
              </span>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => deleteMutation.mutate(entry.id)}
            disabled={deleteMutation.isPending}
            className="h-7 w-7 p-0 text-destructive hover:text-destructive"
            data-testid={`button-delete-entry-${entry.id}`}
          >
            ×
          </Button>
        </div>
      ))}
    </div>
  );
}
