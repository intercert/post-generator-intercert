import { type ClientDetail, type ClientFicha } from '@/lib/clients';
import type { Form } from './types';

export const BLANK: Form = { nome: '', responsavel: '', email: '', telefone: '', site: '', instagram: '', notas: '', ativo: true };

export const toForm = (c: ClientDetail): Form => ({
  nome: c.nome,
  responsavel: c.ficha.responsavel ?? '',
  email: c.ficha.email ?? '',
  telefone: c.ficha.telefone ?? '',
  site: c.ficha.site ?? '',
  instagram: c.ficha.instagram ?? '',
  notas: c.ficha.notas ?? '',
  ativo: c.ficha.ativo
});

export function emptyClient(): ClientDetail {
  const ficha: ClientFicha = { responsavel: null, email: null, telefone: null, site: null, instagram: null, notas: null, ativo: true };
  return { id: '', nome: '', slug: '', padrao: false, instagramConectado: false, postsDoMes: 0, ficha };
}

/** Corpo do pedido: texto vazio vira null (limpa o campo). `withAtivo` só no PATCH. */
export function payload(form: Form, withAtivo: boolean): Record<string, unknown> {
  const text = (v: string) => (v.trim() === '' ? null : v);
  return {
    nome: form.nome,
    responsavel: text(form.responsavel),
    email: text(form.email),
    telefone: text(form.telefone),
    site: text(form.site),
    instagram: text(form.instagram),
    notas: text(form.notas),
    ...(withAtivo ? { ativo: form.ativo } : {})
  };
}
