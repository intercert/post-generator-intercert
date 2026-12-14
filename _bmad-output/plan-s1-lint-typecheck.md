---
title: 'S1: lint e typecheck utilizáveis'
type: chore
ticket: ''
created: '2026-12-14'
status: built
baseline_revision: 'c3dccf8225585d65429885b15dc861e136ae2659'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: []
review_loop_iteration: 0
context: ['_bmad-output/agent-readiness-reestruturacao/agent-readiness-reestruturacao.md', 'AGENTS.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `npm run lint` retorna 5 erros e 1561 avisos, todos de `public/pdf.worker.min.mjs` (arquivo gerado no `postinstall`, fora do git). O lint não serve como portão para um agente. Também não há script de typecheck nem versão de Node declarada. Sinal de sucesso: `npm run lint` termina com código 0 e `npm run typecheck` também.

**Approach:** Ignorar o arquivo gerado em `eslint.config.mjs`, criar o script `typecheck` (`tsc --noEmit`) e declarar `engines` do Node em `package.json`; depois atualizar a linha de verificação do bloco `bmad:context` em `AGENTS.md`.

**Decision:** `engines.node` é `^22.13.0 || >=24`, o mínimo que atende a todas as dependências (o Next sozinho pede `>=20.9.0`, mas `prisma` 7.10.0 pede `^20.19 || ^22.12 || >=24` e `pdfjs-dist` 6.4.299 pede `>=22.13.0 || >=24`). Resposta do dono em 2026-12-14.

</frozen-after-approval>

## Implementation Notes

Rota oneshot: três arquivos pequenos e uma linha de documentação, bem abaixo de 100 linhas.

- `eslint.config.mjs`: `public/pdf.worker.min.mjs` entra em `globalIgnores`.
- `package.json`: script `typecheck` (`tsc --noEmit`) e `engines.node` = `^22.13.0 || >=24`.
- `AGENTS.md`: a linha de verificação agora manda usar `npm run typecheck` e `npm run lint`.
- `package-lock.json` não foi tocado; o próximo `npm install` pode acrescentar `engines` ao registro raiz dele.

## Verification

**Commands:**
- `npm run lint` -- expected: código de saída 0, sem erros (no máximo o aviso de `components/Sidebar.tsx`)
- `npm run typecheck` -- expected: código de saída 0, sem mensagens

## Review Triage Log

Revisão `quick` feita pelo próprio agente, sem subagente (não autorizado nesta sessão), por inspeção do diff contra a Intent. Nenhum achado: o diff tem 7 linhas inseridas e 1 removida, só nos três arquivos planejados (`AGENTS.md`, `eslint.config.mjs`, `package.json`); `npm run lint` terminou com código 0 (0 erros, 1 aviso em `components/Sidebar.tsx`, que não faz parte da S1) e `npm run typecheck` com código 0.
