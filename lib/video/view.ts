// Lógica de tela do Roteiro de vídeo: exemplos e textos para copiar e baixar. Funções puras, sem tela nem rede.
import { formatDate } from '@/lib/strategy/view';
import { VIDEO_STYLES } from './styles';
import { VIDEO_FORMAT_LABELS, type VideoListItem, type VideoScene, type VideoView } from './types';

export const EXAMPLES: readonly { label: string; texto: string }[] = [
  { label: 'Renovação com desconto', texto: 'Vídeo motion de 30s chamando para renovar o certificado com desconto.' },
  { label: 'Explicar um serviço', texto: 'Reels de 60s com uma pessoa falando sobre como funciona o certificado digital.' },
  { label: 'Passo a passo na tela', texto: 'Vídeo de tela gravada de 60s mostrando como pedir o certificado pelo site.' }
];

export const sceneTime = (c: Pick<VideoScene, 'inicio' | 'fim'>): string => `${String(c.inicio).replace('.', ',')}s a ${String(c.fim).replace('.', ',')}s`;

export const scriptMeta = (s: Pick<VideoView, 'formato' | 'duracao' | 'proporcao'>): string => `${VIDEO_FORMAT_LABELS[s.formato]} · ${s.duracao}s · ${s.proporcao}`;

export const listLine = (item: Pick<VideoListItem, 'formato' | 'duracao' | 'createdAt'>): string =>
  `${VIDEO_FORMAT_LABELS[item.formato]} · ${item.duracao}s · ${formatDate(item.createdAt)}`;

export const toListItem = (v: VideoView): VideoListItem => ({ id: v.id, titulo: v.titulo, duracao: v.duracao, formato: v.formato, createdAt: v.createdAt });

/** O roteiro inteiro em texto simples, para copiar ou baixar. */
export function scriptToText(s: VideoView): string {
  const bullets = (items: string[]) => items.map((x) => `- ${x}`).join('\n');
  const scenes = s.cenas
    .map((c, i) =>
      [
        `CENA ${i + 1} (${sceneTime(c)})`,
        `Na tela: ${c.visual}`,
        `Animação: ${c.animacao}`,
        c.textoTela && `Texto na tela: ${c.textoTela}`,
        c.narracao && `Narração: ${c.narracao}`,
        c.som && `Som: ${c.som}`,
        c.prompt && `Prompt visual: ${c.prompt}`
      ].filter(Boolean).join('\n')
    )
    .join('\n\n');
  return [
    s.titulo,
    scriptMeta(s),
    `COMO ENTENDI O PEDIDO\n${s.entendimento}`,
    s.estilo ? `ESTILO\n${VIDEO_STYLES[s.estilo].nome}. ${s.estiloPorque ?? ''}\nComo produzir: ${VIDEO_STYLES[s.estilo].producao}` : '',
    `GANCHO\n${s.gancho}`,
    scenes,
    `TRILHA\n${s.trilha}`,
    `CHAMADA FINAL\n${s.chamadaFinal}`,
    `LEGENDA\n${s.legenda}${s.hashtags.length ? `\n\n${s.hashtags.join(' ')}` : ''}`,
    `DICAS DE PRODUÇÃO\n${bullets(s.dicas)}`,
    s.avisos.length ? `AVISOS\n${bullets(s.avisos)}` : '',
    `PROMPT PARA GERAR O MOTION\n${s.promptMotion}`
  ].filter(Boolean).join('\n\n');
}

export function fileName(titulo: string): string {
  const slug = titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return `roteiro-${slug || 'video'}.txt`;
}
