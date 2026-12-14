---
title: 'S2: rede de segurança com Vitest'
type: chore
ticket: ''
created: '2026-12-14'
status: built
baseline_revision: '8876f8f40d1eb6f7455e1aa28b6e0f10512fec58'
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

**Problem:** o projeto não tem testes. Refatorar `app/page.tsx` e as rotas de IA (fatias S3 a S6) só teria `tsc` como rede. Sinal de sucesso: `npm test` roda sem banco, rede nem chaves de API e passa.

**Approach:** instalar o Vitest e escrever testes de caracterização (descrevem o comportamento de hoje, não o desejado) das funções puras de `lib/calendar.ts`, `lib/brand.ts`, `lib/formats.ts`, `lib/auth.ts` e `lib/db-env.ts`. Decisão do dono em 2026-12-14: usar Vitest.

## Boundaries & Constraints

**Always:** os testes ficam ao lado do código (`lib/<nome>.test.ts`), em português, e importam o código como `@/lib/...`. Datas dos testes nascem no fuso local (`new Date(ano, mês, dia)`), para passar em qualquer fuso.

**Never:** alterar o código de `lib/` para fazê-lo passar (um comportamento estranho vira nota em Implementation Notes e entrada em `_bmad-output/deferred-work.md`); importar `lib/prisma.ts`, `lib/db.ts` ou `lib/ai-clients.ts`; testar `lib/image-tools.ts` (depende do navegador); testar as rotas `generate` e `analyze` (S3).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| T-01 | Datas do calendário | `parseISO` com `2028-02-29`, `2026-02-30`, `2026-1-5`, número | aceita o bissexto; rejeita as demais com `null` | sem exceção |
| T-02 | Entrada normalizada | `normalizeEntry` com textos longos, espaços extras, status e posição inválidos | limites de `ENTRY_LIMITS`, espaços colapsados, `status: 'pendente'`, `slot: 1` | data inválida devolve `null` |
| T-03 | Lista normalizada | `normalizeEntries` com a mesma data e posição duas vezes | a última vence; ordem por data e depois posição | entrada que não é lista devolve `[]` |
| T-04 | Texto colado | `parseCalendarText` com seta, ponto, hífen, data numérica, data repetida 2 e 3 vezes, 30 de fevereiro, linha sem data | objetivo após seta; data comemorativa após `Dia do...`; 2ª ocorrência vira posição 2 | `problems` lista a 3ª repetição, a data inválida e a linha ignorada |
| T-05 | Calendário visual | `formatDay`, `weekdayOf`, `monthWeeks(2026, 11)` | `25 de dezembro`, dia da semana abreviado, semanas de 7 células de domingo a sábado | data inválida devolve o texto original e `''` |
| T-06 | Marca normalizada | `normalizeBrand` com `null`, `{}`, cor `#abc`, cor inválida, logo sem PNG, layouts repetidos | padrão completo; `#AABBCC`; cor padrão; logo `''`; um layout por tipo | nunca lança erro |
| T-07 | Cores e formato | `parseHex`, `contrastRatio`, `inkOn`, `formatKindOfSize(1080, 1920)` e `(1080, 1350)` | `#RRGGBB` maiúsculo; contraste de preto e branco = 21; texto branco em fundo escuro; story e feed | hex inválido devolve `null` |
| T-08 | Catálogo de formatos | `getFormat`, `FORMATS`, `getNetwork` | ids únicos; `DEFAULT_FORMAT_ID` existe; `dalleSize` e orientação coerentes com `imagenRatio` e dimensões | id desconhecido devolve `undefined`; rede desconhecida devolve a primeira |
| T-09 | Sessão por token | `createSessionToken`, `verifySessionToken`, `checkCredentials` com `LOGIN_EMAIL` e `LOGIN_PASSWORD` | token válido passa; adulterado e expirado falham; e-mail ignora caixa e espaços; senha é exata | sem as variáveis, criar token lança erro e verificar devolve `false` |
| T-10 | Variáveis do banco | `readDbEnv`, `dbUrl` | porta padrão 3306; senha vazia aceita; usuário e senha codificados na URL | falta de variável e porta inválida lançam erro em português |

</frozen-after-approval>

## Code Map

- `lib/calendar.ts` -- funções puras de data (usa `new Date(ano, mês, dia)`, fuso local); `parseCalendarText` é o maior alvo.
- `lib/brand.ts` -- `normalizeBrand`, `DEFAULT_BRAND`, `parseHex`, `contrastRatio`, `inkOn`, `formatKindOfSize`, `layoutsFor`, `logoPositionFor`.
- `lib/formats.ts` -- `NETWORKS`, `FORMATS`, `getFormat`, `getNetwork`.
- `lib/auth.ts` -- Web Crypto (existe como `crypto` global no Node); lê `LOGIN_EMAIL`, `LOGIN_PASSWORD`, `AUTH_SECRET` de `process.env` (use `vi.stubEnv` e `vi.useFakeTimers`).
- `lib/db-env.ts` -- `readDbEnv(env)` recebe o objeto de variáveis; não precisa mexer em `process.env`.
- `tsconfig.json` -- alias `@/*` aponta para a raiz; `include` pega `**/*.ts`, então os testes entram no `npm run typecheck`.
- `package.json` -- scripts `lint` e `typecheck` já existem; falta `test`. `engines.node` é `^22.13.0 || >=24`.
- `AGENTS.md` -- bloco `bmad:context`, seção "Running and verifying".
- Não mexer em: código de `lib/` e `app/`.

## Tasks & Acceptance

**Execution:**
- [x] `package.json` -- `npm install -D vitest` e script `"test": "vitest run"` -- executa a suíte uma vez, sem modo watch
- [x] `vitest.config.mts` -- alias `@` para a raiz, ambiente `node`, `include: ['lib/**/*.test.ts']` -- os testes resolvem `@/lib/...`
- [x] `lib/calendar.test.ts` -- cobre T-01 a T-05
- [x] `lib/brand.test.ts` -- cobre T-06 e T-07
- [x] `lib/formats.test.ts` -- cobre T-08
- [x] `lib/auth.test.ts` -- cobre T-09
- [x] `lib/db-env.test.ts` -- cobre T-10
- [x] `AGENTS.md` -- acrescentar `npm test` à linha de verificação

**Acceptance Criteria:**
- T-01..T-10: WHEN `npm test` runs with no database, network or API key, the suite shall pass and run every matrix row.
- WHEN `npm run typecheck` and `npm run lint` run after the change, both shall exit with code 0 and the lint shall report no new warning.
- The test files shall import none of `lib/prisma.ts`, `lib/db.ts`, `lib/ai-clients.ts`.

## Implementation Notes

- 5 arquivos de teste, 51 testes; `npm test` leva ~150 ms. Todos passam também com `TZ=UTC`, `America/Los_Angeles` e `Pacific/Kiritimati`.
- O config ficou `vitest.config.mts` (não `.ts`): o `package.json` não declara `"type": "module"` e o Vite avisava sobre ESM em arquivo CommonJS.
- `npm install -D vitest` falhou com ERESOLVE: o Vitest 5 pede `@types/node` `^22 || >=24` e o projeto tinha `^20`. Subi `@types/node` para `^22.20.8`, coerente com o `engines` (`^22.13.0 || >=24`). `npm run typecheck` segue com código 0.
- Mutação de sanidade: trocar `pad(month + 1)` por `pad(month)` em `lib/calendar.ts` quebrou 5 testes; código restaurado (sem diff em `lib/calendar.ts`).
- Nenhum comportamento estranho encontrado; nada novo em `deferred-work.md`.
- `npm audit` mostra 18 vulnerabilidades (1 crítica, 7 altas), nenhuma ligada a vitest/vite/esbuild. Já existiam; fica para a S7.

## Plan Change Log

## Review Triage Log

Revisão rápida feita em linha (sem subagente, pois o dono não autorizou). Diff lido por inteiro.

- Limites do plano: nenhum teste importa `lib/prisma.ts`, `lib/db.ts` nem `lib/ai-clients.ts`; `lib/` e `app/` sem alteração. Cumprido.
- Matriz T-01..T-10: cada linha tem teste que rodou e passou.
- Nada a corrigir.

## Design Notes

Teste de caracterização afirma o que o código faz hoje. Um comportamento suspeito não é corrigido aqui: a expectativa registra o comportamento atual, com um comentário curto dizendo por que ele surpreende.

## Verification

**Commands:**
- `npm test` -- expected: todas as suítes passam, nenhuma pulada
- `npm run typecheck` -- expected: código de saída 0
- `npm run lint` -- expected: código de saída 0, sem erros
