import { describe, expect, it, vi } from 'vitest';
import { prepareEntry, type PrepareDeps } from './prepare-entry';
import { createPrepareQueue } from './queue';

const ENTRY = { date: '2026-12-28', slot: 1 as const, status: 'pendente' as const };

function deps(over: Partial<PrepareDeps> = {}) {
  const save = vi.fn(async () => null);
  const base: PrepareDeps = {
    hasPost: vi.fn(async () => false),
    generate: vi.fn(async () => save),
    markGenerated: vi.fn(async () => null),
    isStoryPost: () => false,
    requestPlan: vi.fn(async () => '28/12 às 19h'),
    ...over
  };
  return { save, deps: base };
}

describe('prepareEntry', () => {
  it('gera, salva e pergunta se pode agendar', async () => {
    const { save, deps: d } = deps();
    await expect(prepareEntry(d, ENTRY)).resolves.toEqual({ mensagem: 'Posso agendar para 28/12 às 19h?', href: '/aprovacoes' });
    expect(save).toHaveBeenCalledOnce();
  });

  it('post que já existe não é gerado de novo', async () => {
    const { deps: d } = deps({ hasPost: vi.fn(async () => true) });
    await prepareEntry(d, ENTRY);
    expect(d.generate).not.toHaveBeenCalled();
  });

  it('não substitui um post criado durante a geração', async () => {
    const hasPost = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const { save, deps: d } = deps({ hasPost });
    await expect(prepareEntry(d, ENTRY)).rejects.toThrow('Nada foi substituído');
    expect(save).not.toHaveBeenCalled();
  });

  it('sem horário possível, a arte fica pronta com o motivo', async () => {
    const { deps: d } = deps({ requestPlan: vi.fn(async () => Promise.reject(new Error('Conecte o Instagram.'))) });
    await expect(prepareEntry(d, ENTRY)).resolves.toEqual({ mensagem: 'Arte pronta. Conecte o Instagram.', href: '/?data=2026-12-28&pos=1' });
  });

  it('agendado não é mexido', async () => {
    const { deps: d } = deps();
    await expect(prepareEntry(d, { ...ENTRY, status: 'agendado' })).rejects.toThrow();
    expect(d.generate).not.toHaveBeenCalled();
  });
});

describe('fila de preparação', () => {
  it('um por vez, sem repetir o mesmo post, e falha não trava a fila', async () => {
    const finished = vi.fn();
    const queue = createPrepareQueue(finished);
    const run = vi.fn(async () => Promise.reject(new Error('sem imagem')));
    const next = vi.fn(async () => ({ mensagem: 'ok', href: '/aprovacoes' }));
    queue.add({ date: '2026-12-28', slot: 1, titulo: 'A', run });
    queue.add({ date: '2026-12-28', slot: 1, titulo: 'A', run });
    await queue.add({ date: '2026-12-29', slot: 1, titulo: 'B', run: next });
    expect(run).toHaveBeenCalledOnce();
    expect(queue.getSnapshot().map((i) => i.status)).toEqual(['pronto', 'falhou']);
    expect(finished).toHaveBeenCalledTimes(2);
    queue.dismiss('2026-12-28:1');
    expect(queue.getSnapshot()).toHaveLength(1);
  });
});
