import { describe, expect, it } from 'vitest';
import { clientReplies } from './client-approval-view';
import { nextStepOfTask, stepFromHref, stepOfResult } from './next-step';

const art = { postId: 'p1', date: '2027-01-12', slot: 2, formatId: 'instagram-feed-retrato', titulo: 'T', imageProvider: 'x' };

describe('próximo passo depois de aprovar', () => {
  it('texto aprovado leva à arte, contando os slides do carrossel', () => {
    expect(nextStepOfTask('post', 't1', { titulo: 'T', legenda: 'L' })).toEqual({ tipo: 'arte', taskId: 't1', slides: 0 });
    const slides = [{ titulo: 'a', texto: '' }, { titulo: 'b', texto: '' }, { titulo: 'c', texto: '' }];
    expect(nextStepOfTask('post', 't1', { titulo: 'T', legenda: 'L', slides })).toMatchObject({ tipo: 'arte' });
  });

  it('arte aprovada leva a publicar ou agendar o post daquele dia', () => {
    expect(nextStepOfTask('arte', 't2', art)).toMatchObject({ tipo: 'link', href: '/?data=2027-01-12&pos=2', rotulo: 'Publicar ou agendar' });
  });

  it('formato que o painel não publica não promete publicação', () => {
    expect(nextStepOfTask('arte', 't2', { ...art, formatId: 'instagram-story' })).toMatchObject({ rotulo: 'Abrir o post' });
  });

  it('carrossel vai para o Calendário', () => {
    const output = { ...art, carrossel: { id: 't2', titulos: ['a', 'b'], prontos: [1, 2] } };
    expect(nextStepOfTask('arte', 't2', output)).toMatchObject({ href: '/calendario?data=2027-01-12' });
    expect(nextStepOfTask('publicacao', 't', { date: '2027-02-03', slot: 1, quando: '2027-02-03T12:00:00-03:00' })).toMatchObject({ href: '/calendario?data=2027-02-03' });
    expect(nextStepOfTask('publicacao', 't', {})).toMatchObject({ href: '/calendario' });
  });

  it('sem nada a fazer não inventa passo', () => {
    expect(nextStepOfTask('revisao', 't', {})).toBeNull();
    expect(nextStepOfTask('arte', 't', {})).toBeNull();
    expect(stepFromHref(null)).toBeNull();
    expect(stepOfResult({ href: null })).toBeNull();
  });

  it('o endereço do resultado vira um botão com o nome do destino', () => {
    expect(stepFromHref('/funil?id=a')).toMatchObject({ rotulo: 'Ver o funil' });
    expect(stepFromHref('/?data=2027-01-12&pos=1')).toMatchObject({ rotulo: 'Gerar o post deste dia' });
    expect(stepFromHref('/?tema=x')).toMatchObject({ rotulo: 'Abrir no Criar post' });
  });
});

describe('respostas do cliente', () => {
  it('traz só quem respondeu, com os ajustes primeiro', () => {
    const item = (id: string, estado: string | null) => ({ id, cliente: estado ? { estado } : null });
    const items = [item('a', 'aprovado'), item('b', 'aguardando'), item('c', 'ajustes'), item('d', null)];
    expect(clientReplies(items as Parameters<typeof clientReplies>[0]).map((i) => (i as { id?: string }).id)).toEqual(['c', 'a']);
  });
});
