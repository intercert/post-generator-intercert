// Sequência da campanha completa: pesquisa (opcional), estratégia e roteiro, uma etapa de cada vez. A falha de uma não
// para as outras, e cada uma pode ser tentada de novo sozinha. Quem chama entrega as funções que falam com as rotas:
// aqui não há rede, Prisma nem tela. Nada é publicado nem enviado.
import { oneLine } from '@/lib/strategy/text';

export const STEP_IDS = ['pesquisa', 'estrategia', 'roteiro'] as const;
export type StepId = (typeof STEP_IDS)[number];

/** O pedido vale para as três rotas, então fica no menor limite delas (o da pesquisa). */
export const REQUEST_LIMIT = 500;

export type StepState<T> =
  | { status: 'pulado' }
  | { status: 'pendente' }
  | { status: 'rodando' }
  | { status: 'feito'; value: T }
  | { status: 'erro'; message: string };

/** O que cada etapa devolve quando dá certo. */
export type StepValues = Record<StepId, unknown>;
export type CampaignSteps<V extends StepValues> = { [K in StepId]: StepState<V[K]> };
/** Cada etapa recebe o pedido e o que as anteriores já entregaram. */
export type CampaignRunners<V extends StepValues> = { [K in StepId]: (pedido: string, anteriores: CampaignSteps<V>) => Promise<V[K]> };

export interface Campaign<V extends StepValues> {
  pedido: string;
  steps: CampaignSteps<V>;
}

export function parseCampaignRequest(raw: string): { ok: true; pedido: string } | { ok: false; error: string } {
  const pedido = oneLine(raw);
  if (!pedido) return { ok: false, error: 'Diga o que você quer com a campanha.' };
  if (pedido.length > REQUEST_LIMIT) return { ok: false, error: `O pedido pode ter até ${REQUEST_LIMIT} caracteres.` };
  return { ok: true, pedido };
}

export function newCampaign<V extends StepValues>(pedido: string, comPesquisa: boolean): Campaign<V> {
  return {
    pedido,
    steps: {
      pesquisa: comPesquisa ? { status: 'pendente' } : { status: 'pulado' },
      estrategia: { status: 'pendente' },
      roteiro: { status: 'pendente' }
    }
  };
}

/** Alguma etapa ainda vai rodar ou está rodando. */
export function isRunning<V extends StepValues>(campaign: Campaign<V>): boolean {
  return STEP_IDS.some((id) => ['pendente', 'rodando'].includes(campaign.steps[id].status));
}

/**
 * Roda uma etapa e devolve a campanha atualizada. `current` entrega a campanha mais recente: outra etapa pode ter
 * mudado durante a espera (duas tentativas de novo ao mesmo tempo).
 */
export async function runStep<V extends StepValues>(
  id: StepId,
  runners: CampaignRunners<V>,
  current: () => Campaign<V>,
  onChange: (campaign: Campaign<V>) => void
): Promise<void> {
  const set = (state: StepState<V[StepId]>) => onChange({ ...current(), steps: { ...current().steps, [id]: state } });
  set({ status: 'rodando' });
  try {
    set({ status: 'feito', value: await runners[id](current().pedido, current().steps) });
  } catch (error) {
    set({ status: 'erro', message: error instanceof Error && error.message ? error.message : 'Esta etapa não foi concluída.' });
  }
}

/** Roda em ordem as etapas pendentes. */
export async function runCampaign<V extends StepValues>(
  runners: CampaignRunners<V>,
  current: () => Campaign<V>,
  onChange: (campaign: Campaign<V>) => void
): Promise<void> {
  for (const id of STEP_IDS) {
    if (current().steps[id].status === 'pendente') await runStep(id, runners, current, onChange);
  }
}
