import type { LegacyScreen } from '../../view-state';

export interface LegacyRedirectProps {
  from: LegacyScreen;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}
