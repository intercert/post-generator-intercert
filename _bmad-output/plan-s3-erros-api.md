---
title: 'S3: um só sistema de erros nas rotas de API'
type: refactor
ticket: ''
created: '2026-12-14'
status: built
baseline_revision: 'c72b5e78a4240d35e080e6b9c8a31bcd6f00d487'
route: full
route_source: auto
risk: medium
review: quick
review_source: auto
lenses_ran: []
review_loop_iteration: 0
context: ['_bmad-output/agent-readiness-reestruturacao/agent-readiness-reestruturacao.md', 'AGENTS.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** dois sistemas de erro convivem: `ApiError` + `jsonBody` + `handle()` em `lib/db.ts` (8 rotas de dados) e `HttpError` + `readJsonBody` em `lib/ai-clients.ts` (`generate`, `analyze`). Um agente que adiciona uma rota não sabe qual copiar, e `generate`/`analyze` repetem o mesmo `catch`. Sinal de sucesso: existe uma só classe de erro (`ApiError`) e um só leitor de corpo (`jsonBody`), e as respostas de erro de todas as rotas têm o mesmo formato de antes.

**Approach:** extrair `ApiError`, `jsonBody` e uma `errorResponse(error, tag)` para `lib/api-error.ts`, sem dependência de banco, e fazer `db.ts`, `ai-clients.ts` e as rotas usarem esse arquivo. `HttpError` e `readJsonBody` deixam de existir. Decisão AD-1 do diagnóstico.

## Boundaries & Constraints

**Always:** as mensagens de erro e os status continuam os mesmos. `generate` e `analyze` continuam devolvendo o erro no corpo como `{ error }` dentro do `withKeepAlive`. O `handle()` continua só em `lib/db.ts`, porque descreve erros do banco.

**Never:** mexer no `og`, `login`, `providers`, em `lib/keepalive.ts`, na lógica de geração ou no fallback do Unsplash (AD-3, decisão de produto aberta). Não unificar o leitor de erro do cliente (`errorFrom`/`readJson` em `app/page.tsx` e `app/marca/page.tsx`): é a S4. Não dividir `generate` (S6).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E-01 | Corpo inválido em IA | `generate` ou `analyze` com texto que não é JSON | `{ error: 'Corpo da requisição inválido. Envie um JSON.' }`, status 400 | sem exceção vazando |
| E-02 | Corpo é uma lista | `generate` ou `analyze` com `[]` | mesma mensagem do E-01 (antes passava e caía em "Informe um tema.") | única mudança de comportamento, só a mensagem |
| E-03 | Erro esperado em IA | tema vazio, formato inválido, modelo inválido, nenhuma chave de IA | mesma mensagem e status de hoje (400, 400, 400, 503) | corpo `{ error }` |
| E-04 | IA indisponível | todos os provedores falham | `{ error: 'Os modelos de IA não conseguiram ...' }`, 502 | igual a hoje |
| E-05 | Erro inesperado em IA | exceção qualquer | `{ error: 'Erro interno no servidor.' }`, 500, log `Erro na rota /api/<nome>` | detalhe só no log |
| E-06 | Rotas de dados | qualquer rota que usa `handle()` | respostas idênticas às de hoje, inclusive erro do banco 503 | sem alteração |
| E-07 | `jsonBody` | objeto, lista, `null`, texto, corpo vazio | só objeto simples passa; o resto lança `ApiError` 400 | mensagem em português |
| E-08 | `errorResponse` | `ApiError(msg, 409)` e `new Error('x')` | `{ error: msg }` com 409; `{ error: 'Erro interno no servidor.' }` com 500 | log do erro inesperado com a tag da rota |

</frozen-after-approval>

## Code Map

- `lib/api-error.ts` -- NOVO. `ApiError(message, status)`, `jsonBody(req)` (rejeita lista), `errorResponse(error, tag)`. Sem importar banco, Prisma nem Next. Usar `Response.json`.
- `lib/db.ts` -- remover `ApiError` (linhas 29-35) e `jsonBody` (157-165); importar `ApiError` de `@/lib/api-error` (usado em `handle` e `slotOf`); `handle()` passa a chamar `errorResponse` no ramo de `ApiError`. Não re-exportar.
- `lib/ai-clients.ts` -- remover `HttpError` (9-15) e `readJsonBody` (92-100); `providerOrder` (38) e `parseProvider` (46) lançam `ApiError`.
- `app/api/generate/route.ts` -- imports (32, 40), usos em 688-734, `catch` em 780-786 vira `return errorResponse(error, '/api/generate')`.
- `app/api/analyze/route.ts` -- imports (14, 22), usos em 257-304, `catch` em 313-319 vira `errorResponse(error, '/api/analyze')`.
- Rotas de dados que importam `ApiError`/`jsonBody` de `@/lib/db`: `posts/[date]`, `posts/[date]/image`, `calendar`, `calendar/[date]`, `calendar/import`, `brand`, `brand/samples`. Só troca o caminho do import (`handle`, `currentWorkspaceId`, `slotOf` continuam em `@/lib/db`). `posts/route.ts` só usa `handle`.
- `lib/keepalive.ts` -- só ler: lê o corpo da resposta e descarta o status.
- `lib/ref-art.ts` importa `ai-clients`; conferir que não usa `HttpError`.
- `AGENTS.md` -- bloco `bmad:context`, "Conventions": uma linha dizendo que erro esperado é `throw new ApiError(msg, status)` e que `jsonBody` lê o corpo.
- Reaproveitar o estilo de teste de `lib/db-env.test.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `lib/api-error.ts` -- criar `ApiError`, `jsonBody`, `errorResponse`
- [x] `lib/api-error.test.ts` -- cobre E-07 e E-08 (silenciar o `console.error` com `vi.spyOn`)
- [x] `lib/db.ts`, `lib/ai-clients.ts` -- trocar pelas importações novas e apagar as definições antigas
- [x] `app/api/generate/route.ts`, `app/api/analyze/route.ts` -- `ApiError`, `jsonBody` e `errorResponse`
- [x] 7 rotas de dados -- só o caminho do import
- [x] `AGENTS.md` -- linha da convenção

**Acceptance Criteria:**
- E-01..E-08: WHEN `npm test`, `npm run typecheck` and `npm run lint` run, all shall exit 0, and the matrix tests shall run and pass.
- WHEN `grep -rn "HttpError\|readJsonBody" app lib` runs, it shall find nothing.
- `lib/api-error.ts` shall import neither `@/lib/prisma`, `@/lib/db`, `@/lib/ai-clients` nor `next/server`.

## Implementation Notes

- 14 arquivos tocados (3 novos, 11 alterados); `npm test` 61 testes (10 novos em `lib/api-error.test.ts`), `typecheck` e `lint` com código 0 (o lint mantém o aviso antigo de `components/Sidebar.tsx`).
- `grep HttpError|readJsonBody` em `app` e `lib`: nada.
- `handle()` chama `errorResponse(error, 'da API')` só para formatar o `ApiError`; o log do erro inesperado continua `Erro na API:` como antes.
- Fumaça: o `next dev` não ficou de pé, parou no aviso de segurança do Next 16.4.3 (S7). Em troca, um teste descartável (já apagado) chamou os handlers direto: `generate` e `analyze` com corpo inválido, lista e vazio devolvem a mensagem do E-01 dentro do corpo com status 200 (keep-alive); `Informe um tema.`, `Envie ao menos um post para analisar.` e `Modelo de IA inválido.` saíram iguais; `PUT /api/calendar` com lixo devolve 400 com a mesma mensagem. Não coberto de ponta a ponta: E-04 (502 com IA real) e erro de banco 503.

## Plan Change Log

## Review Triage Log

Revisão rápida em linha (sem subagente). Diff lido por inteiro.

- Limites do plano: `og`, `login`, `providers`, `keepalive` e a lógica de geração sem alteração; `api-error.ts` sem imports.
- Matriz E-01..E-08: E-01, E-02, E-03, E-06 pela fumaça; E-05, E-07, E-08 por testes; E-04 só por leitura do diff (troca de classe, mesma mensagem e status).
- Nada a corrigir.

## Design Notes

Sem re-export em `db.ts`: um só caminho de import evita que um agente aprenda dois. O custo é trocar o import em 7 rotas, que o `tsc` confere. `errorResponse` fica fora de `db.ts` porque `generate`/`analyze` não devem depender do banco só para formatar um erro. Rotas fora do `handle()` (`og`, `login`, `providers`) ficam como estão: não têm corpo para validar nem erros do banco.

## Verification

**Commands:**
- `npm test` -- todas as suítes passam, nenhuma pulada
- `npm run typecheck` -- código de saída 0
- `npm run lint` -- código de saída 0, sem aviso novo
- `grep -rn "HttpError\|readJsonBody" app lib` -- sem resultado
- Fumaça opcional, se o `.env` tiver `LOGIN_EMAIL`/`LOGIN_PASSWORD`: com `next dev`, entrar por `/api/login` e mandar corpo inválido a `/api/generate`, `/api/analyze` e `/api/calendar`, conferindo a mensagem do E-01. Sem credenciais, registrar como não verificado.
