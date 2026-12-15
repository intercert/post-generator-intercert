---
title: 'O painel mostra o erro em vez da foto padrão quando a IA de imagem falha'
type: feature
ticket: 'backlog/1'
created: '2026-12-15'
status: built
baseline_revision: '152874c99c17023e2f0707225474680af27666b8'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [self-review]
review_loop_iteration: 0
context: ['lib/generate/image.ts', 'app/api/generate/route.ts', 'app/api/generate/route.test.ts', 'app/_home/generate-request.ts', 'app/_home/generate-request.test.ts', 'app/page.tsx', 'lib/api-client.ts', 'lib/publishing/publish.ts', 'lib/publishing/publication-repo.ts']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, INV-4

**Problem:** Quando as IAs de imagem falham, `generateImage` devolve uma foto fixa do Unsplash. A arte é montada em cima dela e o dono pode salvar e publicar no Instagram uma imagem sem relação com o post.

**Approach:** `generateImage` falha com `ImageFailure` em vez de devolver a foto padrão. A rota responde `{ error, imageError: true, texto }` com o texto já gerado; a tela mostra o motivo, o texto e "Tentar de novo", e não salva nada. A publicação recusa posts já salvos com a foto padrão.

## Boundaries & Constraints

**Always:** INV-4: o motivo aparece na tela. O JSON de sucesso de `/api/generate` não muda (campos e tipos; `imageWarning` continua presente, sempre vazio). A ordem de tentativa das IAs de imagem (DALL-E 3, depois Gemini) não muda. O erro continua trazendo `error`, para leitores antigos. A resposta de erro não leva chave de API nem logo.

**Never:** Não manter nenhuma URL do Unsplash no código do app. Não salvar post nem mudar status do calendário quando a imagem falha. Não mudar `/api/og` nem as colunas `imageProvider` e `imageWarning`. Não criar rota só de imagem. Não instalar pacote. Não fazer push.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | IAs falham | DALL-E e Gemini simulados falham | `error` em português, `imageError: true`, sem `unsplash` em nenhum campo | 502 no status; o corpo vale (keep-alive) |
| REQ-01 | Nenhuma configurada | Nenhuma IA de imagem | `error` "Nenhuma IA de imagem está configurada" | 503 |
| REQ-01 | Créditos e cota | Gemini 402 / 429 | `error` com a mensagem de créditos / de cota | 502 |
| REQ-02 | Texto junto | Imagem falha, texto ok | `texto` com layout, eyebrow, título, subtítulo, itens, CTA, legenda, formato, provedor, avisos, prompts e JSON | Sem erro |
| REQ-01 | Sucesso | Imagem ok | JSON igual ao de antes | Sem erro |
| REQ-01 | Arte com referências ok | Modo `referencias` dá certo | Não chama `generateImage` | Sem erro |
| REQ-01 | Referências e fundo falham | Os dois falham | Erro de imagem com o texto | 502 |
| REQ-03 | Tela | Resposta com `imageError` | Pedido lança erro com a mensagem e o texto | Mensagem e botão |
| REQ-03 | Erro comum | Resposta sem `imageError` | Comportamento de hoje | Só a mensagem |
| REQ-05 | Nada salvo | Imagem falha | Nenhum pedido a `/api/og` nem a `/api/posts` | Dia continua como estava |
| REQ-06 | Foto padrão antiga | Post salvo com `imageProvider` "Imagem padrão (as IAs de imagem falharam)" | Aprovar, publicar e agendar recusados (400); nada gravado nem chamado na Meta | Mensagem pede gerar de novo |
| REQ-06 | Imagem de IA | Post salvo com imagem de IA | Publica como antes | Sem erro |

</frozen-after-approval>

## Code Map

- `lib/generate/image.ts` -- `ImageFailure` (subclasse de `ApiError`); `generateImage` lança em vez de devolver a foto padrão.
- `lib/generate/types.ts` -- `ImageResult` perde `warning`.
- `app/api/generate/route.ts` -- captura `ImageFailure` e responde com o texto.
- `lib/api-client.ts` -- `readKeepAliveJson` lança `KeepAliveError`, que carrega o corpo.
- `app/_home/generate-request.ts` e `types.ts` -- `ImageFailedError` e o tipo do texto.
- `app/_home/ImageFailureBlock.tsx` (novo) e `app/page.tsx` -- bloco com o texto e "Tentar de novo".
- `lib/publishing/constants.ts`, `publish.ts`, `publication-repo.ts` -- REQ-06.
- Testes: `route.test.ts` (e seus snapshots), `generate-request.test.ts`, `publish.test.ts`, `schedule.test.ts`, teste da rota de publicações.
- `AGENTS.md`, diário, funcionalidades.

## Tasks & Acceptance

**Execution:**
- [x] `image.ts`, `types.ts`, `route.ts` -- erro com texto -- REQ-01, REQ-02
- [x] `api-client.ts`, `generate-request.ts`, `types.ts` -- erro que leva o texto -- REQ-03, REQ-05
- [x] `ImageFailureBlock.tsx` e `page.tsx` -- motivo, texto e "Tentar de novo" -- REQ-03, REQ-04
- [x] `constants.ts`, `publish.ts`, `publication-repo.ts` -- recusar foto padrão antiga -- REQ-06
- [x] testes novos e snapshots que mudam de propósito
- [x] `AGENTS.md`, diário, funcionalidades

**Acceptance Criteria:**
- Nenhuma URL do Unsplash fica em `lib/` nem em `app/`, provado por busca.
- O JSON de sucesso da rota é o mesmo de antes (testes existentes de sucesso passam sem mudança).
- Os 314 testes continuam verdes, exceto os de imagem falha, que mudam de propósito; `npm run typecheck` e `npm run lint` com código 0 (só o aviso antigo); `next build` compila.

## Implementation Notes

- `generateImage` lança `ImageFailure` (subclasse de `ApiError`): 503 sem nenhuma IA configurada, 502 nos demais casos. A rota captura só `ImageFailure`; qualquer outro erro segue para `errorResponse`.
- O corpo de erro leva `texto` sem a marca (que carrega os logos) e sem `bgImageUrl`. O status HTTP é 502/503, mas a rota usa keep-alive, então o que vale é o corpo.
- `readKeepAliveJson` agora lança `KeepAliveError`, que guarda o corpo; é subclasse de `Error`, então quem só lê `message` não muda. `requestPost` transforma o corpo com `imageError` em `ImageFailedError` antes de pedir `/api/og` ou gravar, o que garante REQ-05 sem tocar na gravação.
- `ImageFailureBlock` aparece quando há `failedText` e não está carregando; o `error` da página continua mostrando o motivo no formulário.
- REQ-06: `DayPost` ganhou `imageProvider`; `checkPost` recusa o nome exato da foto padrão. Como `prepare` é o único caminho (aprovar, publicar, agendar e o job das agendadas), um post já agendado com foto padrão também é recusado na hora da publicação.
- `imageWarning` continua na resposta de sucesso, sempre vazio, para não mudar o formato.

## Plan Change Log

## Review Triage Log

- Autorrevisão: a mensagem "Nenhuma IA de imagem está configurada" também saía quando as IAs estavam configuradas mas respondiam sem imagem e sem erro (defeito herdado do aviso antigo). Corrigido: só vale sem nenhuma IA; senão é "A IA de imagem não respondeu." Teste novo em `lib/generate/image.test.ts` cobre o 503.
- Não feito, de propósito: gerar só a imagem de novo; rota própria de imagem; apagar posts antigos com foto padrão; esconder o aviso de placeholder em posts antigos.

## Design Notes

- Corpo do erro de imagem: `{ error, imageError: true, texto: { layout, eyebrow, titulo, subtitulo, itens, cta, legenda, usedProvider, modoAviso, formato, imagePrompt, imageJson, postPrompt, postJson } }`. Sem `brand` (carrega logos).
- Mensagem: "A imagem do post não foi gerada. " + o motivo de `describeImageFailure`, ou "Nenhuma IA de imagem está configurada.".
- "Tentar de novo" refaz a geração inteira. O texto atual fica na tela até a nova resposta chegar.

## Verification

**Commands:**
- `npm test` -- expected: todos passam (snapshots de 402 e 429 atualizados de propósito)
- `npm run typecheck` -- expected: código 0
- `npm run lint` -- expected: código 0, só o aviso antigo
- `npx next build` -- expected: compila
- `grep -rni unsplash lib app --include=*.ts --include=*.tsx` -- expected: nada fora dos testes

**Manual checks (if no CLI):**
- A cargo do dono: com as chaves de imagem desligadas, gerar um post e ver o motivo, o texto e o botão; conferir que o dia do calendário continua como estava; tentar publicar um post antigo com foto padrão e ver a recusa.
