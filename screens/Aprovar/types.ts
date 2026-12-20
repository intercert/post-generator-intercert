import type { ClientView } from '@/lib/agents/client-approval';

export type Outcome = { tipo: 'ok'; view: ClientView } | { tipo: 'respondido'; decisao: 'aprovado' | 'ajustes' } | { tipo: 'indisponivel' } | { tipo: 'muitas' } | { tipo: 'erro' };

export interface ApprovalScreenProps {
  params: PageProps<'/aprovar/[codigo]'>['params'];
}
