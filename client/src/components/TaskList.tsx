import { TaskItem } from "./TaskItem";
import { Skeleton } from "@/components/ui/skeleton";
import type { TaskWithDetails } from "@shared/schema";
import { useMemo } from "react";

interface TaskListProps {
  tasks: TaskWithDetails[];
  isLoading: boolean;
  onTaskUpdate: (taskId: number, updates: Partial<TaskWithDetails>) => void;
  onTaskEdit?: (task: TaskWithDetails) => void;
  onTaskDelete?: (taskId: number) => void;
  onCreateSubtask?: (parentTaskId: number) => void;
}

// Organiser les tâches en hiérarchie (parents puis enfants)
function organizeTasksHierarchically(tasks: TaskWithDetails[]): { task: TaskWithDetails; level: number }[] {
  const result: { task: TaskWithDetails; level: number }[] = [];
  const parentTasks = tasks.filter(t => !t.parentTaskId);
  const childTasksMap = new Map<number, TaskWithDetails[]>();
  
  // Grouper les sous-tâches par parent
  tasks.forEach(t => {
    if (t.parentTaskId) {
      const children = childTasksMap.get(t.parentTaskId) || [];
      children.push(t);
      childTasksMap.set(t.parentTaskId, children);
    }
  });
  
  // Ajouter les parents puis leurs enfants
  parentTasks.forEach(parent => {
    result.push({ task: parent, level: 0 });
    const children = childTasksMap.get(parent.id) || [];
    children.forEach(child => {
      result.push({ task: child, level: 1 });
    });
  });
  
  return result;
}

export function TaskList({ tasks, isLoading, onTaskUpdate, onTaskEdit, onTaskDelete, onCreateSubtask }: TaskListProps) {
  const organizedTasks = useMemo(() => organizeTasksHierarchically(tasks), [tasks]);
  if (isLoading) {
    return (
      <div className="p-6">
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-card rounded-lg shadow-sm border border-border p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3 flex-1">
                  <Skeleton className="w-4 h-4 rounded" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-3 w-2/3" />
                    <div className="flex space-x-2">
                      <Skeleton className="h-5 w-16" />
                      <Skeleton className="h-5 w-20" />
                    </div>
                  </div>
                </div>
                <Skeleton className="w-8 h-8 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <div className="text-muted-foreground">
            <div className="text-6xl mb-4">📋</div>
            <h3 className="text-lg font-medium mb-2">Aucune tâche encore</h3>
            <p className="text-sm">Créez votre première tâche pour commencer</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="space-y-4">
        {organizedTasks.map(({ task, level }) => (
          <TaskItem
            key={task.id}
            task={task}
            onUpdate={onTaskUpdate}
            onEdit={onTaskEdit}
            onDelete={onTaskDelete}
            onCreateSubtask={onCreateSubtask}
            level={level}
          />
        ))}
      </div>
    </div>
  );
}
