import { Suspense } from 'react';
import PipelinesApp from '@/screens/Pipelines';

export const metadata = { title: 'Pipelines' };

export default function PipelinesPage() {
  // useSearchParams pede Suspense com cacheComponents
  return (
    <Suspense fallback={null}>
      <PipelinesApp />
    </Suspense>
  );
}
