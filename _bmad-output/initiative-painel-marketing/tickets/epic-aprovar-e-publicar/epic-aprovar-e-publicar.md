---
tracker_id: ""
type: epic
title: "O dono aprova e publica ou agenda um post"
parent: "initiative-painel-marketing"
covers: ["CAP-2"]
okrs: ["OKR-1", "OKR-3"]
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5"]
sources:
  - "_bmad-output/initiative-painel-marketing/initiative-painel-marketing.md"
companions:
  - "_bmad-output/arch-painel-marketing/arch-painel-marketing.md"
after: ["epic-conectar-instagram"]
refined: true
risk: high
---

# O dono aprova e publica ou agenda um post

## Description

Com a conta conectada, o dono aprova um post gerado e o painel o publica no feed na hora, ou no horário que o dono marcar. A Meta recusa agendamento por API para este app, então o painel guarda a data e a hora e um job publica no momento certo. A prioridade do dono é este épico, em especial o agendamento.

## Outcome

O dono aprova um post e o painel o publica no Instagram agora ou na hora marcada, e o item do calendário vira `postado`.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Posts publicados no Instagram pelo painel, sobre todos os posts postados no mês | 0% | 50% | 80% | 95% | Contagem de publicações com sucesso contra itens em `postado`; leitura mensal | S3, S4 |
| OKR-3 | Mediana do tempo entre `gerado` e `postado` | Não medido | até 24 h | até 2 h | até 15 min | Diferença entre as datas de mudança de status; leitura mensal | S3 |

## Invariants

- **INV-1 — Aprovação humana:** O painel shall publicar um post somente depois de uma pessoa aprovar esse post.
- **INV-2 — Segredos no servidor:** O painel shall guardar tokens do Instagram somente no servidor, e nunca enviá-los ao navegador.
- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-4 — Falha visível:** IF uma publicação falha, THEN o painel shall manter o status do post como `gerado` e mostrar o motivo à pessoa.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.

## Requirements

- **E02-REQ-01 — Aprovar:** WHEN o dono aprova um post na tela de resultado, o painel shall criar uma publicação aprovada para esse post.
- **E02-REQ-02 — JPEG para a Meta:** WHEN o dono aprova um post, o painel shall gerar um JPEG a partir da imagem do post.
- **E02-REQ-03 — Publicar agora:** WHEN o dono escolhe publicar agora, o painel shall criar o contêiner na Meta com o JPEG e a legenda e publicá-lo.
- **E02-REQ-04 — Imagem por endereço assinado:** The painel shall servir o JPEG à Meta somente por um endereço assinado de validade curta.
- **E02-REQ-05 — Só uma exceção pública:** The painel shall exigir login em toda rota, exceto `/login`, `/api/login` e o endereço assinado da imagem.
- **E02-REQ-06 (OKR-1) — Marcar postado:** WHEN a Meta confirma a publicação, o painel shall marcar a publicação como `publicada` e o item do calendário como `postado` na mesma transação.
- **E02-REQ-07 — Falha visível:** IF a Meta recusa a publicação, THEN o painel shall marcar a publicação como `falhou`, manter o item como `gerado` e mostrar o motivo.
- **E02-REQ-08 — Sem duplicar:** IF o post já tem publicação `publicando` ou `publicada`, THEN o painel shall recusar outra publicação do mesmo post.
- **E02-REQ-09 — Limite diário:** IF o limite diário da Meta está esgotado, THEN o painel shall recusar publicar e mostrar quando o limite libera.
- **E02-REQ-10 — Só pessoa aprova:** The painel shall aceitar aprovação somente de uma pessoa logada, nunca do job nem de um agente.
- **E02-REQ-11 (OKR-3) — Medir o tempo:** WHEN o item do calendário vira `postado`, o painel shall guardar a data e hora dessa mudança.
- **E02-REQ-12 — Agendar:** WHEN o dono aprova um post com data e hora futuras, o painel shall marcar a publicação como `agendada` com esse horário.
- **E02-REQ-13 — Publicar na hora:** WHEN chega a hora de uma publicação `agendada`, o painel shall publicá-la pelo job `publicar-agendadas`.
- **E02-REQ-14 — Job só com segredo:** IF o pedido ao job não traz o segredo correto, THEN o painel shall recusar o pedido sem publicar nada.
- **E02-REQ-15 — Falha do agendado:** IF uma publicação `agendada` falha, THEN o painel shall marcá-la `falhou`, mostrar o motivo e não tentar de novo sozinho.
- **E02-REQ-16 — Cancelar agendamento:** WHEN o dono cancela uma publicação `agendada`, o painel shall devolvê-la a `aprovada` sem publicar.
- **E02-REQ-17 — Não perder no meio:** IF uma publicação fica em `publicando` além do prazo, THEN o job shall consultar a Meta e fechá-la como `publicada` ou `falhou`.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S3** | O dono aprova e publica um post agora, com JPEG, endereço assinado e `postado` no calendário | E02-REQ-01 a E02-REQ-11 | INV-1, INV-2, INV-3, INV-4, INV-5 | OKR-1, OKR-3 |
| **S4** | O dono agenda um post e o painel o publica na hora marcada | E02-REQ-12 a E02-REQ-17 | INV-1, INV-2, INV-3, INV-4 | OKR-1 |

## Done when

- Um post aprovado aparece no Instagram, publicado pelo painel, e o item do calendário vira `postado` (OKR-1).
- Um post agendado para daqui a poucos minutos é publicado sozinho, sem o dono abrir o painel.
- Uma publicação recusada pela Meta mostra o motivo e o item continua `gerado` (INV-4).
- A rota de imagem atual continua atrás do login; só o endereço assinado é público (INV-5), conferido por teste.
- `npm test`, `npm run typecheck` e `npm run lint` terminam com código 0.

## Boundaries

- Non-goal: stories, carrossel e reels; nova tentativa automática e fila (R-34); sugestão de melhor horário (R-36).
- Non-goal: insights (E03).
- Touch point: `app/page.tsx` e `app/_home/` — a tela de resultado ganha "Aprovar e publicar" e a escolha de data e hora; owner: este épico.
- Touch point: `proxy.ts` — recebe a exceção do endereço assinado e das rotas de job; owner: este épico.
- Touch point: `lib/calendar.ts` — `postado` passa a ter origem automática; `agendado` continua manual; owner: este épico.

## References

- parent — _bmad-output/initiative-painel-marketing/initiative-painel-marketing.md, seção Capabilities
- architecture — _bmad-output/arch-painel-marketing/arch-painel-marketing.md, AD-2, AD-4, AD-5, AD-8
- record — _bmad-output/registro/diario.md, seção Teste real com a Meta

## Notes

- Decision: 2026-12-14, agendar entra neste épico, na história S4, depois de publicar agora (S3). Pedido do dono (R-17).
- Assumption: sem nova tentativa automática de uma publicação agendada que falha (E02-REQ-15). A fila com nova tentativa é R-34, depois.
- Assumption: o job `publicar-agendadas` roda a cada 5 minutos. O horário real de publicação pode atrasar até esse intervalo.
- Assumption: E02-REQ-16 (cancelar agendamento) entra porque o dono precisa desfazer um agendamento errado. Não estava nas decisões do dono; ele pode tirar.
- Open question: o dono aprova adicionar `sharp` ao `package.json` (OQ-A3)? S3 depende da resposta.
- Open question: deploy do VPS (de qual branch) e `cron` para o job (OQ-A4). Dono, antes de S4.
