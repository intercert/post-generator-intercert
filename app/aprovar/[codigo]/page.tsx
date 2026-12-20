import type { Metadata } from 'next';
import ApprovalScreen from '@/screens/Aprovar';

export const metadata: Metadata = {
  title: 'Aprovação do post',
  robots: { index: false, follow: false, nocache: true },
  referrer: 'no-referrer'
};

export default function ApprovalPage({ params }: PageProps<'/aprovar/[codigo]'>) {
  return <ApprovalScreen params={params} />;
}
