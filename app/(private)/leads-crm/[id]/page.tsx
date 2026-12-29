import LeadCrm from '@/screens/LeadCrm';

export const metadata = { title: 'Lead do CRM' };

export default function Page({ params }: PageProps<'/leads-crm/[id]'>) {
  return <LeadCrm params={params} />;
}
