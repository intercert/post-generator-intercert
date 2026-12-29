// Contrato do "Impulsionar": o que a tela envia e recebe. Só tipos e constantes, sem imports de servidor.

/** Mínimo de 2 dias (a Meta pede mais de 24 horas para orçamento por período) e máximo de 30. */
export const BOOST_MIN_DAYS = 2;
export const BOOST_MAX_DAYS = 30;
export const BOOST_MIN_AGE = 18;
export const BOOST_MAX_AGE = 65;
/** Piso nosso, só para barrar engano de digitação; o mínimo real é o da Meta, que responde com a recusa. */
export const BOOST_MIN_DAILY_CENTS = 100;
/** Teto diário padrão quando o servidor não define BOOST_MAX_DAILY_CENTS: R$ 50,00. */
export const BOOST_DEFAULT_MAX_DAILY_CENTS = 5000;

export const BOOST_GENDERS = ['todos', 'homens', 'mulheres'] as const;
export type BoostGender = (typeof BOOST_GENDERS)[number];
export const GENDER_LABEL: Record<BoostGender, string> = { todos: 'Homens e mulheres', homens: 'Só homens', mulheres: 'Só mulheres' };

export interface BoostAudience {
  idadeMin: number;
  idadeMax: number;
  genero: BoostGender;
}

export interface BoostInput extends BoostAudience {
  /** Id da linha de InstagramMedia (o post publicado). */
  midia: string;
  /** Chave gerada pela tela a cada confirmação: repetir o envio não cria duas campanhas. */
  chave: string;
  diarioCentavos: number;
  /** YYYY-MM-DD, horário de Brasília. */
  inicio: string;
  fim: string;
  /** Código de um link rastreado (destino opcional do anúncio). */
  linkCodigo: string | null;
}

/** `criado` = os quatro objetos existem na Meta, todos pausados. `incompleto` = pode ter sobrado algo para conferir. */
export type BoostState = 'criando' | 'criado' | 'falhou' | 'incompleto';

export interface BoostView {
  id: string;
  estado: BoostState;
  titulo: string;
  diarioCentavos: number;
  totalCentavos: number;
  inicio: string;
  fim: string;
  motivo: string | null;
  /** Endereço da campanha no Gerenciador de Anúncios; nulo quando não há campanha. */
  gerenciadorUrl: string | null;
  createdAt: string;
}

export type BoostOptions =
  | { estado: 'indisponivel'; mensagem: string; registro: BoostView | null }
  | {
      estado: 'ok';
      tetoDiarioCentavos: number;
      /** Primeiro dia possível (amanhã em Brasília). */
      amanha: string;
      pagina: string;
      conta: string;
      links: { codigo: string; titulo: string }[];
      /** Registro que impede outra campanha para este post. */
      registro: BoostView | null;
    };
