import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Calendar as BigCalendar, momentLocalizer, View } from "react-big-calendar";
import moment from "moment";
import "moment/locale/fr";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Calendar as CalendarIcon, Plus, Settings, RefreshCw, ExternalLink, CheckCircle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import type { Task } from "@shared/schema";

// Configuration française pour moment
moment.locale("fr");
const localizer = momentLocalizer(moment);

interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  description?: string;
  location?: string;
  attendees?: string[];
  source: "local" | "google" | "task";
  googleEventId?: string;
  taskId?: number;
  taskStatus?: string;
  taskPriority?: string;
}

// Messages français pour le calendrier
const messages = {
  allDay: "Toute la journée",
  previous: "Précédent",
  next: "Suivant",
  today: "Aujourd'hui",
  month: "Mois",
  week: "Semaine",
  day: "Jour",
  agenda: "Agenda",
  date: "Date",
  time: "Heure",
  event: "Événement",
  noEventsInRange: "Aucun événement dans cette période",
  showMore: (total: number) => `+ ${total} de plus`,
};

// Fonction pour convertir les tâches en événements de calendrier
function taskToCalendarEvent(task: Task): CalendarEvent | null {
  if (!task.dueDate) return null;
  
  const dueDate = new Date(task.dueDate);
  if (isNaN(dueDate.getTime())) return null; // Date invalide
  
  // Utiliser directement la dueDate comme heure de début (préserve l'heure réelle)
  const start = new Date(dueDate);
  
  // Calculer la fin en utilisant la duration de la tâche (en heures) ou 1h par défaut
  const end = new Date(start);
  const durationInHours = task.duration || 1; // Durée par défaut de 1 heure
  end.setHours(end.getHours() + durationInHours);
  
  return {
    id: `task-${task.id}`,
    title: task.title,
    start,
    end,
    description: task.description || undefined,
    source: "task",
    taskId: task.id,
    taskStatus: task.status,
    taskPriority: task.priority || undefined,
  };
}

export default function Calendar() {
  const [localEvents, setLocalEvents] = useState<CalendarEvent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [currentView, setCurrentView] = useState<View>("month");
  const [currentDate, setCurrentDate] = useState(new Date());
  const { toast } = useToast();
  const { user } = useAuth();
  
  // Récupérer toutes les tâches
  const { data: tasks = [], isLoading: isLoadingTasks } = useQuery<Task[]>({
    queryKey: ['/api/tasks'],
  });

  // Vérifier le statut de connexion Google Calendar
  const { data: googleStatus, refetch: refetchGoogleStatus } = useQuery<{
    isConnected: boolean;
    hasRefreshToken: boolean;
    tokenExpiry: string | null;
  }>({
    queryKey: ['/api/google/status'],
    enabled: !!user,
  });

  const isGoogleConnected = googleStatus?.isConnected || false;

  // Calculer la plage de dates en fonction de la vue actuelle
  const { timeMin, timeMax } = useMemo(() => {
    const d = new Date(currentDate);
    let min: Date, max: Date;
    
    if (currentView === 'month') {
      min = new Date(d.getFullYear(), d.getMonth(), 1);
      max = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    } else if (currentView === 'week') {
      const day = d.getDay();
      min = new Date(d);
      min.setDate(d.getDate() - day);
      max = new Date(min);
      max.setDate(min.getDate() + 6);
    } else if (currentView === 'day') {
      min = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      max = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);
    } else {
      min = new Date(d.getFullYear(), d.getMonth(), 1);
      max = new Date(d.getFullYear(), d.getMonth() + 2, 0);
    }
    
    return { timeMin: min.toISOString(), timeMax: max.toISOString() };
  }, [currentDate, currentView]);

  // Récupérer les événements depuis Google Calendar
  const { data: googleEventsData, refetch: refetchGoogleEvents, isLoading: isLoadingGoogleEvents } = useQuery<{
    events: Array<{
      id: string;
      title: string;
      description?: string;
      start: string;
      end: string;
      colorId?: string;
      isGoogleEvent: boolean;
      htmlLink?: string;
    }>;
    connected: boolean;
  }>({
    queryKey: ['/api/google/events', timeMin, timeMax],
    queryFn: async () => {
      const response = await fetch(`/api/google/events?timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}`);
      if (!response.ok) throw new Error('Failed to fetch Google events');
      return response.json();
    },
    enabled: !!user && isGoogleConnected,
    refetchInterval: 60000, // Rafraîchir toutes les minutes
  });

  const googleEvents: CalendarEvent[] = useMemo(() => {
    if (!googleEventsData?.events) return [];
    return googleEventsData.events.map(e => ({
      id: `google-${e.id}`,
      title: e.title,
      start: new Date(e.start),
      end: new Date(e.end),
      description: e.description,
      source: "google" as const,
      googleEventId: e.id,
    }));
  }, [googleEventsData]);

  // Gérer le callback OAuth2 de Google
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const googleAuth = params.get('google_auth');
    
    if (googleAuth === 'success') {
      toast({
        title: "Connexion réussie",
        description: "Votre compte Google Calendar a été connecté avec succès",
      });
      // Rafraîchir le statut de connexion
      refetchGoogleStatus();
      // Nettoyer l'URL
      window.history.replaceState({}, '', '/calendar');
    } else if (googleAuth === 'error') {
      toast({
        title: "Erreur de connexion",
        description: "Impossible de se connecter à Google Calendar",
        variant: "destructive",
      });
      // Nettoyer l'URL
      window.history.replaceState({}, '', '/calendar');
    }
  }, [toast, refetchGoogleStatus]);

  // Convertir les tâches en événements de calendrier
  const taskEvents = useMemo(() => {
    return tasks
      .map(taskToCalendarEvent)
      .filter((event): event is CalendarEvent => event !== null);
  }, [tasks]);
  
  // Fusionner tous les événements (tâches + événements locaux + Google)
  const allEvents = useMemo(() => {
    // Exclure les événements Google qui correspondent à des tâches déjà synchronisées
    const taskGoogleIds = new Set<string>(
      tasks
        .filter(t => t.calendarEventId)
        .map(t => t.calendarEventId!)
    );
    const filteredGoogleEvents = googleEvents.filter(
      ge => !ge.googleEventId || !taskGoogleIds.has(ge.googleEventId)
    );
    return [...taskEvents, ...localEvents, ...filteredGoogleEvents];
  }, [taskEvents, localEvents, googleEvents, tasks]);

  const handleGoogleAuth = async () => {
    try {
      setIsLoading(true);
      
      // Récupérer l'URL d'authentification OAuth2
      const response = await fetch('/api/google/auth');
      const data = await response.json();
      
      if (!data.authUrl) {
        throw new Error('URL d\'authentification non disponible');
      }
      
      // Rediriger vers la page d'authentification Google
      window.location.href = data.authUrl;
      
    } catch (error) {
      toast({
        title: "Erreur de connexion",
        description: "Impossible de se connecter à Google Calendar",
        variant: "destructive",
      });
      setIsLoading(false);
    }
  };

  const handleSyncGoogleEvents = async () => {
    if (!isGoogleConnected) {
      toast({
        title: "Connexion requise",
        description: "Veuillez d'abord connecter votre compte Google Calendar",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/google/sync-all', {
        method: 'POST',
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Synchronisation échouée');
      }
      
      toast({
        title: "Synchronisation terminée",
        description: `${data.syncedCount} tâche(s) synchronisée(s) avec Google Calendar`,
      });
      
      // Rafraîchir les événements Google après la sync
      refetchGoogleEvents();
    } catch (error: any) {
      toast({
        title: "Erreur de synchronisation",
        description: error.message || "Impossible de synchroniser avec Google Calendar",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectEvent = (event: CalendarEvent) => {
    setSelectedEvent(event);
    setIsEventModalOpen(true);
  };

  const handleCreateEvent = () => {
    setSelectedEvent(null);
    setIsEventModalOpen(true);
  };

  const createNewEvent = async (eventData: Partial<CalendarEvent>) => {
    const newEvent: CalendarEvent = {
      id: Date.now().toString(),
      title: eventData.title || "Nouvel événement",
      start: eventData.start || new Date(),
      end: eventData.end || new Date(),
      description: eventData.description,
      location: eventData.location,
      source: "local",
    };

    setLocalEvents(prev => [...prev, newEvent]);
    setIsEventModalOpen(false);
    
    toast({
      title: "Événement créé",
      description: "Votre événement a été ajouté au calendrier",
    });
  };

  const eventStyleGetter = (event: CalendarEvent) => {
    let backgroundColor = "#10B981"; // Vert pour événements locaux
    
    if (event.source === "google") {
      backgroundColor = "#4285F4"; // Bleu pour Google
    } else if (event.source === "task") {
      // Couleur selon la priorité de la tâche
      if (event.taskPriority === "urgent") backgroundColor = "#EF4444"; // Rouge
      else if (event.taskPriority === "high") backgroundColor = "#F59E0B"; // Orange
      else backgroundColor = "#8B5CF6"; // Violet par défaut pour les tâches
    }
    
    const style = {
      backgroundColor,
      borderRadius: "4px",
      opacity: 0.8,
      color: "white",
      border: "0px",
      display: "block",
    };
    return { style };
  };

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="space-y-6">
        {/* En-tête */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Calendrier</h1>
            <p className="text-gray-600">Gérez vos événements et synchronisez avec Google Calendar</p>
          </div>
          
          <div className="flex items-center space-x-4">
            <Button
              variant="outline"
              onClick={handleSyncGoogleEvents}
              disabled={isLoading || !isGoogleConnected}
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Synchroniser
            </Button>
            
            <Button
              variant="outline"
              onClick={handleGoogleAuth}
              disabled={isLoading}
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              {isGoogleConnected ? "Connecté à Google" : "Connecter Google"}
            </Button>
            
            <Button onClick={handleCreateEvent}>
              <Plus className="w-4 h-4 mr-2" />
              Nouvel événement
            </Button>
          </div>
        </div>

        {/* Statut de connexion Google */}
        {isGoogleConnected && (
          <Card className="border-green-200 bg-green-50">
            <CardContent className="pt-4">
              <div className="flex items-center space-x-2">
                <Badge variant="default" className="bg-green-600">
                  Connecté
                </Badge>
                <span className="text-sm text-green-700">
                  Google Calendar est synchronisé avec votre compte
                </span>
                {isLoadingGoogleEvents && (
                  <RefreshCw className="w-4 h-4 text-green-600 animate-spin" />
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Calendrier */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <CalendarIcon className="w-5 h-5 mr-2" />
              Planning
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div style={{ height: "600px" }}>
              <BigCalendar
                localizer={localizer}
                events={allEvents}
                startAccessor="start"
                endAccessor="end"
                style={{ height: "100%" }}
                messages={messages}
                view={currentView}
                onView={setCurrentView}
                date={currentDate}
                onNavigate={setCurrentDate}
                onSelectEvent={handleSelectEvent}
                eventPropGetter={eventStyleGetter}
                popup
                culture="fr"
              />
            </div>
          </CardContent>
        </Card>

        {/* Légende */}
        <Card>
          <CardHeader>
            <CardTitle>Légende</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center flex-wrap gap-4">
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 bg-emerald-500 rounded"></div>
                <span className="text-sm">Événements locaux</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 bg-blue-500 rounded"></div>
                <span className="text-sm">Google Calendar ({googleEvents.length})</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 bg-violet-500 rounded"></div>
                <span className="text-sm">Tâches ({taskEvents.length})</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 bg-red-500 rounded"></div>
                <span className="text-sm">Tâches urgentes</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Modal d'événement */}
      <Dialog open={isEventModalOpen} onOpenChange={setIsEventModalOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>
              {selectedEvent ? "Détails de l'événement" : "Nouvel événement"}
            </DialogTitle>
          </DialogHeader>
          
          <EventForm
            event={selectedEvent}
            onSave={createNewEvent}
            onCancel={() => setIsEventModalOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface EventFormProps {
  event: CalendarEvent | null;
  onSave: (event: Partial<CalendarEvent>) => void;
  onCancel: () => void;
}

function EventForm({ event, onSave, onCancel }: EventFormProps) {
  const [formData, setFormData] = useState({
    title: event?.title || "",
    description: event?.description || "",
    location: event?.location || "",
    start: event?.start || new Date(),
    end: event?.end || new Date(),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="title">Titre *</Label>
        <Input
          id="title"
          value={formData.title}
          onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
          placeholder="Titre de l'événement"
          required
        />
      </div>

      <div>
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={formData.description}
          onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
          placeholder="Description de l'événement"
          rows={3}
        />
      </div>

      <div>
        <Label htmlFor="location">Lieu</Label>
        <Input
          id="location"
          value={formData.location}
          onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
          placeholder="Lieu de l'événement"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="start">Date/Heure de début</Label>
          <Input
            id="start"
            type="datetime-local"
            value={moment(formData.start).format("YYYY-MM-DDTHH:mm")}
            onChange={(e) => setFormData(prev => ({ ...prev, start: new Date(e.target.value) }))}
            required
          />
        </div>
        <div>
          <Label htmlFor="end">Date/Heure de fin</Label>
          <Input
            id="end"
            type="datetime-local"
            value={moment(formData.end).format("YYYY-MM-DDTHH:mm")}
            onChange={(e) => setFormData(prev => ({ ...prev, end: new Date(e.target.value) }))}
            required
          />
        </div>
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit">
          {event ? "Modifier" : "Créer"} l'événement
        </Button>
      </div>
    </form>
  );
}