// As regras de mostrar o botão e o andamento da arte na tela Pedidos. Puro (sem React, banco nem rede): a tela e os testes
// usam o mesmo arquivo.
import { formatDay } from '@/lib/calendar';
import type { Slot } from '@/lib/calendar';
import type { ArtTaskView } from '@/lib/agents/art-types';

/** Em que pé está a arte de um post aprovado. */
export type ArtPhase = 'carregando' | 'erro' | 'sem-ia' | 'pedir' | 'gerando' | 'falhou' | 'entregue' | 'aprovada' | 'recusada';

export interface ArtPhaseInput {
  /** Ainda lendo o estado no servidor. */
  loading: boolean;
  /** Não deu para ler o estado. */
  failedToLoad: boolean;
  /** Há IA de imagem configurada no servidor. */
  imageConfigured: boolean;
  /** Esta tela está esperando o servidor gerar agora. */
  working: boolean;
  arte: ArtTaskView | null;
}

export function artPhase({ loading, failedToLoad, imageConfigured, working, arte }: ArtPhaseInput): ArtPhase {
  if (working) return 'gerando';
  if (loading) return 'carregando';
  if (failedToLoad) return 'erro';
  if (arte) {
    if (arte.estado === 'em_andamento') return 'gerando';
    if (arte.estado === 'aguardando_aprovacao') return 'entregue';
    if (arte.estado === 'aprovada') return 'aprovada';
    if (arte.estado === 'recusada') return 'recusada';
    // `falhou` e `pendente` (voltou para a fila): dá para tentar de novo
    return 'falhou';
  }
  return imageConfigured ? 'pedir' : 'sem-ia';
}

/** As etapas que o dono vê enquanto a imagem é feita. O servidor não avisa em que etapa está: são marcos por tempo. */
export const ART_STEPS: readonly { ate: number; texto: string }[] = [
  { ate: 6, texto: 'Lendo a identidade visual da empresa…' },
  { ate: 75, texto: 'A IA de imagem está criando a arte…' },
  { ate: Number.POSITIVE_INFINITY, texto: 'Conferindo o texto e salvando no calendário…' }
];

/** O índice da etapa depois de `seconds` segundos de espera. */
export function artStepAt(seconds: number): number {
  const i = ART_STEPS.findIndex((s) => seconds < s.ate);
  return i === -1 ? ART_STEPS.length - 1 : i;
}

/** "18 de dezembro de 2026 · 1º post do dia". */
export function placementLabel(date: string, slot: Slot): string {
  return `${formatDay(date, true)} · ${slot}º post do dia`;
}

/** O aviso antes de gastar num carrossel: quantas imagens e o custo total. */
export function carouselConfirmText(costText: string, images: number): string {
  if (images === 0) return 'Todos os slides já estão prontos: falta só salvar o carrossel no calendário, sem custo de imagem.';
  return `O Diretor de arte vai criar ${images} ${images === 1 ? 'imagem (um slide)' : 'imagens (uma por slide)'} pela identidade visual da empresa. Custo estimado: ${costText}. Com todos os slides prontos, o carrossel vai para o calendário como rascunho. Nada é publicado nem agendado.`;
}

/** O aviso antes de gastar: o que vai acontecer e quanto custa (estimativa). */
export function confirmText(costText: string): string {
  return `O Diretor de arte vai criar a imagem pela identidade visual da empresa e salvar o post no calendário como rascunho, para você aprovar. Custo estimado: ${costText}. Nada é publicado nem agendado.`;
}
