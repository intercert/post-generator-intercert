// O que "aprovar" quer dizer em Aprovações depende do que foi escolhido: a pauta gera imagens (gasta IA), o plano de
// publicação agenda, e o resto só muda de estado.
import type { InboxItem } from '@/lib/agents/inbox';

type Chosen = Pick<InboxItem, 'origem' | 'tipo'>;

export interface BatchWords {
  botao: string;
  pergunta: string;
  aviso: string;
  feito: string;
}

export function batchWords(items: Chosen[]): BatchWords {
  const n = items.length;
  const many = n > 1;
  if (n > 0 && items.every((i) => i.origem === 'sugestao')) {
    return { botao: 'Gerar imagens', pergunta: `Gerar ${many ? `as imagens de ${n} pautas` : 'a imagem de 1 pauta'}?`, aviso: 'Usa a IA. Nada é publicado nem agendado sem você.', feito: '' };
  }
  if (n > 0 && items.every((i) => i.tipo === 'publicacao')) {
    return {
      botao: 'Aprovar e agendar',
      pergunta: `Agendar ${many ? `${n} publicações` : '1 publicação'} no horário de cada uma?`,
      aviso: 'O painel publica na hora marcada.',
      feito: ' O que foi aprovado ficou agendado.'
    };
  }
  return { botao: 'Aprovar selecionados', pergunta: `Aprovar ${n} ${many ? 'itens' : 'item'}?`, aviso: 'Nada será publicado nem agendado.', feito: ' Nada foi publicado nem agendado.' };
}
