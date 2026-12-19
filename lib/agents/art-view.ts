// Como uma tarefa `arte` (Diretor de arte) aparece na caixa de Aprovações. Contrato: `AgentTask.output` guarda
// `{ postId, date, slot, formatId, titulo, imageProvider }`, em que `postId` é um `Post` salvo no calendário (com a imagem).
// A miniatura vem da rota de imagem que já existe (`/api/posts/AAAA-MM-DD/image?slot=N`): a imagem nunca vai no JSON.
// Aprovar a arte só muda o estado da tarefa: o post já está no calendário como rascunho e publicar é outro passo do dono.
import { artImageHref, carouselView, postHref, readArtOutput } from '@/lib/agents/art-types';
import type { TaskPresentation } from '@/lib/agents/inbox-view';
import { formatDay } from '@/lib/calendar';
import { getFormat } from '@/lib/formats';

const SUMMARY_MAX = 140;

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

function clip(text: string, max = SUMMARY_MAX): string {
  const t = oneLine(text);
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

export function presentArt(titulo: string, output: unknown): TaskPresentation {
  const carrossel = carouselView(output);
  const art = readArtOutput(output);
  if (!art) return { resumo: clip(titulo), conteudo: { campos: [], revisao: null, justificativa: null }, editavel: null, href: null };

  const format = getFormat(art.formatId);
  const day = `${formatDay(art.date, true)} · ${art.slot}º post do dia`;
  const campos = [
    ...(art.titulo ? [{ rotulo: 'Post', valor: art.titulo }] : []),
    { rotulo: 'Dia no calendário', valor: day },
    ...(format ? [{ rotulo: 'Formato', valor: format.label }] : []),
    ...(carrossel ? [{ rotulo: 'Carrossel', valor: `${carrossel.total} slides. O painel ainda não publica carrossel: baixe os slides e publique pelo app do Instagram.` }] : []),
    ...(art.imageProvider ? [{ rotulo: 'Imagem feita por', valor: art.imageProvider }] : []),
    { rotulo: 'Situação', valor: 'Rascunho no calendário. Nada foi publicado nem agendado.' }
  ];
  return {
    resumo: clip(`${art.titulo || titulo} · ${formatDay(art.date)}${art.imageProvider ? ` · ${art.imageProvider}` : ''}`),
    conteudo: { campos, revisao: null, justificativa: null, imagem: { src: artImageHref(art.date, art.slot), alt: `Arte do post “${art.titulo || titulo}”` }, ...(carrossel ? { carrossel } : {}) },
    editavel: null,
    href: postHref(art.date, art.slot)
  };
}
