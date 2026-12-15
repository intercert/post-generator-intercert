---
title: 'O dono agenda um post e o painel o publica na hora marcada'
type: feature
ticket: '2.2'
created: '2026-12-15'
status: built
baseline_revision: '2581144c186c9534775a34b85ebf40600e1fa8e4'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: []
review_loop_iteration: 0
context: ['_bmad-output/arch-painel-marketing/arch-painel-marketing.md', 'prisma/schema.prisma', 'proxy.ts', 'lib/publishing/publish.ts', 'lib/publishing/publication-repo.ts', 'app/_home/PublishBlock.tsx']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E02-REQ-12, E02-REQ-13, E02-REQ-14, E02-REQ-15, E02-REQ-16, E02-REQ-17, OKR-1, INV-1, INV-2, INV-3, INV-4

**Problem:** A Meta recusa agendar por API para este app, então o painel só publica na hora do clique. O dono quer escolher a data e a hora e deixar o painel publicar sozinho.

**Approach:** Publicação `agendada` com `agendadaPara`; um job `POST /api/jobs/publicar-agendadas`, protegido por `JOBS_SECRET` e chamado por `cron`, publica o que venceu pelo mesmo caminho da 2.1 e fecha as presas em `publicando`; cancelar devolve a `aprovada`; a tela ganha a escolha de data e hora.

## Boundaries & Constraints

**Always:** INV-1: o job só publica o que está `agendada`; nunca aprova nem cria publicação. INV-2: nem o `JOBS_SECRET`, nem o token, nem a URL assinada em log ou resposta. INV-3: o job usa o `workspaceId` de cada linha e não chama `currentWorkspaceId()`. INV-4: falha deixa `falhou` com o motivo. Uma falha no agendado não é tentada de novo sozinha. A comparação do segredo é em tempo constante. Testes sem banco, rede nem chave de API.

**Never:** Não conectar ao banco do dono; nenhuma migração nova nesta história. Não mudar o que a 2.1 entrega (publicar agora). Não mudar o status `agendado` do calendário. Não criar fila, nova tentativa automática nem job de renovar token ou de insights. Não instalar pacote. Não fazer push.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E02-REQ-12 | Agendar | Post salvo, horário daqui a 1 hora | `agendada` com `agendadaPara`; Meta não é chamada | Sem erro |
| E02-REQ-12 | Horário ruim | No passado ou a menos de 5 minutos | Recusado, nada gravado | 400 com explicação |
| E02-REQ-12 | Já agendado | Post com publicação `agendada` | Recusado | 409: cancele antes |
| E02-REQ-13 | Hora chegou | Uma `agendada` vencida | Publicada como na 2.1: `publicada`, `postado`, `publishedAt` | Sem erro |
| E02-REQ-13 | Ainda cedo | `agendada` no futuro | Nada acontece | Sem erro |
| E02-REQ-13 | Duas empresas | Duas empresas com vencidas | Cada uma com a própria conta; uma falha não impede a outra | Sem erro |
| E02-REQ-14 | Segredo | Sem cabeçalho, errado, ou `JOBS_SECRET` ausente | Nada publicado | 401; 503 se não configurado |
| E02-REQ-15 | Meta recusa | Recusa na publicação agendada | `falhou` com motivo; item `gerado`; sem nova tentativa | Motivo no corpo |
| E02-REQ-15 | Passou da hora | Vencida há mais de 6 horas | `falhou` ("passou da hora"); nada publicado | Motivo gravado |
| E02-REQ-16 | Cancelar | `agendada` | `aprovada`; o job não a publica | Sem erro |
| E02-REQ-16 | Tarde demais | `publicando` ou `publicada` | Nada muda | 409 |
| E02-REQ-17 | Presa | `publicando` há mais de 10 minutos | `FINISHED`: publica o contêiner e fecha `publicada`; `PUBLISHED`: fecha `publicada`; `ERROR`/`EXPIRED`/sem contêiner: `falhou`; `IN_PROGRESS`: espera, e `falhou` após 1 hora | Motivo gravado |
| INV-1 | Job com segredo certo | Qualquer estado | Só `agendada` é publicada; nada é aprovado | Sem erro |
| INV-5 | Login | Pedido sem login ou segredo fora das exceções | 401 ou redirecionamento | Sem erro |
| Guarda | Conta mudou ou venceu depois de agendar | Conta ausente, vencida ou com outro ID | `falhou` com explicação | Motivo gravado |
| Limite | Cota da Meta esgotada na hora de publicar | `agendada` vencida | Fica `agendada` e tenta na rodada seguinte, até passar da hora | Sem erro |

</frozen-after-approval>

## Code Map

- `lib/publishing/publish.ts` -- `approveAndPublish` (2.1); o trecho "reservar e publicar" vira `runClaimed`, reutilizado pelo job; interface `PublicationRepo` cresce.
- `lib/publishing/publication-repo.ts` -- repositório Prisma; ganha `due`, `stuck`, `cancelScheduled`, `claim` com origem, `blocking` que diz o estado.
- `lib/publishing/types.ts` -- `PublicationView` ganha `agendadaPara`.
- `app/api/publications/route.ts` -- `POST` passa a aceitar `agendarPara`; `app/api/publications/[id]/route.ts` (novo) -- `DELETE` cancela.
- `app/api/jobs/publicar-agendadas/route.ts` (novo) e `lib/jobs-auth.ts` (novo) -- job e conferência do segredo.
- `proxy.ts` -- exceção de `/api/jobs/`. `app/_home/PublishBlock.tsx` -- escolha de data e hora, cancelar.
- `.env.example`, `AGENTS.md`, `docs/agendador-instagram.md` (novo) -- `JOBS_SECRET` e a linha do `cron`.

## Tasks & Acceptance

**Execution:**
- [ ] `lib/publishing/types.ts`, `publication-repo.ts`, `publish.ts` -- repositório e `runClaimed` -- E02-REQ-13, 15
- [ ] `lib/publishing/schedule.ts` -- `schedulePost`, `cancelSchedule`, `runScheduledJob` com a limpeza das presas -- E02-REQ-12 a 17
- [ ] `lib/jobs-auth.ts`, `app/api/jobs/publicar-agendadas/route.ts`, `proxy.ts` -- segredo em tempo constante e exceção única -- E02-REQ-14
- [ ] `app/api/publications/route.ts` e `[id]/route.ts` -- agendar e cancelar -- E02-REQ-12, 16
- [ ] `app/_home/PublishBlock.tsx` -- data e hora, estado agendado, cancelar -- E02-REQ-12, 16
- [ ] testes de cada módulo, das rotas e do `proxy.ts`; ajustar os da 2.1 ao repositório novo
- [ ] `.env.example`, `AGENTS.md`, `docs/agendador-instagram.md`, diário, funcionalidades

**Acceptance Criteria:**
- E02-REQ-14: IF o pedido ao job não traz o segredo correto, THEN o painel shall recusar sem publicar nem consultar o banco de publicações, provado por teste.
- INV-5: a lista de rotas públicas é `/login`, `/api/login`, `/api/public/media/` e `/api/jobs/`, provada por teste do `proxy.ts`.
- Os 201 testes que já existem continuam verdes (os da 2.1 ajustados só ao repositório); `npm run typecheck` e `npm run lint` com código 0 (só o aviso antigo); `next build` compila.

## Implementation Notes

- Feito na ordem do plano, sem subagentes. `publish.ts` foi refatorado sem mudar o comportamento da 2.1: o trecho "contêiner, espera, publicar" virou `runClaimed`, e `prepare` agrupa as guardas. O job e "publicar agora" usam o mesmo código. `blocking` passou a devolver o estado que bloqueia (agora inclui `agendada`), para a mensagem dizer "já está agendado" ou "já foi publicado".
- Arquivos novos: `lib/publishing/schedule.ts`, `lib/jobs-auth.ts`, `app/api/jobs/publicar-agendadas/route.ts`, `app/api/publications/[id]/route.ts`, `docs/agendador-instagram.md` e os testes. Mudaram: `publish.ts`, `publication-repo.ts`, `types.ts`, `app/api/publications/route.ts`, `proxy.ts`, `app/_home/PublishBlock.tsx`, `.env.example`, `AGENTS.md`.
- Limite diário na hora do job: se esgotou ou a Meta está fora do ar, a publicação fica `agendada` e tenta na rodada seguinte (até passar de 6 horas); se a Meta recusa o token, falha de vez. Isso detalha o plano, que só dizia "fica agendada".
- A conta conectada pode mudar depois de agendar: o job exige o mesmo ID do Instagram da aprovação, senão falha.
- Presa com contêiner `FINISHED` é publicada pelo job: a Meta só deixa publicar um contêiner uma vez, então não duplica. Presa com `PUBLISHED` fecha como `publicada` com `mediaId` vazio.
- O campo de data da tela não tem `min` (Date.now no render é recusado pelo lint); a conferência dos 5 minutos é no clique e no servidor.
- Não testado com a Meta de verdade nem com o `cron` real; `next build` compila.

## Plan Change Log

## Review Triage Log

Revisão feita pelo próprio construtor, sobre o diff inteiro (sem revisores independentes). Contagem: 0 alta, 1 média, 1 baixa.

| Veredito | Rota | Evidência e ação |
|---|---|---|
| média, confirmada | patch (já no código) | Dois agendamentos quase juntos do mesmo post: depois de gravar, `schedulePost` confere de novo e o segundo desiste; teste. Corrida entre cancelar e o job: as duas operações são atualizações condicionais pelo estado `agendada`, só uma vence; teste do job depois de cancelar. |
| baixa, aceita | sem ação | Um job que demore mais que o intervalo do `cron` pode sobrepor outra rodada; a reserva atômica (`agendada` para `publicando`) impede publicar duas vezes, e a rodada nova pega só o que sobrou. |
| ok | sem ação | Matriz do plano: todas as linhas têm teste que rodou (`schedule`, `jobs-auth`, rotas do job, de publicações e do `proxy`). INV-2: testes varrem respostas e logs atrás de token e segredo. |

## Design Notes

- Prazos (constantes em `schedule.ts`): mínimo de 5 minutos à frente ao agendar; "passou da hora" após 6 horas; "presa" após 10 minutos em `publicando`; desistir de `IN_PROGRESS` após 1 hora; até 5 publicações e 10 fechamentos por rodada.
- `runClaimed` recebe a publicação já reservada (`publicando`), o token e a conta, e faz contêiner, espera, publicar e `markPublished`; qualquer erro vira `falhou`. A 2.1 e o job usam o mesmo código.
- Presa: com contêiner `FINISHED` publicar é seguro, porque a Meta só deixa publicar um contêiner uma vez.

## Verification

**Commands:**
- `npm test` -- expected: todos passam, os 201 atuais mais os novos
- `npm run typecheck` -- expected: código 0
- `npm run lint` -- expected: código 0, só o aviso antigo
- `npx next build` -- expected: compila, com `/api/jobs/publicar-agendadas` e `/api/publications/[id]` na lista

**Manual checks (if no CLI):**
- A cargo do dono, no servidor: definir `JOBS_SECRET`, ligar o `cron` (receita em `docs/agendador-instagram.md`), agendar um post para daqui a poucos minutos e ver publicar sozinho; cancelar outro e ver que não publica; chamar o job sem o segredo e ver a recusa. Apagar o post de teste no Instagram.
