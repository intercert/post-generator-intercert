---
tracker_id: ""
type: epic
title: "O dono vê todos os posts, reels e stories da conta com os números"
parent: "initiative-painel-marketing"
covers: ["CAP-6"]
okrs: []
invariants: ["INV-2", "INV-3", "INV-5", "INV-6"]
sources:
  - "_bmad-output/initiative-painel-marketing/initiative-painel-marketing.md"
companions:
  - "_bmad-output/arch-painel-marketing/arch-painel-marketing.md"
after: ["epic-insights"]
refined: true
risk: medium
---

# O dono vê todos os posts, reels e stories da conta com os números

## Description

Hoje a tela Insights lista só os posts publicados pelo painel. Este épico traz todos os posts e reels da conta, inclusive os publicados pelo celular ou por outra ferramenta, e os stories ativos. Cada um ganha os seus números: alcance, visualizações, curtidas, comentários, salvamentos, compartilhamentos, interações, visitas ao perfil e seguidores ganhos, e nos reels o tempo médio assistido e a taxa de quem pula nos três primeiros segundos.

Os stories só têm números por 24 horas na Meta, então o painel os coleta várias vezes ao dia, antes de expirarem. A coleta reaproveita o job, a tabela de leitura e o `guardProvider` do épico de insights. A tela depende do novo sistema visual do épico `epic-nova-interface`.

## Outcome

O dono vê todos os posts, reels e stories da conta em uma tela, filtra, ordena e abre cada um para ver como os números evoluem.

## OKRs

Nenhum OKR do PRD cobre este épico. Veja a pergunta aberta em Notes.

## Invariants

- **INV-2 — Segredos no servidor:** O painel shall guardar tokens do Instagram somente no servidor, e nunca enviá-los ao navegador.
- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.
- **INV-6 — Token vencido:** IF o token da conta Instagram vence ou é revogado, THEN o painel shall marcar a conta como desconectada e avisar a pessoa.

## Requirements

- **E10-REQ-01 — Lista da conta:** WHEN o job roda, o painel shall listar os posts e reels da conta na Meta, inclusive os publicados fora do painel.
- **E10-REQ-02 — Vínculo:** WHEN um post listado é de uma publicação do painel, o painel shall ligar os dois registros pelo identificador da Meta.
- **E10-REQ-03 — Alcance e interações:** WHEN o painel coleta um post de feed, o painel shall gravar alcance, visualizações e interações totais.
- **E10-REQ-04 — Reações:** WHEN o painel coleta um post de feed, o painel shall gravar curtidas, comentários, salvamentos e compartilhamentos.
- **E10-REQ-05 — Efeito no perfil:** WHEN o painel coleta um post de feed, o painel shall gravar as visitas ao perfil e os seguidores ganhos.
- **E10-REQ-06 — Reels:** WHEN o painel coleta um reel, o painel shall gravar também o tempo médio assistido, o tempo total e a taxa de pulos.
- **E10-REQ-07 — Sem números:** IF a Meta não devolve números para um tipo de mídia, THEN o painel shall mostrar "sem números" e nunca o valor zero.
- **E10-REQ-08 — Histórico:** O painel shall gravar cada coleta como linha nova, com a data da coleta, e nunca alterar uma linha antiga.
- **E10-REQ-09 — Coleta de stories:** WHEN o job de stories roda, o painel shall listar os stories ativos e gravar os números deles antes de expirarem.
- **E10-REQ-10 — Story pequeno:** IF a Meta recusa os números de um story por poucos espectadores, THEN o painel shall registrar "poucos espectadores".
- **E10-REQ-11 — Token recusado:** IF a Meta recusa o token na coleta, THEN o painel shall marcar a conta e parar a coleta daquela conta.
- **E10-REQ-12 — Tela dos posts:** WHEN o dono abre a tela, o painel shall listar todos os posts e reels da conta com os números mais recentes.
- **E10-REQ-13 — Detalhe do post:** WHEN o dono abre um post, o painel shall mostrar a evolução dos números a cada coleta.
- **E10-REQ-14 — Tela dos stories:** WHEN o dono abre os stories, o painel shall listar os stories coletados com os números e a data de cada coleta.
- **E10-REQ-15 — Filtros:** WHEN o dono filtra por tipo ou período, ou ordena por uma coluna, o painel shall reorganizar a lista sem nova chamada à Meta.
- **E10-REQ-16 — Atualizar agora:** WHEN o dono pede para atualizar, o painel shall coletar a conta na hora e mostrar a data da última coleta.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **10.1** | O painel traz todos os posts da conta e coleta os números de cada um | E10-REQ-01 a E10-REQ-08, E10-REQ-11 | INV-2, INV-3, INV-6 | — |
| **10.2** | O painel coleta os stories antes de expirarem | E10-REQ-09, E10-REQ-10 | INV-2, INV-3, INV-6 | — |
| **10.3** | O dono vê todos os posts e stories na tela nova | E10-REQ-12 a E10-REQ-16 | INV-3, INV-5 | — |

## Done when

- A tela lista um post publicado fora do painel, com os números, e o dono confere com o app do Instagram.
- Um story coletado aparece com os números depois de expirar na Meta.
- Um tipo de mídia sem números na Meta aparece como "sem números", e não como zero.
- Nenhuma resposta do painel ao navegador contém o token (INV-2), provado por teste automático.
- `npm test`, `npm run typecheck` e `npm run lint` terminam com código 0.

## Boundaries

- Non-goal: números da conta inteira (seguidores, público). Ficam em `epic-visao-geral-da-conta`.
- Non-goal: responder ou moderar comentários. Ficam em `epic-interacoes`.
- Touch point: `lib/publishing/insights.ts`, tabela `PostInsight` e `app/insights/` — a coleta e a tela partem do que já existe; owner: este épico.
- Touch point: `lib/publishing/instagram-meta.ts` (`call`, `readMetrics`) e `guardProvider` — reaproveitados; owner: `epic-visao-geral-da-conta` (o primeiro a mexer).
- Touch point: `components/Sidebar.tsx` — o item "Insights" passa a abrir a tela nova; owner: `epic-nova-interface`.

## References

- parent — _bmad-output/initiative-painel-marketing/initiative-painel-marketing.md, seção Capabilities
- architecture — _bmad-output/arch-painel-marketing/arch-painel-marketing.md (AD-5, AD-6)
- meta — https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights (métricas por mídia, lida em 2026-12-16)
- meta — https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media (listar mídia, só resultado de busca)

## Notes

- Decision: 2026-12-16, só a história de tela espera o sistema visual novo (pergunta pendente na entrada). As histórias de coleta não dependem dele.
- Decision: 2026-12-16, o dono quer todos os posts da conta e os stories, não só os publicados pelo painel.
- Assumption: o job de stories roda a cada 3 horas para pegar os stories dentro das 24 horas de vida. Sem resposta do dono.
- Source conflict: a página de insights de mídia diz que o período é sempre `lifetime`, mas lista também `day`, `week`, `days_28`, `month` e `total_over_range`. A história 10.1 grava o que a Meta devolver, sem escolher período.
- Unknown: um carrossel inteiro tem números próprios? A doc diz que não há insights para mídia dentro de um álbum, e não lista o carrossel. A história 10.1 confirma na conta real e usa E10-REQ-07 se não houver.
- Unknown: a doc cita um webhook `story_insights` para pegar os números antes de expirar. Não li como ele funciona. A história 10.2 usa coleta por job; o webhook fica para depois.
- Open question: o dono quer meta (OKR) para este épico, por exemplo "stories coletados antes de expirar"? Dono.
