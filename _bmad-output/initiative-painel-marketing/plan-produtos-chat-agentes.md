---
title: 'Produtos e serviços com chat salvo e escolha de agente'
type: feature
ticket: ''
created: '2026-12-24'
status: built
baseline_revision: 'e2b4416c7e6bcba27c570a6c9acfab4426ad8795'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: []
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** o trabalho de marketing de vários produtos se mistura numa conversa só, fora do sistema, e o contexto se perde.

**Approach:** tela de Produtos/serviços por empresa; cada produto tem uma conversa salva em que o dono escolhe o agente (ou Geral), com respostas pelo Gemini. Sinal de sucesso: criar dois produtos, conversar em cada um, recarregar, e ver histórico e contexto separados.

## Boundaries & Constraints

**Always:** tudo filtrado por `workspaceId`; chamada de IA só por `completeText` (custo registrado e teto diário); textos em português com acentos; instruções dos cinco agentes de `~/.claude/agents` adaptadas, sem prometer internet, ferramentas ou acesso a contas.

**Never:** publicar ou alterar anúncios; pesquisa na web; agentes criados pelo dono (etapa 2); ligar funil, anúncios e resultados ao produto (etapa 3); mudar os agentes das telas atuais; mexer na `main`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| R1 | Perguntar | produto, agente, texto | pergunta e resposta gravadas, resposta marcada com o agente | No error expected |
| R2 | IA falha ou teto atingido | provedor fora ou limite diário | nada é gravado; o texto digitado volta à caixa | mensagem clara |
| R3 | Outra empresa | id de produto de outra empresa | 404 | nada é lido nem gravado |
| R4 | Entrada inválida | nome vazio, agente desconhecido, texto vazio ou longo demais | 400 | mensagem clara |
| R5 | Conversa longa | mais mensagens que a janela | o mais antigo entra num resumo; o histórico completo segue visível | se o resumo falhar, responde com as últimas mensagens |

</frozen-after-approval>

## Code Map

- `prisma/schema.prisma` -- acrescentar modelos; `Workspace` ganha as relações
- `lib/db.ts` -- `handle`, `currentWorkspaceId`; `lib/api-error.ts` -- `ApiError`, `jsonBody`
- `lib/ai/complete.ts` -- `completeText` (só `system` + `user`; o histórico vai no `user`)
- `lib/ai/usage.ts` -- `AI_TASKS` ganha `conversa-produto`
- `lib/agents/memory.ts`, `memory-repo.ts` -- `activeMemory`, `memoryBlock`: memória da empresa
- `lib/agents/memory.ts` + `memory-repo.ts` -- padrão a seguir: regra pura + repositório injetado
- `lib/keepalive.ts`, `lib/api-client.ts` -- resposta demorada (`withKeepAlive`, `readKeepAliveJson`)
- `lib/nav.ts`, `lib/nav.test.ts`, `components/nav-icons.tsx` -- item de menu
- `app/clientes/` -- modelo de tela e CSS

## Tasks & Acceptance

**Execution:**
- [x] `prisma/schema.prisma` + migração -- `Product` (nome, tipo, descrição, preço, público, regras, resumo, resumidoAté) e `ProductMessage` (autor, agente, texto)
- [x] `lib/products/agents.ts` -- Geral, Estrategista, Analista, Meta Ads, Copywriter, Rastreamento
- [x] `lib/products/chat.ts` + `repo.ts` -- validação, montagem do contexto, resumo e gravação
- [x] `lib/products/chat.test.ts` -- casos R1 a R5, sem banco nem rede
- [x] `lib/ai/usage.ts` -- tarefa nova
- [x] `app/api/produtos/` -- listar, criar, editar, apagar e conversar
- [x] `app/produtos/` -- lista com formulário; `[id]` com chat e seletor de agente
- [x] `lib/nav.ts`, `lib/nav.test.ts`, `components/nav-icons.tsx` -- entrada "Produtos"

**Acceptance Criteria:**
- WHEN o dono troca de agente no meio da conversa, the system shall enviar ao novo agente o mesmo histórico do produto.
- WHEN o dono troca de empresa, the system shall mostrar apenas os produtos dela.
- WHEN o dono apaga um produto, the system shall pedir confirmação antes.

## Implementation Notes

## Plan Change Log

## Review Triage Log

## Design Notes

Conversa única e contínua por produto (várias conversas ficam para depois). Contexto enviado: instrução do agente, ficha do produto, memória da empresa, resumo e últimas 20 mensagens. Provedor preferido: Gemini, com a queda automática para outro provedor configurado que `completeText` já faz.

## Verification

**Commands:**
- `npm test && npm run typecheck && npm run lint` -- expected: código 0

**Manual checks:**
- com banco e chave do Gemini locais, criar produto, conversar e recarregar a página

## Review Triage Log

Revisão feita pela própria sessão, sem subagente (o dono não pediu agentes). Verificação: 1820 testes, typecheck e lint sem erros; teste manual em banco local descartável com Gemini real.

- medium: mensagens fora da janela e ainda não resumidas não iam para a IA. Corrigido, com teste.
- medium: erro da IA aparecia como "Erro interno". Corrigido.
- low: a página da conversa lia `params` fora de Suspense (aviso do Next). Corrigido.
- low: o texto digitado durante a espera podia ser sobrescrito; markdown aparecia cru. Corrigidos.
