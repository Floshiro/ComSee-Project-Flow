import { TaskItem } from "./TaskItem";
import { Skeleton } from "@/components/ui/skeleton";
import type { TaskWithDetails } from "@shared/schema";

interface TaskListProps {
  tasks: TaskWithDetails[];
  isLoading: boolean;
  onTaskUpdate: (taskId: number, updates: Partial<TaskWithDetails>) => void;
  onTaskEdit?: (task: TaskWithDetails) => void;
  onTaskDelete?: (taskId: number) => void;
  onCreateSubtask?: (parentTaskId: number) => void;
}

export function TaskList({ tasks, isLoading, onTaskUpdate, onTaskEdit, onTaskDelete, onCreateSubtask }: TaskListProps) {
  if (isLoading) {
    return (
      <div className="flex-1 overflow-y-auto p-6">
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
      <div className="flex-1 overflow-y-auto p-6">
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
    <div className="flex-1 overflow-y-auto p-6">
      <div className="space-y-4">
        {tasks.map((task) => (
          <TaskItem
            key={task.id}
            task={task}
            onUpdate={onTaskUpdate}
            onEdit={onTaskEdit}
            onDelete={onTaskDelete}
            onCreateSubtask={onCreateSubtask}
          />
        ))}
      </div>
    </div>
  );
}
