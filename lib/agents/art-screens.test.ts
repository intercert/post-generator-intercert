// Renderiza no servidor os blocos do Diretor de arte com dados prontos, para pegar erro de montagem sem navegador, banco ou IA.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ArtAction from '@/components/ui/ArtAction';
import ArtPanel from '@/components/ui/ArtPanel';
import type { ArtPanelProps } from '@/components/ui/ArtPanel/types';
import TaskCard from '@/screens/CriarPost/_components/TaskCard';
import ArtThumb from '@/screens/Aprovacoes/_components/ArtThumb';
import type { ArtTaskView } from '@/lib/agents/art-types';
import type { TaskView } from '@/lib/agents/task-types';

const OUT = { postId: 'p1', date: '2026-12-18', slot: 1 as const, formatId: 'instagram-feed-quadrado', titulo: 'Seu certificado digital sempre em dia', imageProvider: 'Gemini (imagem)' };
const ready: ArtTaskView = { id: 'a1', requestId: 'r1', postTaskId: 't1', titulo: 'Arte: x', estado: 'aguardando_aprovacao', nota: null, arte: { ...OUT, imagem: '/api/posts/2026-12-18/image?slot=1' }, createdAt: '2026-12-17T12:00:00.000Z' };
const cost = { usd: 0.04, maxUsd: 0.08, texto: 'cerca de US$ 0,04 (até US$ 0,08 se precisar de uma segunda tentativa)' };

const panel = (over: Partial<ArtPanelProps>) =>
  renderToStaticMarkup(createElement(ArtPanel, { phase: 'pedir', arte: null, estimativa: cost, seconds: 0, confirming: false, error: null, onAsk: () => undefined, onConfirm: () => undefined, onCancel: () => undefined, ...over }));

const task = (over: Partial<TaskView>): TaskView => ({ id: 't1', requestId: 'r1', agent: 'redator', kind: 'post', titulo: 'Post: x', estado: 'aprovada', output: null, nota: null, createdAt: '2026-12-17T12:00:00.000Z', decididaEm: null, ...over });

describe('ArtPanel', () => {
  it('post aprovado sem arte: botão "Gerar a arte"', () => {
    const html = panel({});
    expect(html).toContain('Gerar a arte');
    expect(html).not.toContain('Confirmar e gerar');
  });

  it('antes de gerar, mostra o custo estimado e pede a confirmação', () => {
    const html = panel({ confirming: true });
    expect(html).toContain('Custo estimado: cerca de US$ 0,04');
    expect(html).toContain('Confirmar e gerar');
    expect(html).toContain('Agora não');
    expect(html).toContain('Nada é publicado nem agendado');
  });

  it('gerando: mostra as etapas e marca a atual', () => {
    const html = panel({ phase: 'gerando', seconds: 20 });
    expect(html).toContain('Lendo a identidade visual da empresa');
    expect(html).toContain('A IA de imagem está criando a arte');
    expect(html).toContain('data-state="feita"');
    expect(html).toContain('data-state="atual"');
    expect(html).not.toContain('Gerar a arte');
  });

  it('falhou: mostra a nota, diz que nada foi salvo e oferece "Tentar de novo"', () => {
    const html = panel({ phase: 'falhou', arte: { ...ready, estado: 'falhou', nota: 'A imagem do post não foi gerada. A IA de imagem não respondeu.', arte: null } });
    expect(html).toContain('A imagem do post não foi gerada. A IA de imagem não respondeu.');
    expect(html).toContain('Nada foi salvo no calendário');
    expect(html).toContain('Tentar de novo');
    expect(html).toContain('role="alert"');
  });

  it('pronta: miniatura, dia no calendário, provedor e os links', () => {
    const html = panel({ phase: 'entregue', arte: ready });
    expect(html).toContain('src="/api/posts/2026-12-18/image?slot=1"');
    expect(html).toContain('Seu certificado digital sempre em dia');
    expect(html).toContain('18 de dezembro de 2026');
    expect(html).toContain('Gemini (imagem)');
    expect(html).toContain('Ver no calendário');
    expect(html).toContain('href="/calendario?data=2026-12-18"');
    expect(html).toContain('href="/aprovacoes"');
    expect(html).toContain('publicar é outro passo');
  });

  it('sem IA de imagem configurada: avisa em vez de oferecer o botão', () => {
    const html = panel({ phase: 'sem-ia' });
    expect(html).toContain('Nenhuma IA de imagem está configurada');
    expect(html).not.toContain('Gerar a arte');
  });

  it('nada do que a tela desenha traz bytes da imagem nem chave', () => {
    const html = panel({ phase: 'entregue', arte: ready });
    expect(html).not.toContain('base64');
    expect(html).not.toMatch(/AIza|sk-/);
  });
});

describe('ArtAction e TaskCard', () => {
  it('post aprovado: começa lendo o estado da arte (a leitura roda no navegador)', () => {
    expect(renderToStaticMarkup(createElement(ArtAction, { task: task({}) }))).toContain('Conferindo se a arte');
  });

  it('post que ainda espera o dono: só avisa que a arte vem depois da aprovação', () => {
    const html = renderToStaticMarkup(createElement(ArtAction, { task: task({ estado: 'aguardando_aprovacao' }) }));
    expect(html).toContain('depois que você aprovar');
    expect(html).not.toContain('Gerar a arte');
  });

  it('tarefa arte entregue mostra a miniatura; uma que falhou não mostra nada', () => {
    const arte = task({ agent: 'diretor-de-arte', kind: 'arte', estado: 'aguardando_aprovacao', output: OUT });
    expect(renderToStaticMarkup(createElement(ArtAction, { task: arte }))).toContain('src="/api/posts/2026-12-18/image?slot=1"');
    expect(renderToStaticMarkup(createElement(ArtAction, { task: { ...arte, estado: 'falhou', output: null } }))).toBe('');
  });

  it('o cartão de uma tarefa arte monta com o Diretor de arte e a miniatura', () => {
    const html = renderToStaticMarkup(createElement('ul', null, createElement(TaskCard, { task: task({ agent: 'diretor-de-arte', kind: 'arte', estado: 'aguardando_aprovacao', output: OUT, titulo: 'Arte: x' }), objetivo: '' })));
    expect(html).toContain('Diretor de arte');
    expect(html).toContain('/api/posts/2026-12-18/image?slot=1');
  });

  it('a miniatura da caixa de Aprovações usa só o endereço da imagem', () => {
    const html = renderToStaticMarkup(createElement(ArtThumb, { imagem: { src: '/api/posts/2026-12-18/image?slot=1', alt: 'Arte do post' }, large: true }));
    expect(html).toContain('<img');
    expect(html).toContain('w-[min(100%,320px)]');
  });
});
