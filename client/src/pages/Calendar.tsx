import { useState, useEffect } from "react";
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
import { Calendar as CalendarIcon, Plus, Settings, RefreshCw, ExternalLink } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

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
  source: "local" | "google";
  googleEventId?: string;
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

export default function Calendar() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [isGoogleConnected, setIsGoogleConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [currentView, setCurrentView] = useState<View>("month");
  const [currentDate, setCurrentDate] = useState(new Date());
  const { toast } = useToast();
  const { user } = useAuth();

  // Données de démonstration
  const [demoEvents] = useState<CalendarEvent[]>([
    {
      id: "1",
      title: "Réunion équipe",
      start: new Date(2025, 0, 15, 10, 0),
      end: new Date(2025, 0, 15, 11, 0),
      description: "Réunion hebdomadaire de l'équipe",
      location: "Salle de conférence",
      source: "local",
    },
    {
      id: "2",
      title: "Présentation client",
      start: new Date(2025, 0, 17, 14, 0),
      end: new Date(2025, 0, 17, 15, 30),
      description: "Présentation du projet au client",
      location: "Bureau client",
      source: "local",
    },
    {
      id: "3",
      title: "Formation développement",
      start: new Date(2025, 0, 20, 9, 0),
      end: new Date(2025, 0, 20, 17, 0),
      description: "Formation sur les nouvelles technologies",
      source: "local",
    },
  ]);

  useEffect(() => {
    // Initialiser avec les événements de démonstration
    setEvents(demoEvents);
  }, []);

  const handleGoogleAuth = async () => {
    try {
      setIsLoading(true);
      
      // Simulation de l'authentification Google
      // Dans un vrai projet, ici vous intégreriez l'API Google Calendar
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      setIsGoogleConnected(true);
      toast({
        title: "Connexion réussie",
        description: "Votre compte Google Calendar a été connecté avec succès",
      });
      
      // Simuler la récupération des événements Google
      const googleEvents: CalendarEvent[] = [
        {
          id: "google-1",
          title: "Rendez-vous médecin",
          start: new Date(2025, 0, 16, 15, 0),
          end: new Date(2025, 0, 16, 16, 0),
          description: "Consultation médicale",
          source: "google",
          googleEventId: "google-event-1",
        },
        {
          id: "google-2",
          title: "Appel famille",
          start: new Date(2025, 0, 19, 19, 0),
          end: new Date(2025, 0, 19, 20, 0),
          description: "Appel vidéo famille",
          source: "google",
          googleEventId: "google-event-2",
        },
      ];
      
      setEvents(prev => [...prev, ...googleEvents]);
      
    } catch (error) {
      toast({
        title: "Erreur de connexion",
        description: "Impossible de se connecter à Google Calendar",
        variant: "destructive",
      });
    } finally {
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
      // Simulation de la synchronisation
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      toast({
        title: "Synchronisation terminée",
        description: "Vos événements Google Calendar ont été mis à jour",
      });
    } catch (error) {
      toast({
        title: "Erreur de synchronisation",
        description: "Impossible de synchroniser avec Google Calendar",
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

    setEvents(prev => [...prev, newEvent]);
    setIsEventModalOpen(false);
    
    toast({
      title: "Événement créé",
      description: "Votre événement a été ajouté au calendrier",
    });
  };

  const eventStyleGetter = (event: CalendarEvent) => {
    const backgroundColor = event.source === "google" ? "#4285F4" : "#10B981";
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
                events={events}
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
            <div className="flex items-center space-x-6">
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 bg-emerald-500 rounded"></div>
                <span className="text-sm">Événements locaux</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 bg-blue-500 rounded"></div>
                <span className="text-sm">Google Calendar</span>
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