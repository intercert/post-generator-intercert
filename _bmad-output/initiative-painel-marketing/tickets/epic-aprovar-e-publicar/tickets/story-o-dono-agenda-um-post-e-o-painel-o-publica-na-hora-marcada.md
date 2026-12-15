---
id: 2
type: story
title: "O dono agenda um post e o painel o publica na hora marcada"
parent: epic-aprovar-e-publicar
covers: [E02-REQ-12, E02-REQ-13, E02-REQ-14, E02-REQ-15, E02-REQ-16, E02-REQ-17]
okrs: [OKR-1]
invariants: [INV-1, INV-2, INV-3, INV-4]
context: [_bmad-output/arch-painel-marketing/arch-painel-marketing.md, prisma/schema.prisma, proxy.ts, lib/publishing/publish.ts, lib/publishing/publication-repo.ts, app/_home/PublishBlock.tsx]
after: [1]
refined: false
hitl: true
risk: medium
---

# O dono agenda um post e o painel o publica na hora marcada

## Description

A Meta recusa agendar por API para este app (erro 3, teste real). Por isso o painel agenda sozinho: o dono escolhe data e hora ao aprovar, o painel guarda a publicação como `agendada` e um job no servidor publica quando a hora chega. O dono pode cancelar um agendamento antes da hora.

O job é uma rota protegida por segredo (`JOBS_SECRET`), chamada a cada 5 minutos por um agendador do servidor (`cron` do VPS). O horário real de publicação pode atrasar até esse intervalo. O job também fecha publicações que ficaram presas em `publicando` (por exemplo, se o app reiniciou no meio).

Esta história reaproveita tudo da 2.1 (JPEG, endereço assinado, provedor da Meta, falha visível). O que muda é quem dispara a publicação: o job, e nunca uma aprovação.

## Requirements

- **E02-REQ-12 — Agendar:** WHEN o dono aprova um post com data e hora futuras, o painel shall marcar a publicação como `agendada` com esse horário.
- **E02-REQ-13 — Publicar na hora:** WHEN chega a hora de uma publicação `agendada`, o painel shall publicá-la pelo job `publicar-agendadas`.
- **E02-REQ-14 — Job só com segredo:** IF o pedido ao job não traz o segredo correto, THEN o painel shall recusar o pedido sem publicar nada.
- **E02-REQ-15 — Falha do agendado:** IF uma publicação `agendada` falha, THEN o painel shall marcá-la `falhou`, mostrar o motivo e não tentar de novo sozinho.
- **E02-REQ-16 — Cancelar agendamento:** WHEN o dono cancela uma publicação `agendada`, o painel shall devolvê-la a `aprovada` sem publicar.
- **E02-REQ-17 — Não perder no meio:** IF uma publicação fica em `publicando` além do prazo, THEN o job shall consultar a Meta e fechá-la como `publicada` ou `falhou`.

## Invariants & Boundaries

- Binding invariants: `INV-1` (só uma pessoa aprova; o job só publica o que já está `agendada`, nunca aprova), `INV-2` (segredos no servidor; nem o `JOBS_SECRET` aparece em log ou resposta), `INV-3` (o job trata cada publicação com o `workspaceId` da própria linha, sem `currentWorkspaceId()`), `INV-4` (falha visível).
- Must not change: o que a 2.1 entrega (publicar agora continua igual); `agendado` do calendário continua manual; o JSON de `/api/generate` e `/api/og`; os 201 testes continuam verdes.
- Touch point: `proxy.ts` ganha a exceção de `/api/jobs/`, e o segredo é conferido dentro da rota. Teste prova que nenhuma outra rota abriu.
- Fora desta história: nova tentativa automática e fila (R-34), sugestão de melhor horário (R-36), jobs de renovar token e de insights, repetir um agendamento.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-12 | Post salvo, horário daqui a 1 hora | Publicação `agendada` com `agendadaPara`; Meta não é chamada | Teste automático |
| E02-REQ-12 | Horário no passado ou a menos de 5 minutos | Recusado com explicação; nada gravado | Teste automático |
| E02-REQ-12 | Post já com publicação `agendada` | Recusado (409): cancele antes de agendar de novo | Teste automático |
| E02-REQ-13 | Job com uma `agendada` vencida | Publicada pelo mesmo caminho da 2.1; `publicada`, `postado` e `publishedAt` gravados | Teste automático, Meta simulada |
| E02-REQ-13 | Job com `agendada` ainda no futuro | Nada acontece | Teste automático |
| E02-REQ-13 | Duas empresas com agendadas vencidas | Cada uma publica com a própria conta; uma falha não impede a outra | Teste automático |
| E02-REQ-14 | Sem segredo, segredo errado, ou `JOBS_SECRET` não configurado | 401 (ou 503 sem configuração); nada publicado | Teste automático |
| E02-REQ-15 | Meta recusa a publicação agendada | `falhou` com o motivo; item continua `gerado`; o job não tenta de novo na rodada seguinte | Teste automático |
| E02-REQ-15 | Agendada vencida há mais de 6 horas (agendador parado) | `falhou` com "passou da hora"; nada publicado | Teste automático |
| E02-REQ-16 | Cancelar uma `agendada` | Volta a `aprovada`; o job não a publica | Teste automático |
| E02-REQ-16 | Cancelar uma já `publicando` ou `publicada` | Recusado; nada muda | Teste automático |
| E02-REQ-17 | `publicando` há mais de 10 minutos com contêiner `FINISHED` | O job publica o contêiner e fecha como `publicada` | Teste automático |
| E02-REQ-17 | Contêiner já `PUBLISHED` na Meta | Fecha como `publicada` sem publicar de novo | Teste automático |
| E02-REQ-17 | Contêiner `ERROR` ou `EXPIRED`, ou sem contêiner | Fecha como `falhou` com o motivo | Teste automático |
| INV-1 | Chamada ao job com segredo certo | Nunca cria nem aprova publicação, só publica `agendada` | Teste automático |
| INV-5 | Pedido sem login ou sem segredo a qualquer rota fora da lista de exceções | 401 ou redirecionamento | Teste do `proxy.ts` |

Verify: com o app no servidor, `JOBS_SECRET` definido e o `cron` chamando o job a cada 5 minutos, o dono agenda um post para daqui a poucos minutos, fecha o painel, e o post aparece em `@intercertsolucoes` sozinho; o item do calendário vira `postado`. Cancelar um agendamento impede a publicação. O job chamado sem o segredo é recusado. O teste cria um post real, que o dono apaga depois.

## References

- parent — _bmad-output/initiative-painel-marketing/tickets/epic-aprovar-e-publicar/epic-aprovar-e-publicar.md, seção Requirements
- architecture — _bmad-output/arch-painel-marketing/arch-painel-marketing.md, AD-4, AD-5, AD-8
- record — _bmad-output/registro/diario.md, seção Teste real com a Meta (agendamento por API recusado)

## Notes

- Assumption: o segredo vem no cabeçalho `Authorization: Bearer <JOBS_SECRET>`, comparado em tempo constante. Sem `JOBS_SECRET` no ambiente o job recusa tudo.
- Assumption: o agendador é o `cron` do VPS, a cada 5 minutos: `*/5 * * * * curl -fsS -X POST -H "Authorization: Bearer $JOBS_SECRET" https://<endereço>/api/jobs/publicar-agendadas`. Quem liga o `cron` é o dono (OQ-A4); a história entrega a rota e a receita.
- Assumption: agendar exige horário a pelo menos 5 minutos no futuro (o job roda a cada 5). O horário é escolhido no fuso do navegador do dono e guardado em UTC.
- Assumption: um agendamento que passou mais de 6 horas da hora marcada sem ser publicado (agendador parado) vira `falhou` com "passou da hora" em vez de publicar fora de hora. O dono pode mudar o prazo.
- Assumption: prazo de "presa em `publicando`" é 10 minutos. Contêiner `FINISHED` nesse caso é publicado (a Meta só deixa publicar um contêiner uma vez); `PUBLISHED` fecha como `publicada` sem o id da mídia; `IN_PROGRESS` espera a próxima rodada até 1 hora, depois `falhou`.
- Assumption: cada rodada do job publica no máximo 5 posts (a espera pela Meta leva até 1 minuto cada); o resto fica para a rodada seguinte.
- Assumption: ao agendar, o item do calendário não muda (`agendado` continua manual, como o épico define); vira `postado` quando o job publica.
- Assumption: sem índice novo no banco (poucas linhas `agendada`); nenhuma migração nova nesta história.
- Open question (dono): o VPS tem `cron`? Quem acessa o servidor liga a linha acima e define `JOBS_SECRET` (gerar com `openssl rand -base64 32`).
- Open question (dono): o prazo de 6 horas e o limite de 5 posts por rodada servem?
