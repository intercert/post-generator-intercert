// Liga a trilha aos geradores que já existem (estratégia comercial e Arquiteto de funil) e ao banco.
import { IS_CONFIGURED } from '@/lib/ai-clients';
import { completeText } from '@/lib/ai/complete';
import { generateFunnel, parseFunnelBrief, pickFunnelProvider, requestFunnel } from '@/lib/agents/funnel';
import { lazyFunnelRepo, loadFunnelContext, prismaFunnelTaskRepo } from '@/lib/agents/funnel-server';
import { ApiError } from '@/lib/api-error';
import { getPrisma } from '@/lib/prisma';
import { parseVideoBrief } from '@/lib/video/brief';
import { generateVideoScript } from '@/lib/video/generate';
import { videoRepo } from '@/lib/video/server';
import { parseStrategyBrief } from '@/lib/strategy/brief';
import { NOTICE_AI_INVALID, generateStrategy } from '@/lib/strategy/generate';
import { strategyProvider, strategyRepo } from '@/lib/strategy/server';
import { prismaProductRepo } from './repo';
import { photoPrompt, type ContentKind, type TrailRunDeps } from './trail';

const join = (...parts: string[]) => parts.filter(Boolean).join('\n\n');

export function trailDeps(): TrailRunDeps {
  return {
    repo: prismaProductRepo(),
    async findStrategy(workspaceId, id) {
      const s = await strategyRepo().find(workspaceId, id);
      return s && { id: s.id, titulo: s.titulo, resumo: s.resumo, prioridade: s.prioridade, camadas: s.camadas.map(({ nome, acao }) => ({ nome, acao })) };
    },
    async findFunnel(workspaceId, id) {
      const f = await lazyFunnelRepo().find(workspaceId, id);
      return f && { id: f.id, titulo: f.titulo, resumo: f.resumo, estado: f.estado, totalPecas: f.pecas.length, pecas: f.pecas.map(({ id, dia, tipo, titulo, tema, cta }) => ({ id, dia, tipo, titulo, tema, cta })) };
    },
    async listContent(workspaceId, productId) {
      const rows = await getPrisma().productContent.findMany({ where: { workspaceId, productId } });
      return rows.map(({ funnelId, pieceId, tipo, videoId, texto }) => ({ funnelId, pieceId, tipo: tipo as ContentKind, videoId, texto }));
    },
    async videoExists(workspaceId, id) {
      return (await videoRepo().find(workspaceId, id)) !== null;
    },
    async saveContent(workspaceId, productId, row) {
      await getPrisma().productContent.upsert({
        where: { productId_pieceId: { productId, pieceId: row.pieceId } },
        create: { workspaceId, productId, ...row },
        update: row
      });
    },
    async createVideo(workspaceId, input) {
      const brief = parseVideoBrief({ pedido: input.pedido, formato: 'reels', proporcao: '9:16' });
      const { brand, memoria, ficha } = await loadFunnelContext(workspaceId);
      const { script, origem } = await generateVideoScript({
        brief,
        brand,
        memoria: join(memoria, input.conversa),
        ficha: join(ficha, input.ficha),
        complete: completeText,
        provider: strategyProvider(),
        workspaceId
      });
      const saved = await videoRepo().create(workspaceId, { briefing: brief, script, origem });
      return { id: saved.id, aviso: origem === 'modelo' ? (script.avisos[0] ?? null) : null };
    },
    async createPhoto(workspaceId, input) {
      const provider = strategyProvider();
      if (!provider) throw new ApiError('Nenhuma IA de texto está configurada.', 503);
      const { memoria, ficha } = await loadFunnelContext(workspaceId);
      const prompt = photoPrompt({ piece: input.piece, ficha: join(ficha, input.ficha), conversa: join(memoria, input.conversa) });
      let text = '';
      try {
        text = (await completeText({ task: 'conversa-produto', provider, ...prompt, maxTokens: 2500, workspaceId })).text.trim();
      } catch (error) {
        if (error instanceof ApiError) throw error;
      }
      if (!text) throw new ApiError('A IA não conseguiu escrever o roteiro agora. Tente de novo em instantes.', 502);
      return text.slice(0, 8000);
    },
    async createStrategy(workspaceId, input) {
      const brief = parseStrategyBrief(input.brief);
      const { brand, memoria, ficha } = await loadFunnelContext(workspaceId);
      const generate = () =>
        generateStrategy({
          brief,
          brand,
          memoria: join(memoria, input.conversa),
          ficha: join(ficha, input.ficha),
          complete: completeText,
          provider: strategyProvider(),
          workspaceId
        });
      let result = await generate();
      // A conferência recusa o plano inteiro por uma frase com dado que ninguém informou; uma segunda tentativa costuma passar
      if (result.origem === 'modelo' && result.plan.avisos.includes(NOTICE_AI_INVALID)) result = await generate();
      const { plan, origem } = result;
      const saved = await strategyRepo().create(workspaceId, { briefing: brief, plan, origem });
      return { id: saved.id, aviso: origem === 'modelo' ? (plan.avisos[0] ?? null) : null };
    },
    async createFunnel(workspaceId, input) {
      const brief = parseFunnelBrief(input.brief);
      const provider = pickFunnelProvider(IS_CONFIGURED);
      const { brand, memoria, ficha } = await loadFunnelContext(workspaceId);
      const generated = await generateFunnel({
        brief,
        brand,
        memoria: join(memoria, input.conversa),
        ficha: join(ficha, input.ficha),
        complete: provider ? completeText : undefined,
        provider,
        workspaceId
      });
      const result = await requestFunnel({ repo: lazyFunnelRepo(), tasks: prismaFunnelTaskRepo() }, workspaceId, generated, brief);
      return { id: result.funil.id, aviso: generated.ia.usada ? null : (result.avisos[0] ?? null) };
    }
  };
}
