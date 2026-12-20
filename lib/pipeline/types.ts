// Contrato dos Pipelines (rota /pipelines): uma estratégia comercial posta em prática, passo a passo, e acompanhada.
// Sem Prisma, Next nem rede aqui: o navegador também usa.
//
// Regras: nada é gerado, aprovado, publicado nem alterado sem o clique do dono; a sugestão da IA só muda o passo quando
// o dono clica em "Aplicar". Verba é sugestão (o anúncio é criado na Meta pelo dono). Número que não existe é null,
// nunca zero; com poucos dados o diagnóstico é "poucos dados", sem inventar conclusão.
//
// Rotas (protegidas pelo login, tudo por workspaceId):
//   GET    /api/pipelines                         → { pipelines: PipelineView[] }  (sem a imagem)
//   POST   /api/pipelines   { estrategiaId }      → { pipeline: PipelineView }     (a partir do plano salvo, sem IA)
//   GET    /api/pipelines/[id]                    → { pipeline: PipelineView }
//   PATCH  /api/pipelines/[id]  PipelinePatch     → { pipeline: PipelineView }
//   DELETE /api/pipelines/[id]                    → { ok: true }
//   POST   /api/pipelines/[id]/analisar           → { pipeline: PipelineView }     (keep-alive, IA; preenche analise)

export const PIPELINE_STEPS = ['imagem', 'postagem', 'captura', 'atendimento', 'resultado'] as const;
export type PipelineStepId = (typeof PIPELINE_STEPS)[number];

export interface PipelineImageStep {
  /** Prompt que o dono vê e edita. */
  prompt: string;
  /** Data URL da arte gerada; null enquanto não há. Só vem no GET por id e no PATCH. */
  imagem: string | null;
}

export interface PipelinePostStep {
  legenda: string;
  cta: string;
  verba: string;
  publico: string;
  quando: string;
}

export interface PipelineCaptureStep {
  onde: string;
  campos: string[];
}

export interface PipelineServiceStep {
  mensagens: { titulo: string; texto: string }[];
  objecoes: { objecao: string; resposta: string }[];
}

/** O que o dono informa. */
export interface PipelineResultStep {
  gasto: number | null;
  contatos: number | null;
  vendas: number | null;
}

/** Números do Instagram da publicação ligada ao pipeline (última coleta); null sem publicação ou sem coleta. */
export interface PipelineMetrics {
  alcance: number | null;
  salvamentos: number | null;
  curtidas: number | null;
  comentarios: number | null;
  coletadoEm: string;
}

export type PipelineHealth = 'indo-bem' | 'precisa-ajuste' | 'poucos-dados';

export interface PipelineAnalysis {
  situacao: PipelineHealth;
  percebido: string;
  /** Mudança proposta; null quando não há o que mudar. */
  sugestao: { passo: 'postagem'; campo: 'cta' | 'legenda' | 'publico' | 'quando' | 'verba'; valor: string; porque: string } | null;
  geradaEm: string;
}

export interface PipelineView {
  id: string;
  estrategiaId: string | null;
  titulo: string;
  imagem: PipelineImageStep;
  postagem: PipelinePostStep;
  captura: PipelineCaptureStep;
  atendimento: PipelineServiceStep;
  resultado: PipelineResultStep;
  aprovados: PipelineStepId[];
  /** Publicação do Instagram escolhida pelo dono (id da lista de /api/insights). */
  publicacaoId: string | null;
  metricas: PipelineMetrics | null;
  analise: PipelineAnalysis | null;
  createdAt: string;
  updatedAt: string;
}

export interface PipelinePatch {
  imagem?: Partial<PipelineImageStep>;
  postagem?: Partial<PipelinePostStep>;
  captura?: Partial<PipelineCaptureStep>;
  resultado?: Partial<PipelineResultStep>;
  aprovar?: { passo: PipelineStepId; aprovado: boolean };
  publicacaoId?: string | null;
  /** Aplica (true) ou descarta (false) a sugestão da análise. */
  aplicarSugestao?: boolean;
}
