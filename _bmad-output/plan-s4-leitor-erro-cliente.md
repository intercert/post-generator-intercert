---
title: 'S4: um só leitor de erro das rotas de API no cliente'
type: refactor
ticket: ''
created: '2026-12-14'
status: built
baseline_revision: '5113765fd261df1d4c287f47198c66004426ab5f'
route: full
route_source: auto
risk: low
review: quick
review_source: auto
lenses_ran: []
review_loop_iteration: 0
context: ['_bmad-output/agent-readiness-reestruturacao/agent-readiness-reestruturacao.md', 'AGENTS.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `errorFrom` e `readJson` existem em duas cópias idênticas, em `app/page.tsx` (linhas 94-118) e `app/marca/page.tsx` (82-106), e `lib/api-client.ts` (`apiJson`) tem uma terceira versão da mesma leitura de `{ error }`. Um erro de proxy tratado numa cópia e esquecido na outra seria um bug silencioso. Sinal de sucesso: uma só implementação, em `lib/api-client.ts`, usada pelas duas telas, com testes; as mensagens que a pessoa vê continuam as mesmas.

**Approach:** mover `errorFrom` e `readJson` (renomeada `readKeepAliveJson`, porque `readJson` já é outro nome em `lib/migrate-local.ts`) para `lib/api-client.ts`, extrair a leitura de `{ error }` num helper privado que `apiJson` também usa, e cobrir tudo com testes. Decisão AD-2 do diagnóstico.

## Boundaries & Constraints

**Always:** o comportamento fica idêntico, inclusive o que parece estranho: `readKeepAliveJson` deixa passar o `SyntaxError` quando o corpo não é JSON, e `apiJson` continua dizendo "O servidor não conseguiu concluir o pedido." sem a mensagem de proxy. A aba `og` continua tratada por `errorFrom`.

**Never:** mexer nas rotas de API, em `lib/keepalive.ts`, no JSX ou na lógica das telas além dos 4 pontos de chamada e dos imports; dividir `app/page.tsx` (S5); trocar o `fetch` das telas por um cliente novo; mudar `login-form.tsx`, `Sidebar.tsx` ou `use-providers.ts`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| C-01 | `errorFrom` com `{ error }` | resposta JSON `{ "error": "msg" }`, qualquer status | devolve `msg` | n/a |
| C-02 | `errorFrom` sem mensagem do app | 502, 503 ou 504 com corpo que não é JSON, ou JSON sem `error` em texto | texto do proxy: "O servidor demorou demais para responder..." | n/a |
| C-03 | `errorFrom` outros status | 500 ou 400 sem `{ error }` | devolve o `fallback` recebido | n/a |
| C-04 | `readKeepAliveJson` ok | objeto sem `error` (status 200) | devolve o objeto | n/a |
| C-05 | `readKeepAliveJson` com erro no corpo | `{ "error": "msg" }` com status 200 (keep-alive) | lança `Error('msg')` | n/a |
| C-06 | `readKeepAliveJson` corpo estranho | `null`, número ou texto JSON | lança `Error(fallback)` | corpo que não é JSON: rejeita com o `SyntaxError` de hoje |
| C-07 | `apiJson` | rede caiu; pedido abortado; `!ok` com `{ error }`; `!ok` sem JSON; ok | mensagem de rede; relança o abort; mensagem do corpo; "O servidor não conseguiu concluir o pedido."; devolve o JSON | igual a hoje |
| C-08 | Telas | os 4 pontos de chamada (`generate`, `og` em `page.tsx`; `analyze` em `marca/page.tsx`) | usam o helper importado, mesmas mensagens de fallback | `grep "function errorFrom\|function readJson" app` sem resultado |

</frozen-after-approval>

## Code Map

- `lib/api-client.ts` -- já tem `apiJson` e `jsonRequest`, usados por `post-store`, `use-brand`, `use-samples`, `use-calendar`. Acrescentar `errorFrom` e `readKeepAliveJson` (código copiado de `app/page.tsx:94-118`) e um helper privado `errorMessageOf(data: unknown): string | null` que `apiJson` (linhas 13-17) também passa a usar. Sem importar Next nem React.
- `lib/api-client.test.ts` -- NOVO. `Response` existe no Node; para `apiJson`, `vi.stubGlobal('fetch', ...)` (sem rede).
- `app/page.tsx` -- apagar as linhas 94-118 (`errorFrom`, `readJson` e o comentário); importar os dois de `@/lib/api-client`; usos nas linhas 337, 340, 364 (renomear `readJson` para `readKeepAliveJson`; manter o `eslint-disable` do `any`).
- `app/marca/page.tsx` -- idem: apagar 82-106; usos nas linhas 345-346.
- `AGENTS.md` -- no pitfall do keep-alive, apontar `errorFrom` e `readKeepAliveJson` como o jeito de ler essas rotas no cliente.
- Não mexer em: `app/login/login-form.tsx`, `components/Sidebar.tsx`, `lib/use-providers.ts`, `lib/migrate-local.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `lib/api-client.ts` -- `errorMessageOf`, `errorFrom`, `readKeepAliveJson`; `apiJson` usa `errorMessageOf`
- [x] `lib/api-client.test.ts` -- cobre C-01 a C-07
- [x] `app/page.tsx`, `app/marca/page.tsx` -- remover as cópias, importar, ajustar os 4 pontos de chamada
- [x] `AGENTS.md` -- uma frase no pitfall do keep-alive

**Acceptance Criteria:**
- C-01..C-08: WHEN `npm test`, `npm run typecheck` and `npm run lint` run, all shall exit 0 and the matrix tests shall run and pass.
- WHEN `grep -rn "function errorFrom\|function readJson" app` runs, it shall find nothing.
- WHEN `npm run build` runs, it shall exit 0.
- `lib/api-client.ts` shall import neither React nor `next/*`.

## Implementation Notes

- `lib/api-client.ts` ganhou `errorMessageOf` (privado), `errorFrom` e `readKeepAliveJson`; `apiJson` usa `errorMessageOf`. As duas telas perderam 58 linhas de cópia e importam os helpers. Os 4 pontos de chamada só mudaram o nome (`readJson` para `readKeepAliveJson`); o `eslint-disable` do `any` ficou onde estava.
- `lib/api-client.test.ts`: 16 testes (77 no total, 7 arquivos). Mutação de sanidade: trocar `504` por `0` em `errorFrom` quebrou 1 teste; código restaurado.
- `npm test`, `typecheck`, `lint` (só o aviso antigo do `Sidebar.tsx`) e `build` com código 0, sem linha de erro ou aviso no build; `grep "function errorFrom|function readJson" app` sem resultado; `lib/api-client.ts` sem imports.
- Teste extra: `readKeepAliveJson` aceita lista (`[1, 2]`), como o código antigo; registrado como caracterização.
- Não verificado: as mensagens de erro vistas na tela (sem navegador neste fluxo); cobertas pelos testes dos helpers e pelo `tsc`.
- Candidatos a fatia pequena depois (não corrigidos, por ser refatoração pura): `SyntaxError` cru em `readKeepAliveJson` quando o corpo vem cortado, e `apiJson` sem a mensagem de proxy.

## Plan Change Log

## Review Triage Log

Revisão rápida em linha (sem subagente). Diff lido por inteiro.

- Limites do plano: rotas, `keepalive`, JSX, `login-form`, `Sidebar` e `use-providers` sem alteração; só os imports e os 4 pontos de chamada nas telas.
- Matriz C-01..C-08 coberta (C-08 por `grep`, `tsc` e build).
- Nada a corrigir.

## Design Notes

Refatoração pura: nem o `SyntaxError` cru de `readKeepAliveJson` (a pessoa veria um texto técnico se o corpo viesse cortado) nem a falta da mensagem de proxy em `apiJson` são corrigidos aqui. São candidatos a uma fatia pequena depois, e os testes de caracterização deixam claro o que mudaria. `readJson` vira `readKeepAliveJson` para dizer o que a função faz e não colidir com o `readJson` de `lib/migrate-local.ts`. `errorFrom` mantém o nome porque tem 3 chamadas.

## Verification

**Commands:**
- `npm test` -- todas as suítes passam, nenhuma pulada
- `npm run typecheck` -- código 0
- `npm run lint` -- código 0, sem aviso novo
- `npm run build` -- código 0
- `grep -rn "function errorFrom\|function readJson" app` -- sem resultado
- Não verificado, por falta de navegador no fluxo: as mensagens de erro vistas na tela ao gerar ou analisar. Cobertas pelos testes dos helpers e pelo `tsc` nos 4 pontos de chamada.
