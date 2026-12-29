import type { LinkView } from '@/lib/capture/types';

export interface LinkListProps {
  links: LinkView[];
  baseUrl: string | null;
  onChanged: () => Promise<void>;
}
