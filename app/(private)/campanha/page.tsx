import { Suspense } from 'react';
import CampaignApp from '@/screens/Campanha';

export const metadata = { title: 'Campanha' };

export default function CampaignPage() {
  // useSearchParams pede Suspense com cacheComponents
  return (
    <Suspense fallback={null}>
      <CampaignApp />
    </Suspense>
  );
}
