// Tipos dos números da conta do Instagram (visão geral e público). Sem imports de servidor: servem ao navegador,
// ao servidor e aos testes. Nulo é sempre "a Meta não devolveu"; zero é zero de verdade (E09-REQ-07).

/** Os números de um dia da conta. */
export interface DailyValues {
  reach: number | null;
  views: number | null;
  profileViews: number | null;
  accountsEngaged: number | null;
  totalInteractions: number | null;
  /** Toques nos botões do perfil (ligar, e-mail, endereço, texto, reserva), somados. */
  profileLinksTaps: number | null;
  /** Seguidores novos no dia. */
  newFollowers: number | null;
}

export type DailyKey = keyof DailyValues;

export const DAILY_KEYS: readonly DailyKey[] = ['reach', 'views', 'profileViews', 'accountsEngaged', 'totalInteractions', 'profileLinksTaps', 'newFollowers'];

/** Nome de cada número para o dono (usado nos avisos). */
export const DAILY_LABEL: Record<DailyKey, string> = {
  reach: 'alcance',
  views: 'visualizações',
  profileViews: 'visitas ao perfil',
  accountsEngaged: 'contas engajadas',
  totalInteractions: 'interações',
  profileLinksTaps: 'toques no perfil',
  newFollowers: 'seguidores novos'
};

export const EMPTY_DAILY: DailyValues = {
  reach: null,
  views: null,
  profileViews: null,
  accountsEngaged: null,
  totalInteractions: null,
  profileLinksTaps: null,
  newFollowers: null
};

/** Uma linha de `AccountInsightDaily` como as leituras a recebem. */
export interface DailyRow extends DailyValues {
  /** YYYY-MM-DD */
  day: string;
  collectedAt: Date;
  provisional: boolean;
  /** Total de seguidores na coleta; só a linha do dia mais recente leva este número. */
  followersCount: number | null;
  motivo: string | null;
}

export type Gender = 'F' | 'M' | 'U';

export interface AgeGenderCount {
  /** "18-24", "25-34"... como a Meta devolve. */
  age: string;
  gender: Gender;
  value: number;
}

export interface NamedCount {
  /** Cidade ("São Paulo, São Paulo") ou código do país ("BR"). */
  name: string;
  value: number;
}

/** Seguidores online em um dia: a contagem de cada hora cheia (0 a 23). */
export interface OnlineDay {
  /** YYYY-MM-DD */
  day: string;
  hours: Record<string, number>;
}

/** A leitura semanal do público, já tratada. Cada parte é nula quando a Meta não devolveu. */
export interface AudienceData {
  followersCount: number | null;
  ageGender: AgeGenderCount[] | null;
  cities: NamedCount[] | null;
  countries: NamedCount[] | null;
  engaged: AgeGenderCount[] | null;
  online: OnlineDay[] | null;
}

/** Uma linha de `AudienceSnapshot` como as leituras a recebem. */
export interface AudienceRow extends AudienceData {
  collectedAt: Date;
  motivo: string | null;
}
