---
title: 'S5: dividir app/page.tsx (tela de gerar post)'
type: refactor
ticket: ''
created: '2026-12-14'
status: built
baseline_revision: '86b8f06a1f7f5cdfedcb66ac8d1d0247675c4eca'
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

**Problem:** `app/page.tsx` tem 914 linhas: um componente de 750 linhas com 23 hooks, a chamada de geração, o mapeamento da resposta e três áreas de tela misturadas. É o arquivo que mais mudou no histórico (4 de 7 commits) e o mais caro para um agente ler. Sinal de sucesso: `page.tsx` com cerca de 300 linhas, cada pedaço num arquivo com um nome que diz o que é, e a tela idêntica para quem usa.

**Approach:** refatoração sem mudar comportamento, em arquivos privados de `app/_home/` (pasta com `_` não vira rota). Os blocos de JSX saem para componentes que recebem props; a chamada às rotas e o mapeamento da resposta saem para um módulo sem React, com testes. Estado, hooks e efeitos continuam em `page.tsx`.

## Boundaries & Constraints

**Always:** o JSX, as classes CSS, os textos e a ordem dos elementos ficam exatamente como estão. Cada arquivo novo começa só com os imports de que precisa. Comentários existentes acompanham o código que explicam. O `eslint-disable` do `<img>` e o do `any` ficam junto da linha que justifica.

**Never:** mudar `app/globals.css`, as rotas de API, `lib/`, `components/` (exceto criar arquivos em `app/_home/`); mexer em `app/calendario/page.tsx` ou `app/marca/page.tsx` (921 e 737 linhas, ficam para depois); levar `useState`/`useEffect` para hooks novos ou "melhorar" a lógica (o efeito do `?auto=1` e o `eslint-disable` dele ficam onde estão); corrigir o fallback do Unsplash (AD-3).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| H-01 | Tela idêntica | HTML de `<main>` no estado inicial, antes e depois, no navegador do app, com login de teste e o banco apontado para um endereço que recusa conexão | os dois HTML são iguais | diferença: parar e achar a causa |
| H-02 | Mapeamento da resposta | `toGeneratedPost(data, format, imageUrl, now)` | título sem `**`; `modo` só é `referencias` se `data.modo === 'referencias'`; `imageWarning` e `modoAviso` caem em `''`; JSONs com 2 espaços; arquivo `post-<formato>-<now>.png` | n/a |
| H-03 | Dados para salvar | `toSavePayload(data, format, entry, blob)` | mesmos campos de hoje, sem `**` no título, JSONs com 2 espaços, `image` é o blob | n/a |
| H-04 | Pedido pelo caminho do template | `generate` devolve `modo: 'template'`; `og` devolve imagem | chama `/api/generate` e depois `/api/og` com os mesmos corpos de hoje; devolve dados e blob; avisa a etapa "arte" antes do `og` | n/a |
| H-05 | Erros do pedido | corpo `{ error }` com status 200; `og` com `!ok` | lança a mensagem do corpo; lança a de `errorFrom` com o fallback "Não foi possível montar a arte do post." | pedido abortado: o `signal` segue para os dois `fetch` |
| H-06 | Tamanho e escopo | `wc -l`, `git diff --stat` | `page.tsx` até 350 linhas; nenhum arquivo novo acima de 250; o diff só toca `app/page.tsx`, `app/_home/*`, `vitest.config.mts`, `AGENTS.md` e o plano | arquivo fora do escopo: reverter |
| H-07 | Checagens | `npm test`, `typecheck`, `lint`, `build` | os quatro com código 0; lint sem aviso novo | n/a |
| H-08 | Fluxos com dados | gerar um post, reabrir um dia com post salvo, abrir pelo calendário com `?auto=1` | iguais a antes | **não verificável por mim** (exige banco e chaves de IA): pedir ao dono um teste de 2 minutos |

</frozen-after-approval>

## Code Map

- `app/page.tsx` (914 linhas): tipos 28-50; constantes 52-88; `CopyBlock` 95-150; `MiniRatio` 152-159; `GeneratorPage` 161-914. Dentro do componente: estado e derivados 162-259; `generate` 274-402 (fetch de `/api/generate` 297, `/api/og` 323, `savePost` 366); efeito do `?auto=1` 404-415; cópia da legenda 417-427; JSX 433-912.
- Blocos de JSX: faixa "Para postar" 447-486; cartão do dia 490-529; coluna do palco 707-781 (placa, vazio, carregando, aviso); resultado 783-909 (legenda, baixar, prompts).
- `app/_home/types.ts` -- `Provider`, `Step`, `CopyState`, `GeneratedPost`. `constants.ts` -- `ART_MODE_OPTIONS`, `PROVIDERS`, `OCCASIONS`, `STEP_MESSAGES`.
- `app/_home/CopyBlock.tsx`, `MiniRatio.tsx` -- copiados sem mudança.
- `app/_home/PendingStrip.tsx` -- props `pending`, `today`. `DayCard.tsx` -- props `entry`, `otherEntry`, `topic`, `onTopic`. `Stage.tsx` -- placa, estados vazio/carregando, faixas seguras, aviso. `ResultPanel.tsx` -- bloco `current && !loading`, com legenda e prompts; props explícitas, sem contexto.
- `app/_home/generate-request.ts` -- sem React: `requestPost(...)` (os dois `fetch`, `errorFrom`, `readKeepAliveJson`, `coverToPng`), `toGeneratedPost`, `toSavePayload`. O relógio e o `callback` da etapa entram como argumentos para testar.
- `app/_home/generate-request.test.ts` -- NOVO; `vi.stubGlobal('fetch', ...)`, só o caminho do template (o da arte por referências usa canvas). O `include` do Vitest passa a ter `app/_home/**/*.test.ts`.
- Não mexer em: `lib/api-client.ts` (usar como está), `app/globals.css`, `app/calendario`, `app/marca`.

## Tasks & Acceptance

**Execution:**
- [x] Antes de editar: capturar o HTML de `<main>` (H-01) em `next dev` com `LOGIN_EMAIL`, `LOGIN_PASSWORD` e `AUTH_SECRET` de teste e `DB_HOST=127.0.0.1 DB_PORT=1`, passados só ao processo; entrar com essas credenciais de teste na tela de login; nunca usar as do `.env`
- [x] `types.ts`, `constants.ts`, `CopyBlock.tsx`, `MiniRatio.tsx`
- [x] `PendingStrip.tsx`, `DayCard.tsx`, `Stage.tsx`, `ResultPanel.tsx`
- [x] `generate-request.ts` e `generate-request.test.ts`; ampliar o `include` em `vitest.config.mts`
- [x] `app/page.tsx` enxuto: importa tudo, mantém estado, derivados, efeitos e handlers
- [x] capturar o HTML depois e comparar; rodar H-06 e H-07
- [x] `AGENTS.md`: uma linha em "Where things are" apontando `app/_home/`

**Acceptance Criteria:**
- H-01..H-07: WHEN the checks run, they shall pass as described; any row that cannot run shall be reported as not verified, never as passed.
- WHEN `grep -n "fetch(" app/page.tsx` runs, it shall find nothing.
- H-08 shall be reported as pending the owner's manual check.

## Implementation Notes

- `app/page.tsx` foi de 914 para **326 linhas**. Em `app/_home/`: `types.ts`, `constants.ts`, `CopyBlock`, `MiniRatio`, `PendingStrip`, `DayCard`, `TopicBlock`, `FormatPicker`, `ArtModePicker`, `ProviderPicker`, `Stage`, `ResultPanel`, `generate-request.ts` e `generate-request.test.ts`. O maior arquivo novo é o teste (194 linhas); o maior de código é `ResultPanel` (155).
- Os blocos de JSX foram copiados por faixa de linhas e só desindentados; as únicas trocas de texto foram os nomes de props (`setTopic` para `onTopic` etc.). `limit` e `over` da legenda passaram para dentro do `ResultPanel`, que os deriva de `current.format` (era `current?.format ?? selected`, com `current` sempre definido ali).
- **H-01 foi além do plano:** em vez de só o estado inicial, um roteiro no navegador (login de teste, banco apontado para `127.0.0.1:1`, API simulada no próprio navegador por `window.fetch`) comparou o HTML de `<main>` em **12 estados**: inicial, chip, story, LinkedIn, Ajustes aberto, **gerando, resultado, prompts abertos, legenda editada** (geração automática por `?auto=1`, salvamento e reabertura do post), segundo post do dia, faixa "Para postar" e dia já gerado. Antes e depois: **12 de 12 idênticos**; o roteiro rodou duas vezes na versão antiga (determinístico). Controle negativo: trocar um texto do `Stage` mudou os 12 estados; texto restaurado. As ids do React e os `blob:`/carimbo do nome do arquivo foram normalizados antes de comparar.
- `generate-request.test.ts`: 14 testes (85 no total, 8 arquivos). `vitest.config.mts` passou a incluir `app/_home/**/*.test.ts`.
- `npm test`, `typecheck`, `lint` (só o aviso antigo do `Sidebar.tsx`) e `build` (18 rotas, sem aviso) com código 0; `grep "fetch(" app/page.tsx` sem resultado. Servidor `next dev` e coletor local parados; porta 3917 livre.
- **H-08 continua com o dono:** a API simulada exercitou o fluxo, mas não uma IA nem o banco de verdade. Falta um teste manual de 2 minutos: gerar um post de um dia do calendário, reabrir um dia com post salvo e abrir pelo botão "Gerar post" do calendário (`?auto=1`). O caminho da arte "IA com referências" (canvas) não foi exercitado nem em teste nem no navegador.


## Plan Change Log

- 2026-12-14, durante a implementação: o plano previa `page.tsx` com cerca de 300 linhas e a regra H-06 de no máximo 350, mas só com as áreas listadas o arquivo ficava em 456. Para cumprir H-06 extraí também os quatro blocos do formulário (`TopicBlock`, `FormatPicker`, `ArtModePicker`, `ProviderPicker`), do mesmo jeito que os demais: JSX copiado, só props. Sem mudança de intenção nem de regra; o bloco congelado não foi tocado.

## Review Triage Log

Revisão rápida em linha (sem subagente). Diff lido; a verificação principal foi a comparação de HTML.

- Limites do plano: `globals.css`, rotas, `lib/`, `components/`, `calendario` e `marca` sem alteração; nenhum hook novo; o efeito do `?auto=1` e o `eslint-disable` dele ficaram em `page.tsx`; o `eslint-disable` do `any` acompanhou o tipo `PostResponse`.
- Matriz H-01..H-07 executada (H-01 ampliada); H-08 pendente, com o dono.
- Nada a corrigir.

## Design Notes

Os componentes ficam "burros": só props e JSX. Estado e efeitos não saem de `page.tsx`, porque separá-los de verdade (hooks de geração, de rascunho, de legenda) é outra fatia com risco de comportamento, e o efeito do `?auto=1` depende de `generate` ser recriada a cada render (o `eslint-disable` dele registra isso). `generate-request.ts` é o único pedaço que vira lógica separada, porque é onde há regra (o que vira título, quando é `referencias`, o que se salva) e porque dá para testar sem React. Se a comparação H-01 acusar diferença que não se explica, o plano manda parar, não "ajustar". Dividir `calendario` e `marca` fica para depois, cada um com a sua rede de verificação.

## Verification

**Commands:**
- `npm test` -- todas as suítes passam, nenhuma pulada
- `npm run typecheck`, `npm run lint`, `npm run build` -- código 0
- `wc -l app/page.tsx app/_home/*` e `grep -n "fetch(" app/page.tsx`
- H-01: comparar os dois HTML de `<main>` (antes e depois) com `diff`; parar o `next dev` ao final
