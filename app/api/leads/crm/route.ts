import { NextResponse, connection } from 'next/server';
import { handle } from '@/lib/db';
import { CrmLeadsError, getLeads } from '@/lib/leads/crm-lista';

export async function GET() {
  await connection();
  return handle(async () => {
    try {
      return NextResponse.json({ leads: await getLeads() }, { headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
      if (error instanceof CrmLeadsError) console.error('Leitura do CRM falhou:', error.kind, error.upstreamStatus ?? '');
      throw error;
    }
  });
}
