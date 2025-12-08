import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { GripVertical, Settings2, RotateCcw } from "lucide-react";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { 
  TASK_DISPLAY_FIELDS, 
  TASK_DISPLAY_FIELD_LABELS, 
  DEFAULT_VISIBLE_FIELDS,
  DEFAULT_FIELD_ORDER,
  type TaskDisplayField,
  type TaskDisplayPreferences
} from "@shared/schema";

interface TaskDisplayCustomizeModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId?: number;
  viewType?: string;
}

const SortableFieldItem = ({ 
  field, 
  isVisible, 
  onToggle 
}: { 
  field: TaskDisplayField; 
  isVisible: boolean;
  onToggle: (field: TaskDisplayField, checked: boolean) => void;
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: field });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 p-3 bg-card border rounded-lg ${
        isDragging ? 'opacity-50 shadow-lg' : ''
      } ${isVisible ? '' : 'opacity-60'}`}
      data-testid={`field-item-${field}`}
    >
      <div
        {...attributes}
        {...listeners}
        className="cursor-grab hover:cursor-grabbing p-1 hover:bg-muted rounded"
        data-testid={`field-drag-${field}`}
      >
        <GripVertical className="w-4 h-4 text-muted-foreground" />
      </div>
      
      <Checkbox
        id={`field-${field}`}
        checked={isVisible}
        onCheckedChange={(checked) => onToggle(field, !!checked)}
        data-testid={`field-checkbox-${field}`}
      />
      
      <Label 
        htmlFor={`field-${field}`}
        className="flex-1 cursor-pointer text-sm font-medium"
      >
        {TASK_DISPLAY_FIELD_LABELS[field]}
      </Label>
    </div>
  );
};

export function TaskDisplayCustomizeModal({ 
  isOpen, 
  onClose, 
  projectId,
  viewType = 'list'
}: TaskDisplayCustomizeModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [visibleFields, setVisibleFields] = useState<TaskDisplayField[]>([...DEFAULT_VISIBLE_FIELDS]);
  const [fieldOrder, setFieldOrder] = useState<TaskDisplayField[]>([...DEFAULT_FIELD_ORDER]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const { data: preferences, isLoading } = useQuery<TaskDisplayPreferences>({
    queryKey: ['/api/task-display-preferences', { projectId, viewType }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (projectId) params.append('projectId', projectId.toString());
      params.append('viewType', viewType);
      
      const response = await fetch(`/api/task-display-preferences?${params}`);
      if (!response.ok) throw new Error('Failed to fetch preferences');
      return response.json();
    },
    enabled: isOpen,
  });

  useEffect(() => {
    if (preferences) {
      const savedVisibleFields = (preferences.visibleFields as TaskDisplayField[]) || [];
      const savedFieldOrder = (preferences.fieldOrder as TaskDisplayField[]) || [];
      
      const validVisibleFields = savedVisibleFields.filter(f => TASK_DISPLAY_FIELDS.includes(f));
      const validFieldOrder = savedFieldOrder.filter(f => TASK_DISPLAY_FIELDS.includes(f));
      
      const missingFields = TASK_DISPLAY_FIELDS.filter(f => !validFieldOrder.includes(f));
      const finalFieldOrder = [...validFieldOrder, ...missingFields];
      
      setVisibleFields(validVisibleFields.length > 0 ? validVisibleFields : [...DEFAULT_VISIBLE_FIELDS]);
      setFieldOrder(finalFieldOrder);
    } else {
      setVisibleFields([...DEFAULT_VISIBLE_FIELDS]);
      setFieldOrder([...DEFAULT_FIELD_ORDER]);
    }
  }, [preferences]);

  const saveMutation = useMutation({
    mutationFn: async (data: { visibleFields: TaskDisplayField[]; fieldOrder: TaskDisplayField[] }) => {
      const response = await fetch('/api/task-display-preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: projectId || null,
          viewType,
          visibleFields: data.visibleFields,
          fieldOrder: data.fieldOrder,
        }),
      });
      if (!response.ok) throw new Error('Failed to save preferences');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/task-display-preferences'] });
      toast({
        title: "Préférences sauvegardées",
        description: "L'affichage des tâches a été personnalisé.",
      });
      onClose();
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de sauvegarder les préférences.",
        variant: "destructive",
      });
    },
  });

  const handleToggleField = (field: TaskDisplayField, checked: boolean) => {
    if (checked) {
      setVisibleFields(prev => [...prev, field]);
    } else {
      if (field === 'title') {
        toast({
          title: "Impossible",
          description: "Le titre est obligatoire et ne peut pas être masqué.",
          variant: "destructive",
        });
        return;
      }
      setVisibleFields(prev => prev.filter(f => f !== field));
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      setFieldOrder(prev => {
        const oldIndex = prev.indexOf(active.id as TaskDisplayField);
        const newIndex = prev.indexOf(over.id as TaskDisplayField);
        return arrayMove(prev, oldIndex, newIndex);
      });
    }
  };

  const handleSave = () => {
    saveMutation.mutate({ visibleFields, fieldOrder });
  };

  const handleReset = () => {
    setVisibleFields([...DEFAULT_VISIBLE_FIELDS]);
    setFieldOrder([...DEFAULT_FIELD_ORDER]);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[500px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings2 className="w-5 h-5" />
            Personnaliser l'affichage
          </DialogTitle>
          <DialogDescription>
            Sélectionnez les informations à afficher sur les tâches et réorganisez-les par glisser-déposer.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Chargement des préférences...
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext items={fieldOrder} strategy={verticalListSortingStrategy}>
                <div className="space-y-2">
                  {fieldOrder.map((field) => (
                    <SortableFieldItem
                      key={field}
                      field={field}
                      isVisible={visibleFields.includes(field)}
                      onToggle={handleToggleField}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>

        <div className="flex justify-between pt-4 border-t">
          <Button 
            variant="outline" 
            onClick={handleReset}
            data-testid="reset-preferences-button"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            Réinitialiser
          </Button>
          
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Annuler
            </Button>
            <Button 
              onClick={handleSave}
              disabled={saveMutation.isPending}
              data-testid="save-preferences-button"
            >
              {saveMutation.isPending ? "Enregistrement..." : "Enregistrer"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function useTaskDisplayPreferences(projectId?: number, viewType: string = 'list') {
  const { data: preferences, isLoading } = useQuery<TaskDisplayPreferences>({
    queryKey: ['/api/task-display-preferences', { projectId, viewType }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (projectId) params.append('projectId', projectId.toString());
      params.append('viewType', viewType);
      
      const response = await fetch(`/api/task-display-preferences?${params}`);
      if (!response.ok) throw new Error('Failed to fetch preferences');
      return response.json();
    },
    staleTime: 1000 * 60 * 5,
  });

  return {
    visibleFields: (preferences?.visibleFields as TaskDisplayField[]) || DEFAULT_VISIBLE_FIELDS,
    fieldOrder: (preferences?.fieldOrder as TaskDisplayField[]) || DEFAULT_FIELD_ORDER,
    preferences,
    isLoading,
  };
}
