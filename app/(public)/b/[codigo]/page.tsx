import type { Metadata } from 'next';
import BioScreen from '@/screens/Bio';

export const metadata: Metadata = {
  title: 'Links',
  robots: { index: false, follow: false },
  referrer: 'no-referrer'
};

export default function Page({ params }: PageProps<'/b/[codigo]'>) {
  return <BioScreen params={params} />;
}
