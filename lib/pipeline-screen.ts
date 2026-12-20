// Regras das telas dos Pipelines (o contrato está em ./pipeline/types) e os dados de exemplo. Funções puras: sem React nem rede.
import { PIPELINE_STEPS, type PipelineHealth, type PipelinePatch, type PipelineStepId, type PipelineView } from './pipeline/types';
import type { InsightPostView } from './publishing/insights-view';

export const STEP_LABEL: Record<PipelineStepId, string> = {
  imagem: 'Imagem',
  postagem: 'Postagem',
  captura: 'Captura',
  atendimento: 'Atendimento',
  resultado: 'Resultado'
};

export const HEALTH_LABEL: Record<PipelineHealth, string> = {
  'indo-bem': 'Indo bem',
  'precisa-ajuste': 'Precisa de ajuste',
  'poucos-dados': 'Poucos dados'
};

export type StepState = 'aprovado' | 'atual' | 'pendente';

/** O passo atual é o primeiro ainda não aprovado. */
export function stepStates(aprovados: readonly PipelineStepId[]): { id: PipelineStepId; estado: StepState }[] {
  const atual = PIPELINE_STEPS.find((id) => !aprovados.includes(id));
  return PIPELINE_STEPS.map((id) => ({ id, estado: aprovados.includes(id) ? 'aprovado' : id === atual ? 'atual' : 'pendente' }));
}

export const healthOf = (p: Pick<PipelineView, 'analise'>): PipelineHealth => p.analise?.situacao ?? 'poucos-dados';

/** Os limites de tema e detalhes de /api/generate. */
export const PROMPT_LIMIT = 1100;

/** Reparte o prompt entre o tema (até 500) e os detalhes (até 600), sem cortar palavra quando dá. */
export function splitPrompt(prompt: string): { topic: string; detalhes: string } {
  const text = prompt.trim();
  if (text.length <= 500) return { topic: text, detalhes: '' };
  const space = text.lastIndexOf(' ', 500);
  const cut = space > 300 ? space : 500;
  return { topic: text.slice(0, cut).trim(), detalhes: text.slice(cut).trim().slice(0, 600) };
}

/**
 * Número digitado em português ("1.234,50"). Vazio é null (não informado, nunca zero); texto que não é número
 * devolve undefined, para a tela avisar em vez de gravar errado.
 */
export function parseAmount(text: string, inteiro = false): number | null | undefined {
  const raw = text.replace(/R\$|\s/g, '');
  if (!raw) return null;
  const thousands = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(raw);
  if (!thousands && !/^\d+(,\d+)?$/.test(raw) && !/^\d+\.\d{1,2}$/.test(raw)) return undefined;
  const value = Number((thousands ? raw.replace(/\./g, '') : raw).replace(',', '.'));
  if (!Number.isFinite(value) || (inteiro && !Number.isInteger(value))) return undefined;
  return value;
}

export const amountText = (value: number | null): string => (value === null ? '' : value.toLocaleString('pt-BR', { maximumFractionDigits: 2, useGrouping: false }));

/** O PATCH aplicado em memória (modo de exemplo). Não muda o original. */
export function applyPatch(p: PipelineView, patch: PipelinePatch, now: string): PipelineView {
  const next: PipelineView = {
    ...p,
    imagem: { ...p.imagem, ...patch.imagem },
    postagem: { ...p.postagem, ...patch.postagem },
    captura: { ...p.captura, ...patch.captura },
    resultado: { ...p.resultado, ...patch.resultado },
    updatedAt: now
  };
  if (patch.publicacaoId !== undefined) {
    next.publicacaoId = patch.publicacaoId;
    next.metricas = demoMetrics(patch.publicacaoId);
  }
  if (patch.aprovar) {
    const { passo, aprovado } = patch.aprovar;
    const rest = p.aprovados.filter((id) => id !== passo);
    next.aprovados = aprovado ? [...rest, passo] : rest;
  }
  if (patch.aplicarSugestao !== undefined && p.analise?.sugestao) {
    const { campo, valor } = p.analise.sugestao;
    if (patch.aplicarSugestao) next.postagem = { ...next.postagem, [campo]: valor };
    next.analise = { ...p.analise, sugestao: null };
  }
  return next;
}

/* ---------- Dados de exemplo ---------- */

export const DEMO_PREFIX = 'exemplo-';
export const isDemoId = (id: string) => id.startsWith(DEMO_PREFIX);

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const ART_COLORS = [
  ['#1d4ed8', '#0f172a'],
  ['#0f766e', '#052e2b'],
  ['#7c3aed', '#1e1038']
] as const;

/** Arte de exemplo desenhada em SVG (sem IA e sem custo). `variant` troca as cores a cada "Gerar de novo". */
export function demoArt(lines: readonly string[], variant: number): string {
  const [a, b] = ART_COLORS[variant % ART_COLORS.length];
  const text = lines.map((l, i) => `<text x="64" y="${330 + i * 84}" font-size="62" font-weight="700" fill="#fff">${xml(l)}</text>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000" font-family="Arial, sans-serif"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="800" height="1000" fill="url(#g)"/><circle cx="690" cy="140" r="190" fill="#fff" opacity=".1"/><circle cx="90" cy="940" r="240" fill="#fff" opacity=".07"/><text x="64" y="120" font-size="28" letter-spacing="4" fill="#fff" opacity=".8">ARTE DE EXEMPLO</text>${text}<rect x="64" y="780" width="380" height="92" rx="46" fill="#fff"/><text x="254" y="838" font-size="34" font-weight="700" text-anchor="middle" fill="${b}">Saiba mais</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const at = (day: number) => `2026-12-${String(day).padStart(2, '0')}T14:00:00.000Z`;

function demoPublication(n: number, legenda: string, reach: number, saved: number, likes: number, comments: number): InsightPostView {
  return {
    publicationId: `${DEMO_PREFIX}pub-${n}`,
    date: `2026-12-1${n}`,
    slot: 0,
    publishedAt: at(10 + n),
    legenda,
    ultima: { collectedAt: at(18), valores: { reach, saved, likes, comments, shares: null, total_interactions: null }, aviso: null },
    tentativa: null
  };
}

export const DEMO_PUBLICATIONS: InsightPostView[] = [
  demoPublication(1, 'Seu certificado digital vence este mês? Renove sem sair de casa.', 3480, 96, 214, 31),
  demoPublication(2, 'MEI: emita nota fiscal sem dor de cabeça.', 1120, 12, 47, 3),
  demoPublication(3, 'Atendimento por vídeo para empresas.', 410, 4, 18, 1)
];

function demoMetrics(publicationId: string | null): PipelineView['metricas'] {
  const last = DEMO_PUBLICATIONS.find((d) => d.publicationId === publicationId)?.ultima;
  if (!last) return null;
  const v = last.valores;
  return { alcance: v.reach ?? null, salvamentos: v.saved ?? null, curtidas: v.likes ?? null, comentarios: v.comments ?? null, coletadoEm: last.collectedAt };
}

const SERVICE: PipelineView['atendimento'] = {
  mensagens: [
    { titulo: 'Primeira resposta', texto: 'Oi! Que bom que chamou. Me diz o tipo do certificado (e-CPF ou e-CNPJ) e até quando ele vale?' },
    { titulo: 'Retorno no dia seguinte', texto: 'Passando para saber se ficou alguma dúvida. Posso reservar um horário para você?' }
  ],
  objecoes: [
    { objecao: 'Está caro', resposta: 'O valor inclui o atendimento e a validação. Com o certificado vencido você fica sem emitir nota.' },
    { objecao: 'Vou deixar para depois', resposta: 'Sem problema. Só lembre que renovar antes de vencer costuma ser mais simples.' }
  ]
};

export function demoPipelines(): PipelineView[] {
  const base = { estrategiaId: null, atendimento: SERVICE, createdAt: at(8), updatedAt: at(18) };
  const captura = { onde: 'WhatsApp, pelo botão do anúncio', campos: ['Nome', 'Telefone', 'Tipo do certificado', 'Vencimento'] };
  const published = (n: number) => ({ publicacaoId: DEMO_PUBLICATIONS[n].publicationId, metricas: demoMetrics(DEMO_PUBLICATIONS[n].publicationId) });
  return [
    {
      ...base,
      ...published(0),
      id: `${DEMO_PREFIX}renovacao`,
      titulo: 'Renovação de certificado com desconto',
      imagem: { prompt: 'Arte limpa em tons de azul: "Seu certificado vence este mês?" com destaque para renovação sem sair de casa.', imagem: demoArt(['Seu certificado', 'vence este mês?'], 0) },
      postagem: {
        legenda: 'Seu certificado digital vence este mês? Renove por vídeo, sem sair de casa, e continue emitindo suas notas.',
        cta: 'Chame no WhatsApp e renove hoje',
        verba: 'R$ 20 por dia, por 10 dias (estimativa)',
        publico: 'Empresários e MEIs da região, de 25 a 55 anos',
        quando: 'Terça-feira, às 11h'
      },
      captura,
      resultado: { gasto: 200, contatos: 38, vendas: 9 },
      aprovados: ['imagem', 'postagem', 'captura', 'atendimento'],
      analise: {
        situacao: 'indo-bem',
        percebido: 'O alcance e os salvamentos estão acima das outras publicações do exemplo, e 9 dos 38 contatos viraram venda.',
        sugestao: { passo: 'postagem', campo: 'quando', valor: 'Terça e quinta-feira, às 11h', porque: 'A publicação de terça de manhã foi a que mais gerou contatos.' },
        geradaEm: at(18)
      }
    },
    {
      ...base,
      ...published(1),
      id: `${DEMO_PREFIX}mei`,
      titulo: 'Primeiro certificado para MEI',
      imagem: { prompt: 'Pessoa microempreendedora ao computador, fundo verde escuro, título "MEI: nota fiscal sem dor de cabeça".', imagem: demoArt(['MEI: nota fiscal', 'sem dor de cabeça'], 1) },
      postagem: {
        legenda: 'MEI: emita nota fiscal sem dor de cabeça. O certificado digital sai em poucos passos e a gente acompanha você.',
        cta: 'Saiba mais',
        verba: 'R$ 15 por dia, por 7 dias (estimativa)',
        publico: 'Quem abriu MEI há pouco tempo',
        quando: 'Quarta-feira, às 19h'
      },
      captura,
      resultado: { gasto: 105, contatos: 6, vendas: 0 },
      aprovados: ['imagem', 'postagem'],
      analise: {
        situacao: 'precisa-ajuste',
        percebido: 'O anúncio alcançou pessoas, mas poucas chamaram: foram 6 contatos e nenhuma venda. A chamada "Saiba mais" não diz o que fazer.',
        sugestao: { passo: 'postagem', campo: 'cta', valor: 'Mande "MEI" no WhatsApp e tire suas dúvidas', porque: 'Uma chamada com o próximo passo claro costuma render mais conversas.' },
        geradaEm: at(18)
      }
    },
    {
      ...base,
      id: `${DEMO_PREFIX}empresas`,
      titulo: 'Atendimento por vídeo para empresas',
      imagem: { prompt: 'Tela de videochamada estilizada em roxo, título "Certificado para sua empresa, por vídeo".', imagem: null },
      postagem: {
        legenda: 'Certificado digital para sua empresa com atendimento por vídeo. Agende o melhor horário.',
        cta: 'Agende seu horário',
        verba: 'R$ 10 por dia (estimativa)',
        publico: 'Escritórios de contabilidade e pequenas empresas',
        quando: 'Segunda-feira, às 9h'
      },
      captura: { onde: 'Formulário no site', campos: ['Nome', 'Empresa', 'Telefone'] },
      resultado: { gasto: null, contatos: null, vendas: null },
      aprovados: [],
      publicacaoId: null,
      metricas: null,
      analise: null
    }
  ];
}
