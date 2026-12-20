import type { TaskView } from '@/lib/agents/task-types';

export interface PostDraftBlockProps {
  task: TaskView;
  objetivo: string;
}

export interface ReviewBlockProps {
  task: TaskView;
}

export interface TaskCardProps {
  task: TaskView;
  objetivo: string;
}
