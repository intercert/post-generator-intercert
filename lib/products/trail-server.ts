// Liga a trilha aos geradores que já existem (estratégia comercial e Arquiteto de funil) e ao banco.
import { IS_CONFIGURED } from '@/lib/ai-clients';
import { completeText } from '@/lib/ai/complete';
import { generateFunnel, parseFunnelBrief, pickFunnelProvider, requestFunnel } from '@/lib/agents/funnel';
import { lazyFunnelRepo, loadFunnelContext, prismaFunnelTaskRepo } from '@/lib/agents/funnel-server';
import { parseStrategyBrief } from '@/lib/strategy/brief';
import { NOTICE_AI_INVALID, generateStrategy } from '@/lib/strategy/generate';
import { strategyProvider, strategyRepo } from '@/lib/strategy/server';
import { prismaProductRepo } from './repo';
import type { TrailRunDeps } from './trail';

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
      return f && { id: f.id, titulo: f.titulo, resumo: f.resumo, estado: f.estado, totalPecas: f.pecas.length };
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
