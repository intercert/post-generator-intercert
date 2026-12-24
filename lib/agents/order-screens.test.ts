// Renderiza no servidor os blocos da tela Pedidos com dados prontos, para pegar erro de montagem sem navegador, banco ou IA.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import BriefingForm from '@/screens/CriarPost/_components/BriefingForm';
import RequestCard from '@/screens/CriarPost/_components/RequestCard';
import Stages from '@/screens/CriarPost/_components/Stages';
import TaskCard from '@/screens/CriarPost/_components/TaskCard';
import type { RequestDetail } from './order-types';
import { summarizeTasks } from './request-view';
import type { TaskView } from './task-types';

const draft = { tema: 'Dia do Cliente', formato: 'feed', formatoId: 'instagram-feed-quadrado', layout: 'cartao', eyebrow: 'DIA DO CLIENTE', titulo: 'Cuidar de quem **confia**', subtitulo: 'Apoio.', itens: [], cta: '', legenda: 'Legenda do post. #intercert', hashtags: ['#intercert'], provider: 'claude', model: 'm' };
const review = { postTaskId: 't1', review: { veredito: 'ajustar', parecer: 'Vale ajustar.', ia: { usada: true, provider: 'gemini', model: 'm', aviso: null }, pontos: [{ tipo: 'tom', gravidade: 'atencao', trecho: 'fica simples', motivo: 'Genérico.', sugestao: 'fica mais simples' }] } };

const task = (over: Partial<TaskView>): TaskView => ({ id: 't1', requestId: 'p1', agent: 'redator', kind: 'post', titulo: 'Post: Dia do Cliente', estado: 'aguardando_aprovacao', output: draft, nota: null, createdAt: '2026-12-17T12:00:00.000Z', decididaEm: null, ...over });

const tasks = [task({}), task({ id: 't2', agent: 'revisor-de-marca', kind: 'revisao', titulo: 'Revisão: Dia do Cliente', output: review }), task({ id: 't3', estado: 'falhou', output: null, nota: 'A IA não conseguiu escrever o post agora.' })];

const detail: RequestDetail = {
  id: 'p1',
  titulo: 'Dia do Cliente',
  briefing: { objetivo: 'Post de data', tema: 'Dia do Cliente', formato: 'feed' },
  estado: 'concluido',
  createdAt: '2026-12-17T12:00:00.000Z',
  resumo: summarizeTasks(tasks),
  tarefas: tasks
};

describe('blocos da tela Pedidos', () => {
  it('o rascunho do Redator mostra título, legenda, hashtags e o caminho para o Criar post', () => {
    const html = renderToStaticMarkup(createElement('ul', null, createElement(TaskCard, { task: tasks[0], objetivo: 'Post de data' })));
    expect(html).toContain('Cuidar de quem confia');
    expect(html).not.toContain('**');
    expect(html).toContain('Legenda do post.');
    expect(html).toContain('#intercert');
    expect(html).toContain('href="/?tema=Dia+do+Cliente&amp;objetivo=Post+de+data"');
    expect(html).toContain('Abrir no Criar post');
    expect(html).toContain('href="/aprovacoes"');
    expect(html).toContain('Aguardando você');
  });

  it('o parecer do Revisor mostra o veredito e os pontos', () => {
    const html = renderToStaticMarkup(createElement('ul', null, createElement(TaskCard, { task: tasks[1], objetivo: '' })));
    expect(html).toContain('Ajustar');
    expect(html).toContain('Vale ajustar.');
    expect(html).toContain('Tom de voz');
    expect(html).toContain('Genérico.');
  });

  it('tarefa que falhou mostra a nota e nenhum botão de decisão', () => {
    const html = renderToStaticMarkup(createElement('ul', null, createElement(TaskCard, { task: tasks[2], objetivo: '' })));
    expect(html).toContain('A IA não conseguiu escrever o post agora.');
    expect(html).toContain('Falhou');
    expect(html).not.toContain('Ver em Aprovações');
  });

  it('o pedido aberto mostra o andamento por agente, as tarefas e as ações', () => {
    const html = renderToStaticMarkup(
      createElement(RequestCard, { pedido: detail, detail, open: true, work: null, onToggle: () => undefined, onExecute: () => undefined, onCancel: () => undefined })
    );
    expect(html).toContain('Dia do Cliente');
    expect(html).toContain('Redator');
    expect(html).toContain('1 de 2 entregues');
    expect(html).toContain('1 falhou');
    expect(html).toContain('Ver em Aprovações (2)');
    expect(html).toContain('Tentar de novo o que falhou');
    expect(html).not.toContain('Cancelar pedido');
  });

  it('pedido fechado não mostra as tarefas; trabalhando mostra a frase ao vivo', () => {
    const html = renderToStaticMarkup(
      createElement(RequestCard, { pedido: detail, detail: null, open: false, work: { id: 'p1', line: 'Redator está escrevendo o post.' }, onToggle: () => undefined, onExecute: () => undefined, onCancel: () => undefined })
    );
    expect(html).not.toContain('Carregando as tarefas');
    expect(html).toContain('Redator está escrevendo o post.');
  });

  it('o pedido à equipe traz tema, objetivo, os modelos prontos e o botão travado enquanto está vazio', () => {
    const form = (tema: string) =>
      renderToStaticMarkup(
        createElement(BriefingForm, { busy: false, tema, objetivo: '', formato: '', onTema: () => undefined, onObjetivo: () => undefined, onFormato: () => undefined, onSubmit: async () => true })
      );
    const html = form('');
    for (const nome of ['Post de data comemorativa', 'Divulgar serviço', 'Campanha de 4 posts']) expect(html).toContain(nome);
    expect(html).toContain('Tema');
    expect(html).toContain('Objetivo');
    expect(html).toMatch(/<button type="submit" class="[^"]*" disabled="">Pedir à equipe<\/button>/);
    expect(form('Dia do Cliente')).not.toMatch(/disabled="">Pedir à equipe/);
    expect(form('x'.repeat(201))).toContain('o tema vai até 200 caracteres');
  });

  it('as etapas mostram o plano e cada agente', () => {
    const html = renderToStaticMarkup(createElement(Stages, { work: { id: null, line: 'O coordenador está planejando o pedido…' }, detail: null }));
    expect(html).toContain('Coordenador planeja');
    expect(html).toContain('Redator escreve');
    expect(html).toContain('Revisor de marca confere');
    expect(html).toContain('O coordenador está planejando o pedido…');
  });
});
