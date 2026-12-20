import { describe, expect, it } from 'vitest';
import { applyPatch, demoPipelines, parseAmount, splitPrompt, stepStates } from './pipeline-screen';

describe('stepStates', () => {
  it('o atual é o primeiro passo não aprovado', () => {
    expect(stepStates(['imagem', 'captura']).map((s) => s.estado)).toEqual(['aprovado', 'atual', 'aprovado', 'pendente', 'pendente']);
  });
});

describe('parseAmount', () => {
  it('vazio é null e texto inválido é undefined', () => {
    expect(parseAmount('  ')).toBeNull();
    expect(parseAmount('dez')).toBeUndefined();
    expect(parseAmount('2,5', true)).toBeUndefined();
  });
  it('lê o formato brasileiro', () => {
    expect(parseAmount('R$ 1.234,50')).toBe(1234.5);
    expect(parseAmount('1.500', true)).toBe(1500);
    expect(parseAmount('12.5')).toBe(12.5);
    expect(parseAmount('0')).toBe(0);
  });
});

describe('splitPrompt', () => {
  it('prompt curto vai inteiro no tema', () => {
    expect(splitPrompt(' arte azul ')).toEqual({ topic: 'arte azul', detalhes: '' });
  });
  it('prompt longo é repartido sem cortar palavra', () => {
    const { topic, detalhes } = splitPrompt('palavra '.repeat(100));
    expect(topic.length).toBeLessThanOrEqual(500);
    expect(topic.endsWith('palavra')).toBe(true);
    expect(detalhes.startsWith('palavra')).toBe(true);
  });
});

describe('applyPatch', () => {
  const mei = demoPipelines()[1];

  it('aplica a sugestão só no campo dela', () => {
    const next = applyPatch(mei, { aplicarSugestao: true }, 'agora');
    expect(next.postagem.cta).toBe(mei.analise!.sugestao!.valor);
    expect(next.postagem.legenda).toBe(mei.postagem.legenda);
    expect(next.analise!.sugestao).toBeNull();
    expect(mei.postagem.cta).toBe('Saiba mais');
  });
  it('ignorar descarta sem mudar a postagem', () => {
    const next = applyPatch(mei, { aplicarSugestao: false }, 'agora');
    expect(next.postagem).toEqual(mei.postagem);
    expect(next.analise!.sugestao).toBeNull();
  });
  it('aprova e desfaz sem repetir passo', () => {
    const a = applyPatch(mei, { aprovar: { passo: 'imagem', aprovado: true } }, 'agora');
    expect(a.aprovados.filter((s) => s === 'imagem')).toHaveLength(1);
    expect(applyPatch(a, { aprovar: { passo: 'imagem', aprovado: false } }, 'agora').aprovados).toEqual(['postagem']);
  });
  it('tirar a publicação tira os números', () => {
    expect(applyPatch(mei, { publicacaoId: null }, 'agora').metricas).toBeNull();
  });
});
