import type { Metadata } from 'next';
import CaptureScreen from '@/screens/Captura';

export const metadata: Metadata = {
  title: 'Fale com a gente',
  robots: { index: false, follow: false },
  referrer: 'no-referrer'
};

export default function Page({ params }: PageProps<'/c/[codigo]'>) {
  return <CaptureScreen params={params} />;
}
