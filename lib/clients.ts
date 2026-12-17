// Clientes da agência: validação da ficha, nome e slug. Funções puras, sem banco nem Next.
import { ApiError } from '@/lib/api-error';

export const MAX_CLIENT_NAME = 120;
export const MAX_SLUG = 80;

/** Campos de texto da ficha e o limite de cada um (iguais às colunas do `ClientProfile`). */
export const PROFILE_TEXT_LIMITS = {
  responsavel: 120,
  email: 160,
  telefone: 40,
  site: 200,
  instagram: 80,
  notas: 5000
} as const;

export type ProfileTextField = keyof typeof PROFILE_TEXT_LIMITS;

export interface ProfileInput {
  responsavel?: string | null;
  email?: string | null;
  telefone?: string | null;
  site?: string | null;
  instagram?: string | null;
  notas?: string | null;
  ativo?: boolean;
}

const FIELD_LABEL: Record<ProfileTextField, string> = {
  responsavel: 'O responsável',
  email: 'O e-mail',
  telefone: 'O telefone',
  site: 'O site',
  instagram: 'O Instagram',
  notas: 'As notas'
};

/** Tira caracteres de controle, espaços repetidos e as pontas. Quebra de linha só é mantida em `multiline`. */
export function cleanText(value: string, multiline = false): string {
  const noControl = value.replace(multiline ? /[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g, ' ');
  const lines = multiline ? noControl.replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()) : [noControl.replace(/\s+/g, ' ').trim()];
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Nome do cliente: obrigatório, limpo e com limite. */
export function parseClientName(value: unknown): string {
  if (typeof value !== 'string') throw new ApiError('Informe o nome do cliente.', 400);
  const name = cleanText(value);
  if (!name) throw new ApiError('Informe o nome do cliente.', 400);
  if (name.length > MAX_CLIENT_NAME) throw new ApiError(`O nome do cliente pode ter no máximo ${MAX_CLIENT_NAME} letras.`, 400);
  return name;
}

/** "Padaria Pão & Cia." vira "padaria-pao-cia"; nome só com símbolos vira "cliente". */
export function slugify(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG - 6)
    .replace(/-+$/g, '');
  return slug || 'cliente';
}

/** Primeiro slug livre: "x", "x-2", "x-3"... `taken` traz os que já existem (com a base ou um sufixo). */
export function uniqueSlug(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let n = 2; n < 10_000; n++) {
    const candidate = `${base}-${n}`;
    if (!used.has(candidate)) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

/** "@Perfil", "https://instagram.com/perfil/" ou "perfil" viram "perfil"; o que sobra de inválido é recusado. */
function parseInstagram(value: string): string {
  const handle = value
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/[/?#].*$/, '')
    .replace(/^@+/, '')
    .trim();
  if (!handle) return '';
  if (!/^[A-Za-z0-9._]{1,30}$/.test(handle)) throw new ApiError('O Instagram deve ser só o nome do perfil, como @perfil.', 400);
  return handle;
}

function parseEmail(value: string): string {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new ApiError('O e-mail não parece válido.', 400);
  return value;
}

/** Site com http ou https; sem protocolo, assume https. Recusa qualquer outro esquema (javascript:, data:...). */
function parseSite(value: string): string {
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new ApiError('O site não parece um endereço válido.', 400);
  }
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !url.hostname.includes('.')) {
    throw new ApiError('O site deve ser um endereço http ou https, como https://exemplo.com.br.', 400);
  }
  return withScheme;
}

/**
 * Valida o corpo do PATCH da ficha. Só os campos enviados entram no resultado (campo ausente não mexe no que está
 * gravado); texto vazio vira `null` (limpa o campo). Erros viram ApiError 400 com a frase para o dono.
 */
export function parseProfileInput(body: Record<string, unknown>): ProfileInput {
  const out: ProfileInput = {};
  for (const field of Object.keys(PROFILE_TEXT_LIMITS) as ProfileTextField[]) {
    if (!(field in body)) continue;
    const raw = body[field];
    if (raw === null) {
      out[field] = null;
      continue;
    }
    if (typeof raw !== 'string') throw new ApiError(`${FIELD_LABEL[field]} deve ser um texto.`, 400);
    let text = cleanText(raw, field === 'notas');
    if (text.length > PROFILE_TEXT_LIMITS[field]) {
      throw new ApiError(`${FIELD_LABEL[field]} pode ter no máximo ${PROFILE_TEXT_LIMITS[field]} caracteres.`, 400);
    }
    if (text) {
      if (field === 'email') text = parseEmail(text);
      else if (field === 'site') text = parseSite(text);
      else if (field === 'instagram') text = parseInstagram(text);
      if (text.length > PROFILE_TEXT_LIMITS[field]) throw new ApiError(`${FIELD_LABEL[field]} pode ter no máximo ${PROFILE_TEXT_LIMITS[field]} caracteres.`, 400);
    }
    out[field] = text || null;
  }
  if ('ativo' in body) {
    if (typeof body.ativo !== 'boolean') throw new ApiError('"ativo" deve ser verdadeiro ou falso.', 400);
    out.ativo = body.ativo;
  }
  return out;
}

/** Início do mês corrente em "AAAA-MM", para contar os posts do mês (a data do post é "AAAA-MM-DD"). */
export function monthPrefix(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/** Um cliente na lista: nada de token nem chave, só o que o cartão e o seletor mostram. */
export interface ClientCard {
  id: string;
  nome: string;
  slug: string;
  ativo: boolean;
  responsavel: string | null;
  /** Perfil digitado na ficha, sem @. */
  instagram: string | null;
  /** Há uma conta do Instagram conectada para este cliente (o token nunca sai do servidor). */
  instagramConectado: boolean;
  postsDoMes: number;
}

export interface ClientFicha {
  responsavel: string | null;
  email: string | null;
  telefone: string | null;
  site: string | null;
  instagram: string | null;
  notas: string | null;
  ativo: boolean;
}

export interface ClientDetail {
  id: string;
  nome: string;
  slug: string;
  /** É a empresa padrão do painel: a que vale quando nenhum cliente foi escolhido. Não pode ser desativada. */
  padrao: boolean;
  instagramConectado: boolean;
  postsDoMes: number;
  ficha: ClientFicha;
}

/** Empresa padrão do painel (a mesma que `currentWorkspaceId` usa sem cookie). */
export const DEFAULT_WORKSPACE_SLUG = 'default';

/** Limite de clientes por painel: barra um laço ou um engano, não um uso normal. */
export const MAX_CLIENTS = 200;

export const EMPTY_FICHA: ClientFicha = { responsavel: null, email: null, telefone: null, site: null, instagram: null, notas: null, ativo: true };
