---
title: 'S6: dividir a rota /api/generate'
type: refactor
ticket: ''
created: '2026-12-14'
status: built
baseline_revision: '770e4ee35db483fffa1d9f9769447e8208b42b4b'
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

**Problem:** `app/api/generate/route.ts` tem 787 linhas e mistura sete assuntos: validação do pedido, o system prompt, as chamadas às três IAs de texto, a validação do JSON que elas devolvem, os prompts de imagem e do post completo, a geração da imagem e da arte com referências, e a orquestração. É o coração do produto e não tem nenhum teste. Sinal de sucesso: `route.ts` com a validação e a orquestração (até 150 linhas), cada assunto num arquivo com nome próprio, e um conjunto de testes que prova que a resposta da rota não mudou.

**Approach:** primeiro uma rede de segurança, depois a divisão. (1) Escrever testes de caracterização que chamam o `POST` da rota com as IAs, o banco e o Gemini simulados (`vi.mock`) e guardam as respostas e os prompts enviados em snapshots do Vitest; rodam e passam no código atual, e vão num commit próprio. (2) Mover o código, sem reescrever, para `lib/generate/`; os mesmos testes têm de passar sem tocar nos snapshots.

## Boundaries & Constraints

**Always:** o código movido fica byte a byte igual, só com `export`, imports e o novo caminho; os `console.log` e `console.warn` ficam. `route.ts` mantém `export const maxDuration = 180` e o `POST` com `withKeepAlive`. Os snapshots são escritos uma só vez, no código antigo; se um snapshot mudar durante a divisão, a divisão está errada, e não o snapshot.

**Never:** mudar o texto de qualquer prompt, o fallback do Unsplash (AD-3, decisão de produto aberta), as mensagens de erro, os modelos de IA ou a ordem dos provedores; tocar em `analyze`, `og`, `lib/ai-clients.ts`, `lib/ref-art.ts` ou nas telas; fazer chamada real a IA, ao banco ou à rede nos testes.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| G-01 | Caminho feliz, template | pedido válido; OpenAI devolve o JSON; DALL-E devolve uma URL | resposta completa (campos, `modo: 'template'`, prompts, `postJson`) e o system prompt enviado, em snapshot | n/a |
| G-02 | Pedido completo | `objetivo`, `detalhes`, `dataPost`, `brand` com logo e layouts de story | a mensagem do usuário traz data por extenso, DIRECIONAMENTO e DETALHES; `brand` volta sem logo | n/a |
| G-03 | Fallback de texto | OpenAI falha; Claude responde | `usedProvider` do Claude; ordem openai, gemini, claude respeitada | todas falham: 502 "Os modelos de IA não conseguiram gerar o texto..." |
| G-04 | Validação do JSON da IA | layout fora da marca; itens acima de 5 ou de 60 caracteres; `image_spec` parcial; legenda acima do limite; story com hashtags | layout cai no primeiro permitido; itens cortados; hashtags removidas do story; legenda longa derruba o provedor | cai para o próximo provedor |
| G-05 | Imagem | DALL-E falha; Gemini devolve imagem; ou ambos falham com 402 ou 429 | provedor "Gemini (imagem)"; com falha, URL do Unsplash e aviso de créditos ou cota | sem exceção |
| G-06 | Arte com referências | `modoArte: 'referencias'`: sem posts de exemplo; com posts e texto conferido; texto da arte errado | sem exemplos: `modoAviso` explica e `modo: 'template'`; com sucesso: `modo: 'referencias'`, `artImageUrl`, o prompt enviado ao Gemini em snapshot; texto errado: volta ao template | n/a |
| G-07 | Posts recentes | banco devolve 2 posts; banco falha | prompt cita os recentes; com banco fora, sai igual sem eles | sem exceção |
| G-08 | Validação do pedido | sem tema; tema com mais de 500 caracteres; formato ou modelo inválidos; corpo que não é JSON | 400 com a mensagem de hoje (dentro do corpo, por causa do keep-alive) | n/a |
| G-09 | Mesma saída depois | `npm test` após a divisão | os snapshots de G-01..G-08 não mudam (`git diff --exit-code` nos `.snap`) | divergência: parar |
| G-10 | Tamanho | `wc -l` | `route.ts` até 150 linhas; nenhum arquivo novo de código acima de 220 | n/a |
| G-11 | Checagens | `npm test`, `typecheck`, `lint`, `build` | os quatro com código 0 | n/a |
| G-12 | IA e banco de verdade | uma geração real | iguais a antes | **não verificável por mim** (gasta crédito de IA e exige banco): pedir ao dono uma geração |

</frozen-after-approval>

## Code Map

- `app/api/generate/route.ts` (787 linhas): config e limites 46-59; tipos 61-76; `LAYOUT_IMAGE_HINT` 79; `FRAMINGS` 88; `loadRecentPosts` 108 (usa `currentWorkspaceId` e `getPrisma`); `buildSystemPrompt` 131 e `userMessage` 212; `runOpenAI/Gemini/Claude` e `RUNNERS` 222-268; `parsePost` 271-327; helpers de texto 329-385 (`ORIENTATION_EN`, `LOGO_POSITION_TEXT`, `clip`, `gcd`, `splitTitle`, `artTextLines`, `motifText`); `buildPostPrompt` 386-475; `NEGATIVE_PROMPT` e `buildImagePrompt` 476-528; `buildReferencePrompt` 534; `generateFullArt` 598; `generateImage` 635; `generatePost` 685-782; `POST` 785.
- Destino em `lib/generate/`: `types.ts` (PostRequest, PostContent, ImageSpecKey, RecentPost, Variety, ImageResult, FullArt); `variety.ts` (FRAMINGS, `loadRecentPosts`, `pickVariety` com o `Math.random`); `system-prompt.ts` (`buildSystemPrompt`, `userMessage`); `providers.ts` (runners e `RUNNERS`); `parse-post.ts` (`IMAGE_SPEC_KEYS`, `parsePost`); `post-prompt.ts` (helpers de texto e `buildPostPrompt`); `image.ts` (`LAYOUT_IMAGE_HINT`, `NEGATIVE_PROMPT`, `describeImageFailure`, `buildImagePrompt`, `generateImage`); `full-art.ts` (`buildReferencePrompt`, `generateFullArt`). Dependências só para um lado: `full-art` usa `post-prompt` e `image`; a rota usa todos; sem ciclos.
- Os testes simulam: `openai`, `@anthropic-ai/sdk` e `@google/genai` (classes de mentira criadas com `vi.hoisted`), `@/lib/prisma`, `@/lib/db` e, para o G-06, `pickReferences`, `generateArtWithReferences` e `readArtText` de `@/lib/ref-art` (o resto, como `RefArtError` e `compareArtText`, é o real). As chaves de API de mentira entram por `vi.hoisted` antes dos imports, porque `lib/ai-clients.ts` lê o ambiente ao carregar. `Math.random` fixo para o enquadramento. Erros de teste usam status que não são temporários (não 429, 5xx), para o `withRetry` não esperar. O caso 429 de imagem vem do DALL-E (chamada sem retry) com o Gemini devolvendo imagem vazia.
- Teste em `app/api/generate/route.test.ts`; `vitest.config.mts` ganha `app/api/**/*.test.ts` no `include`. Os arquivos `.snap` ficam versionados.
- Não mexer em: `app/api/analyze`, `app/api/og`, `lib/ai-clients.ts`, `lib/ref-art.ts`, `lib/api-error.ts`, `lib/keepalive.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `route.test.ts` com G-01 a G-08, rodando sobre o código atual; escrever os snapshots uma vez
- [x] Prova de sensibilidade: mudar um caractere num prompt de `route.ts`, ver o teste falhar, desfazer
- [x] Commit só dos testes (passam no código antigo)
- [x] Criar `lib/generate/*` movendo o código por faixa de linhas; `route.ts` fica com validação e orquestração
- [x] Rodar G-09..G-11; `git diff --exit-code` nos snapshots
- [x] `AGENTS.md`: apontar `lib/generate/` em "Where things are"; commit da divisão

**Acceptance Criteria:**
- G-01..G-11: WHEN the checks run, they shall pass as described; any row that cannot run shall be reported as not verified, never as passed.
- WHEN the snapshot files are compared with the first commit, they shall be identical.
- G-12 shall be reported as pending the owner's manual check.

## Implementation Notes

- Dois commits: `1688880` (33 testes de caracterização sobre o código antigo, 18 snapshots) e o da divisão. Na prova de sensibilidade, trocar uma frase do prompt em `route.ts` derrubou 3 testes; arquivo restaurado.
- `route.ts` foi de 787 para **127 linhas**. Em `lib/generate/`: `types` (62), `variety` (34), `system-prompt` (95), `providers` (56), `parse-post` (64), `post-prompt` (152), `image` (111) e `full-art` (99). Nenhum acima de 220.
- O código foi movido por faixa de linhas por script, só com `export` e imports. Conferência: comparando as linhas de código (sem imports e sem `export`) do `route.ts` original com a soma dos arquivos novos, **0 linhas só no original** e 8 só no novo, que são os comentários de cabeçalho dos arquivos. Os `console.log`/`console.warn` e o fallback do Unsplash seguem como estavam.
- Resultado dos portões: `npm test` 118 testes em 9 arquivos; **snapshots sem alteração** (`git diff --exit-code -- '*.snap'`); `typecheck` 0; `lint` só o aviso antigo do `Sidebar.tsx`; `build` 0, sem aviso.
- `AGENTS.md`: apontados `lib/generate/` e os dois novos conjuntos de teste.
- **G-12 continua com o dono:** uma geração real, com banco e IA de verdade (gasta crédito de IA). Os testes simulam OpenAI, Gemini, Claude e o banco; o que não passou por nenhum teste é a chamada de verdade aos SDKs (parâmetros e formato das respostas reais) e o caminho de leitura do texto da arte (`readArtText`), simulado.


## Plan Change Log

## Review Triage Log

Revisão rápida em linha (sem subagente). A prova principal é a comparação de linhas e os 33 testes com snapshots intactos.

- Limites do plano: `analyze`, `og`, `lib/ai-clients.ts`, `lib/ref-art.ts` e as telas sem alteração; prompts, mensagens de erro, modelos, ordem dos provedores e o fallback do Unsplash intactos; nenhum ciclo entre os módulos (`full-art` usa `post-prompt` e `image`; os demais só usam `types`).
- Matriz G-01..G-11 executada; G-12 pendente, com o dono.
- Nada a corrigir.

## Design Notes

Dois commits de propósito: o primeiro mostra que a rede de segurança passa no código que existia, o segundo mostra que a divisão não a abalou. Os testes passam pelo `POST` da rota, não pelas funções internas, para não depender de onde cada função mora: é isso que permite que o mesmo arquivo valide antes e depois. Os snapshots guardam texto de prompt inteiro; qualquer mudança futura de prompt vai exigir atualizar o snapshot, e isso é desejável (o diff mostra a mudança). A rota `analyze` (326 linhas) tem o mesmo desenho e fica para depois, se valer a pena. O fallback do Unsplash fica como está e agora tem teste que o descreve.

## Verification

**Commands:**
- `npm test` -- todas as suítes passam, nenhuma pulada; depois da divisão, sem snapshot novo nem alterado
- `npm run typecheck`, `npm run lint`, `npm run build` -- código 0
- `wc -l app/api/generate/route.ts lib/generate/*` e `git diff --exit-code -- '*.snap'`
- `git diff --stat main..` não é usado; o escopo é conferido por `git diff --stat` contra o commit dos testes
