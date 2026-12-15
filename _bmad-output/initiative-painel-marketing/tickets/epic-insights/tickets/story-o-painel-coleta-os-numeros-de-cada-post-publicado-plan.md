---
title: 'O painel coleta os números de cada post publicado'
type: feature
ticket: '3.1'
created: '2026-12-15'
status: built
baseline_revision: '2aabbbbbcb509a52d33a7fc6835820c6c3f9e238'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: []
review_loop_iteration: 0
context: ['_bmad-output/arch-painel-marketing/arch-painel-marketing.md', 'prisma/schema.prisma', 'lib/publishing/types.ts', 'lib/publishing/instagram-meta.ts', 'lib/publishing/schedule.ts', 'lib/publishing/publication-repo.ts', 'lib/jobs-auth.ts', 'app/api/jobs/publicar-agendadas/route.ts', 'proxy.ts']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E03-REQ-01, E03-REQ-02, E03-REQ-03, E03-REQ-04, E03-REQ-05, E03-REQ-06, E03-REQ-07, E03-REQ-08, OKR-2, INV-2, INV-3, INV-4

**Problem:** O painel publica posts mas não sabe como foram. O dono precisa dos números de cada post, coletados sem ele abrir o painel, e precisa saber quando a coleta falha.

**Approach:** Tabela nova `PostInsight` (uma linha por coleta, com sucesso ou falha) e um job `POST /api/jobs/coletar-insights`, protegido por `JOBS_SECRET`, que lê na Meta as seis métricas de cada post publicado dentro da janela de 30 dias, respeitando a cadência. O pedido é em lote e, se a Meta o recusar, métrica por métrica. A tela fica para a 3.2.

## Boundaries & Constraints

**Always:** INV-2: nem token nem `JOBS_SECRET` em log, resposta ou linha de insight. INV-3: cada coleta usa o `workspaceId` e a conta da própria publicação; o job não chama `currentWorkspaceId()`. INV-4: a falha fica gravada com o motivo. Número ausente é nulo, nunca zero. Cada coleta é uma linha nova; nada é sobrescrito. A migração é gerada sem banco e o dono a aplica.

**Never:** Não conectar ao banco do dono nem ler o `.env` dele. Não mudar publicar, agendar nem o job `publicar-agendadas`; nenhuma tabela existente muda (só se cria `PostInsight`). Não criar tela, botão de atualizar nem ordenação (3.2). Não coletar `views`, stories, carrossel, reels nem insights da conta. Não instalar pacote. Não fazer push.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E03-REQ-01 | Coletar | `publicada` com `mediaId`, Meta devolve os seis números | Linha `PostInsight` `ok` com números, `collectedAt`, `workspaceId` | Sem erro |
| E03-REQ-01 | Pedido | Provedor | `GET /{mediaId}/insights?metric=reach,saved,shares,likes,comments,total_interactions`, sem `period`, token em `access_token` | Sem erro |
| E03-REQ-02 | Histórico | Duas rodadas devidas | Duas linhas; a primeira não muda | Sem erro |
| E03-REQ-03 | Cadência | Menos de 7 dias; última tentativa há 6 h ou mais | Coleta | Sem erro |
| E03-REQ-03 | Cadência | Menos de 7 dias; última tentativa há 2 h | Pula | Sem erro |
| E03-REQ-03 | Cadência | De 7 a 30 dias; última tentativa há 20 h / há 24 h | Pula / coleta | Sem erro |
| E03-REQ-03 | Janela | 31 dias de publicado | Nunca coleta | Sem erro |
| E03-REQ-03 | Primeira vez | Publicada, nenhuma tentativa | Coleta na primeira rodada | Sem erro |
| E03-REQ-04 | Ausente | Meta devolve lista vazia ou sem uma métrica | Número nulo; zero verdadeiro continua zero | Sem erro |
| E03-REQ-04 | Tudo ausente | Nenhuma das seis métricas | Linha `ok=false` com "a Meta ainda não devolveu números (até 48 h)" | Motivo gravado |
| E03-REQ-05 | Segredo | Sem cabeçalho, errado, ou `JOBS_SECRET` ausente | Nada lido nem gravado | 401; 503 se não configurado |
| E03-REQ-06 | Empresas | Duas empresas, uma conta cada | Cada post lido com o token da própria empresa; a falha de uma não impede a outra | Sem erro |
| E03-REQ-07 | Recusa | Meta recusa (token sem permissão, vencido) | Linha `ok=false` com o motivo em português, sem o token; o job segue | Motivo gravado |
| E03-REQ-07 | Lote recusado | Lote dá 400, métricas uma a uma funcionam | Linha `ok` com as que vieram; as demais nulas; aviso em `motivo` | Sem erro |
| E03-REQ-07 | Conta | Ausente, vencida, revogada ou com outro ID | Linha `ok=false`; a Meta não é chamada | Motivo gravado |
| E03-REQ-08 | Sem ID | `publicada` com `mediaId` nulo | Uma linha `ok=false` "sem ID do post"; a Meta não é chamada; nas rodadas seguintes não repete | Motivo gravado |
| INV-2 | Vazamento | Respostas, linhas e logs de uma rodada com falha | Sem token nem segredo | Sem erro |
| INV-5 | Login | Rota nova sem login e sem segredo | 401; `proxy.ts` abre só `/api/public/media/` e `/api/jobs/` | Sem erro |

</frozen-after-approval>

## Code Map

- `prisma/schema.prisma` -- novo modelo `PostInsight`, relações em `Workspace` e `Publication`; migração `insights`.
- `lib/publishing/types.ts` -- `InsightMetric`, `InsightValues`, `lerInsights` no `PublishingProvider`.
- `lib/publishing/instagram-meta.ts` -- implementa `lerInsights` (lote, depois métrica por métrica).
- `lib/publishing/insights.ts` (novo) -- núcleo: cadência, regras e `runInsightsJob`; interface `InsightRepo`.
- `lib/publishing/insight-repo.ts` (novo) -- repositório Prisma.
- `app/api/jobs/coletar-insights/route.ts` (novo) -- job com segredo, `withKeepAlive`.
- `proxy.test.ts`, `.env.example` (sem variável nova), `AGENTS.md`, `docs/agendador-instagram.md`, diário, funcionalidades.

## Tasks & Acceptance

**Execution:**
- [ ] `prisma/schema.prisma` + migração `insights` gerada sem banco -- E03-REQ-02
- [ ] `types.ts` e `instagram-meta.ts` -- `lerInsights`, com lote e fallback -- E03-REQ-01, 04, 07
- [ ] `lib/publishing/insights.ts` e `insight-repo.ts` -- cadência, coleta, falhas -- E03-REQ-01 a 04, 06 a 08
- [ ] `app/api/jobs/coletar-insights/route.ts` -- segredo e resposta só com contagens -- E03-REQ-05
- [ ] testes do provedor, do núcleo, da rota e do `proxy.ts`
- [ ] `AGENTS.md`, `docs/agendador-instagram.md`, diário, funcionalidades

**Acceptance Criteria:**
- E03-REQ-05: IF o pedido ao job não traz o segredo correto, THEN o painel shall recusar sem consultar a Meta nem o banco de insights, provado por teste.
- E03-REQ-04: um zero devolvido pela Meta é gravado como 0; a ausência é gravada como nulo, provado por teste.
- Os 244 testes existentes continuam verdes; `npm run typecheck` e `npm run lint` com código 0 (só o aviso antigo); `next build` compila e lista `/api/jobs/coletar-insights`.

## Implementation Notes

- Feito na ordem do plano, sem subagentes. Arquivos novos: `lib/publishing/insights.ts`, `insight-repo.ts`, `app/api/jobs/coletar-insights/route.ts`, a migração `20261215120000_insights` e os testes. Mudaram: `schema.prisma`, `constants.ts` (métricas e rótulos, seguros para o navegador), `types.ts`, `instagram-meta.ts`, `AGENTS.md`, `docs/agendador-instagram.md`, `proxy.test.ts` e os dois provedores simulados dos testes da 2.1 e 2.2 (ganharam `lerInsights`).
- `MetaRefusal` (subclasse de `ApiError`, status 400, com o código da Meta) passou a ser lançada por `call`; as mensagens e os status que as histórias anteriores veem não mudam.
- Resultado "nenhuma métrica veio" vira falha com explicação do atraso de 48 horas, em vez de uma linha de nulos: o dono vê o porquê, e a cadência não conta como número coletado.
- A resposta do job ganhou `adiadas` (na hora de coletar mas além das 40 por rodada), além das três contagens que a história citava.
- A rodada não chama `publicBaseUrl`: insights não precisam do endereço público, só da chave de cifra.
- Não testado com a Meta de verdade; `next build` compila.

## Plan Change Log

## Review Triage Log

Revisão feita pelo próprio construtor, sobre o diff inteiro (sem revisores independentes). Contagem: 0 alta, 1 média, 2 baixas.

| Veredito | Rota | Evidência e ação |
|---|---|---|
| média, confirmada | patch (já no código) | O comparador de ordem subtraía dois `-Infinity` quando duas publicações não tinham tentativa (`NaN`, que o V8 trata como empate por acaso). Trocado por uma chave numérica explícita; o teste de limite da rodada cobre a ordem. |
| baixa, aceita | sem ação | Duas rodadas sobrepostas podem gravar duas linhas do mesmo post. Não há dano: cada coleta é uma linha de histórico, e a cadência de 6 horas limita a repetição. |
| baixa, aceita | sem ação | Um token sem permissão grava uma linha de falha por post a cada 6 horas (até 40 por rodada). É intencional: o motivo fica visível na tela da 3.2, e a Meta só recebe uma chamada por post. |
| ok | sem ação | Matriz do plano: todas as linhas têm teste que rodou. INV-2: testes varrem linhas, respostas e logs atrás de token e segredo. |

## Design Notes

- Métricas: `reach`, `saved`, `shares`, `likes`, `comments`, `total_interactions`. `views` fica de fora (em desenvolvimento na Meta).
- Cadência: menos de 7 dias, intervalo de 6 h; de 7 a 30 dias, 24 h; mais de 30 dias, nunca. O intervalo vale a partir da última tentativa (com sucesso ou não) e tem tolerância de 15 minutos, para o `cron` de 6 em 6 horas não perder uma rodada por segundos de atraso.
- Rodada: no máximo 40 posts, os sem tentativa primeiro, depois os de tentativa mais antiga.
- Fallback do provedor: só quando o lote dá recusa 400 que não seja de token ou permissão (códigos 190, 10, 200, 102). Falha de rede (502) sobe direto. Se nenhuma métrica funciona sozinha, falha com o motivo do lote.

## Verification

**Commands:**
- `npm test` -- expected: todos passam, os 244 atuais mais os novos
- `npm run typecheck` -- expected: código 0
- `npm run lint` -- expected: código 0, só o aviso antigo
- `npx next build` -- expected: compila, com `/api/jobs/coletar-insights` na lista
- `npx prisma validate` -- expected: schema válido

**Manual checks (if no CLI):**
- A cargo do dono, no servidor: aplicar a migração `insights` (`npm run db:migrate`), chamar `curl -X POST -H "Authorization: Bearer $JOBS_SECRET" https://<endereço>/api/jobs/coletar-insights` e conferir uma linha em `PostInsight` para o post que o painel publicou, comparando os números com o aplicativo do Instagram.
