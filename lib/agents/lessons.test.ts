// Lições da recusa: o motivo limpo vira uma proposta curta, sem IA. Sem banco, rede nem chave de API.
import { describe, expect, it } from 'vitest';
import { cleanReason, lessonFromReason, proposeLesson, LESSON_MIN } from './lessons';
import { MEMORY_MAX_ROWS, PENDING_MAX } from './memory';
import { memItem, testMemoryRepo } from './memory-test-repo';

describe('lição de um motivo de recusa', () => {
  it('o motivo limpo vira "evitar"', () => {
    expect(lessonFromReason('  "muito informal para o nosso público".  ')).toEqual({ tipo: 'evitar', texto: 'Muito informal para o nosso público' });
    expect(lessonFromReason('usa\nemojis demais')).toEqual({ tipo: 'evitar', texto: 'Usa emojis demais' });
  });
  it('começando com prefiro, quero ou use vira "preferencia"', () => {
    expect(lessonFromReason('Prefiro títulos mais curtos')?.tipo).toBe('preferencia');
    expect(lessonFromReason('quero fotos com pessoas reais')?.tipo).toBe('preferencia');
    expect(lessonFromReason('Use o azul da marca no fundo')?.tipo).toBe('preferencia');
    // "useless" não começa com a palavra "use"
    expect(lessonFromReason('useless claims e exageros')?.tipo).toBe('evitar');
  });
  it('descarta motivo vazio, ausente ou curto demais', () => {
    expect(lessonFromReason(null)).toBeNull();
    expect(lessonFromReason(undefined)).toBeNull();
    expect(lessonFromReason('')).toBeNull();
    expect(lessonFromReason('   ')).toBeNull();
    expect(lessonFromReason('feio')).toBeNull();
    expect(lessonFromReason('a'.repeat(LESSON_MIN - 1))).toBeNull();
    expect(lessonFromReason('a'.repeat(LESSON_MIN))).not.toBeNull();
  });
  it('descarta motivo genérico que não diz o que mudar', () => {
    expect(lessonFromReason('Não gostei.')).toBeNull();
    expect(lessonFromReason('nao gostei')).toBeNull();
  });
  it('descarta duplicata de item existente, ligado, desligado ou ainda proposta, ignorando caixa, acento e pontuação', () => {
    const existing = [memItem({ texto: 'Muito informal!' }), memItem({ texto: 'Gírias e emojis', ativo: false }), memItem({ texto: 'Sem promessas', ativo: false, origem: 'recusa' })];
    expect(lessonFromReason('muito informal', existing)).toBeNull();
    expect(lessonFromReason('girias e emojis', existing)).toBeNull();
    expect(lessonFromReason('SEM PROMESSAS.', existing)).toBeNull();
    expect(lessonFromReason('Outro motivo diferente', existing)).not.toBeNull();
  });
  it('não deixa HTML passar e limita o tamanho', () => {
    expect(cleanReason('<b>muito</b> informal')).toBe('Bmuito/b informal');
    expect(cleanReason('x'.repeat(500)).length).toBeLessThanOrEqual(300);
  });
});

describe('propor a lição', () => {
  it('grava a proposta DESLIGADA, com origem recusa', async () => {
    const repo = testMemoryRepo();
    expect(await proposeLesson(repo, 'ws1', 'Muito informal para o público')).toBe(true);
    expect(repo.rows).toHaveLength(1);
    expect(repo.rows[0]).toMatchObject({ workspaceId: 'ws1', tipo: 'evitar', origem: 'recusa', ativo: false, texto: 'Muito informal para o público' });
  });
  it('não grava duplicata nem motivo inútil', async () => {
    const repo = testMemoryRepo();
    await proposeLesson(repo, 'ws1', 'Muito informal para o público');
    expect(await proposeLesson(repo, 'ws1', 'muito informal para o público.')).toBe(false);
    expect(await proposeLesson(repo, 'ws1', 'ruim')).toBe(false);
    expect(await proposeLesson(repo, 'ws1', null)).toBe(false);
    expect(repo.rows).toHaveLength(1);
  });
  it('a duplicata é só dentro da empresa: outro cliente pode ter a mesma lição', async () => {
    const repo = testMemoryRepo([memItem({ workspaceId: 'ws2', texto: 'Muito informal para o público' })]);
    expect(await proposeLesson(repo, 'ws1', 'Muito informal para o público')).toBe(true);
  });
  it('para de propor com propostas demais esperando ou com a memória cheia', async () => {
    const many = testMemoryRepo(Array.from({ length: PENDING_MAX }, (_, i) => memItem({ id: `p${i}`, texto: `Proposta ${i} antiga`, ativo: false, origem: 'recusa' })));
    expect(await proposeLesson(many, 'ws1', 'Um motivo novo e válido')).toBe(false);
    const full = testMemoryRepo(Array.from({ length: MEMORY_MAX_ROWS }, (_, i) => memItem({ id: `m${i}`, texto: `Item ${i} guardado` })));
    expect(await proposeLesson(full, 'ws1', 'Um motivo novo e válido')).toBe(false);
  });
});
