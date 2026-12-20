import type { PlanBlock, PlanView } from '@/lib/agents/publication-manager';
import type { Slot } from '@/lib/calendar';

export type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'blocked'; block: PlanBlock }
  | { status: 'ready' }
  | { status: 'waiting'; plan: PlanView }
  | { status: 'asking' };

export interface PublicationRequestProps {
  date: string;
  slot: Slot;
}
