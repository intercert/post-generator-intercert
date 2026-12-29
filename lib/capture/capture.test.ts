import { describe, expect, it } from 'vitest';
import { isCode, leadOriginOf, newCode, normalizeWhatsapp, parseConfigEdit, parseForm, parseLinkInput, whatsappUrl } from './capture';

describe('códigos', () => {
  it('sorteia códigos válidos e diferentes, e recusa o resto', () => {
    const codes = Array.from({ length: 50 }, newCode);
    expect(codes.every(isCode)).toBe(true);
    expect(new Set(codes).size).toBe(50);
    for (const bad of ['', 'ABCDEFGH23', 'abc', '../../../ab', 'abcdefgh2!', 'abcdefgh234', 7]) expect(isCode(bad)).toBe(false);
  });
});

describe('criar o link', () => {
  it('destino padrão é o formulário; post exige o dia e funil exige a peça', () => {
    expect(parseLinkInput({ titulo: ' Oferta ', origem: 'post', date: '2026-12-20' })).toEqual({
      titulo: 'Oferta', destino: 'formulario', origem: 'post', date: '2026-12-20', slot: 1, funnelId: null, pieceId: null, naBio: false
    });
    expect(parseLinkInput({ titulo: 'X', origem: 'story' })).toMatchObject({ date: null, slot: null });
    expect(parseLinkInput({ titulo: 'X', origem: 'funil', funnelId: 'f1', pieceId: 'p1' })).toMatchObject({ funnelId: 'f1', pieceId: 'p1' });
    for (const bad of [
      { origem: 'avulso' },
      { titulo: 'x'.repeat(121), origem: 'avulso' },
      { titulo: 'X', origem: 'post' },
      { titulo: 'X', origem: 'post', date: '2026-02-30' },
      { titulo: 'X', origem: 'post', date: '2026-12-20', slot: 9 },
      { titulo: 'X', origem: 'funil', funnelId: 'f1' },
      { titulo: 'X', origem: 'outro' },
      { titulo: 'X', origem: 'avulso', destino: 'https://exemplo.com' }
    ]) {
      expect(() => parseLinkInput(bad), JSON.stringify(bad)).toThrow();
    }
  });
});

describe('configuração', () => {
  it('normaliza o WhatsApp e nunca inventa a política', () => {
    expect(normalizeWhatsapp('(11) 91234-5678')).toBe('5511912345678');
    expect(normalizeWhatsapp('+1 415 555 2671')).toBe('14155552671');
    expect(normalizeWhatsapp('')).toBeNull();
    expect(() => normalizeWhatsapp('123')).toThrow();
    expect(() => normalizeWhatsapp('https://wa.me/1')).toThrow();
    expect(parseConfigEdit({})).toEqual({ whatsapp: null, aceiteTexto: null, politicaUrl: null });
    expect(() => parseConfigEdit({ politicaUrl: 'javascript:alert(1)' })).toThrow();
    expect(() => parseConfigEdit({ politicaUrl: 'exemplo.com' })).toThrow();
  });
});

describe('formulário', () => {
  it('aceita nome, WhatsApp ou e-mail e o aceite', () => {
    expect(parseForm({ nome: 'Maria', contato: '11 91234-5678', aceite: true })).toEqual({ nome: 'Maria', contato: '11 91234-5678' });
    expect(parseForm({ nome: 'Maria', contato: 'm@exemplo.com', aceite: true }).contato).toBe('m@exemplo.com');
    for (const bad of [
      { contato: 'm@exemplo.com', aceite: true },
      { nome: 'x'.repeat(121), contato: 'm@exemplo.com', aceite: true },
      { nome: 'M', contato: 'abc', aceite: true },
      { nome: 'M', contato: 'x'.repeat(161), aceite: true },
      { nome: 'M', contato: 'm@exemplo.com' },
      { nome: 'M', contato: 'm@exemplo.com', aceite: 'on' },
      null
    ]) {
      expect(() => parseForm(bad), JSON.stringify(bad)).toThrow();
    }
  });
});

describe('WhatsApp e origem', () => {
  it('o endereço é sempre do wa.me, com o código na mensagem', () => {
    const url = new URL(whatsappUrl('5511912345678', 'A&B', 'abcdefgh23'));
    expect(url.origin + url.pathname).toBe('https://wa.me/5511912345678');
    expect(url.searchParams.get('text')).toContain('abcdefgh23');
    expect(url.searchParams.get('text')).toContain('A&B');
  });
  it('traduz a origem do link para a do lead', () => {
    expect(['post', 'story', 'funil', 'anuncio', 'avulso'].map((o) => leadOriginOf(o as never))).toEqual(['post', 'post', 'funil', 'anuncio', 'link']);
  });
});
