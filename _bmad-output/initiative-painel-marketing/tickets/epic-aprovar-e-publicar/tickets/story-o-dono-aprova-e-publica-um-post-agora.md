---
id: 1
type: story
title: "O dono aprova e publica um post agora"
parent: epic-aprovar-e-publicar
covers: [E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-05, E02-REQ-06, E02-REQ-07, E02-REQ-08, E02-REQ-09, E02-REQ-10, E02-REQ-11]
okrs: [OKR-1, OKR-3]
invariants: [INV-1, INV-2, INV-3, INV-4, INV-5]
context: [_bmad-output/arch-painel-marketing/arch-painel-marketing.md, prisma/schema.prisma, proxy.ts, lib/calendar.ts, lib/keepalive.ts, lib/publishing/instagram-account.ts]
after: [1.1]
refined: false
hitl: true
risk: high
---

# O dono aprova e publica um post agora

## Description

Na tela de resultado, o dono clica em "Aprovar e publicar agora". O painel cria uma publicação aprovada, gera um JPEG da arte, entrega o JPEG à Meta por um endereço público assinado de validade curta, publica no feed de `@intercertsolucoes` e marca o item do calendário como `postado`. Se a Meta recusar, o item continua `gerado` e a tela mostra o motivo.

Esta é a primeira vez que o painel publica de verdade. Por isso a história tem duas partes: tudo que dá para provar com a Meta simulada fica em teste automático; a publicação real é uma checagem manual do dono, com o app no servidor de endereço público e a chave de cifra definida.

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

## Invariants & Boundaries

- Binding invariants: `INV-1` (aprovação humana), `INV-2` (segredos no servidor), `INV-3` (uma empresa por pedido), `INV-4` (falha visível), `INV-5` (login em tudo, com a única exceção do endereço assinado).
- Must not change: o JSON de `/api/generate` e `/api/og`; `app/api/posts/[date]/image` continua atrás do login; `currentWorkspaceId()` (só é chamada por pedido); `agendado` continua manual; os 153 testes continuam verdes.
- Fora desta história: agendar e o job `publicar-agendadas` (2.2), nova tentativa automática, stories, carrossel e reels, insights.
- Touch point: `proxy.ts` ganha uma exceção só para `/api/public/media/`, com teste que prova que nenhuma outra rota abriu.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-01 | Post salvo do dia e conta conectada | Publicação `aprovada` com `approvedAt`, do `workspaceId` atual | Teste automático, banco simulado |
| E02-REQ-02 | PNG do post | JPEG válido guardado junto da publicação, com o mesmo tamanho em pixels | Teste automático com `sharp` real |
| E02-REQ-03 | Meta simulada aceita | Contêiner criado com a URL assinada e a legenda; `media_publish` chamado com o `creation_id` | Teste automático, Meta simulada |
| E02-REQ-04 | Endereço assinado válido, vencido e adulterado | 200 com `image/jpeg`; 403 nos outros dois | Teste automático |
| E02-REQ-05 | Pedido sem login a qualquer rota que não seja `/login`, `/api/login` e `/api/public/media/…` | 401 ou redirecionamento | Teste do `proxy.ts` |
| E02-REQ-06 | Meta confirma | Publicação `publicada` com o id da mídia e item do calendário `postado`, na mesma transação | Teste automático |
| E02-REQ-07 | Meta recusa (erro) | Publicação `falhou` com o motivo; item continua `gerado`; a resposta traz o motivo | Teste automático |
| E02-REQ-08 | Post já `publicando` ou `publicada` | Nova publicação recusada, Meta não chamada | Teste automático |
| E02-REQ-09 | `quota_usage` igual ao total | Recusado antes de criar o contêiner, com mensagem de quando tentar de novo | Teste automático |
| E02-REQ-10 | Pedido com o segredo de job e sem sessão | Não aprova | Teste automático (rota segue atrás do login) |
| E02-REQ-11 | Publicação concluída | `publishedAt` gravado | Teste automático |
| Falha no meio | Contêiner criado, `media_publish` falha | O `creation_id` já está gravado; a publicação fica `falhou` com o motivo | Teste automático |
| Formato sem legenda | Post em formato story | Recusado com explicação, antes de chamar a Meta | Teste automático |

Verify: com o app no servidor de endereço público, `TOKEN_ENCRYPTION_KEY` e `PUBLIC_BASE_URL` definidos e a conta conectada, o dono aprova um post na tela de resultado e ele aparece em `@intercertsolucoes`; o item do calendário vira `postado`; uma recusa da Meta mostra o motivo e o item continua `gerado`. Esse teste cria um post real, que o dono apaga do Instagram depois.

## References

- parent — _bmad-output/initiative-painel-marketing/tickets/epic-aprovar-e-publicar/epic-aprovar-e-publicar.md, seção Requirements
- architecture — _bmad-output/arch-painel-marketing/arch-painel-marketing.md, AD-1, AD-2, AD-4, AD-5, AD-8
- record — _bmad-output/registro/diario.md, seção Teste real com a Meta

## Notes

- Decision (dono, 2026-12-14): `sharp` entra no `package.json` (`^0.35.5`, já instalado como dependência do Next; sem download novo).
- Assumption: a tabela nova `Publication` (migração `publicacao`) guarda `postId`/`date`+`slot`, estado (`rascunho`, `aprovada`, `agendada`, `publicando`, `publicada`, `falhou`; `agendada` só é usada na 2.2), `legenda`, `jpeg`, `creationId`, `mediaId`, `motivo`, `approvedAt`, `publishedAt`, `agendadaPara` (vazio aqui). Cada tentativa é uma linha nova; uma publicação `falhou` não impede tentar de novo.
- Assumption: o endereço assinado é `PUBLIC_BASE_URL/api/public/media/<publicationId>/<validade>-<assinatura>`, sem extensão de imagem (o `proxy.ts` deixa passar sem login tudo que termina em `.jpg`). Validade de 1 hora. A chave da assinatura é derivada de `TOKEN_ENCRYPTION_KEY`, para não criar variável nova.
- Assumption: "Aprovar e publicar agora" é um botão só, que aprova e publica em seguida. A rota roda com `withKeepAlive` (o proxy do servidor corta com 504 respostas longas). O painel espera o contêiner chegar a `FINISHED` por até cerca de 60 segundos; se não chegar, marca `falhou` com o motivo.
- Assumption: só formatos de feed do Instagram (`instagram-feed-quadrado` e `instagram-feed-retrato`) podem ser publicados. As proporções aceitas pela Meta não foram verificadas na documentação; o teste real do dono mostra se algum formato é recusado.
- Assumption: limite da legenda do Instagram é 2.200 caracteres (os formatos de feed já usam esse limite). Não verificado na documentação.
- Assumption: o horário em que o limite diário libera não vem da Meta; a mensagem diz "tente de novo daqui a até 24 horas".
- Assumption: a publicação usa a legenda gravada no post no momento da aprovação.
- Open question (dono): `PUBLIC_BASE_URL` do servidor (endereço HTTPS que a Meta alcança) e se a publicação real pode criar um post de teste em `@intercertsolucoes`.
- Open question (dono): a permissão de publicar tem nome diferente conforme a página da Meta; o teste real confirma se o token atual publica ("Authorization Error" relatado em fórum não foi verificado).
