---
tracker_id: ""
type: epic
title: "O dono pesquisa hashtags e acompanha outras contas"
parent: "initiative-painel-marketing"
covers: ["CAP-7"]
okrs: []
invariants: ["INV-2", "INV-3", "INV-5", "INV-6"]
sources:
  - "_bmad-output/initiative-painel-marketing/initiative-painel-marketing.md"
companions:
  - "_bmad-output/arch-painel-marketing/arch-painel-marketing.md"
after: ["epic-conectar-instagram"]
refined: true
risk: high
---

# O dono pesquisa hashtags e acompanha outras contas

## Description

O painel deixa o dono acompanhar contas profissionais de concorrentes e parceiros (seguidores, total de posts e posts recentes com curtidas e comentários), pesquisar e acompanhar hashtags do nicho, e ver numa tela o que está bombando nas duas fontes.

Os limites da Meta moldam o que se promete: o painel só vê dados públicos. Não há alcance nem insights de outra conta, nem lista de seguidores, nem stories dela. A hashtag mostra posts sem o autor, e a Meta conta no máximo 30 hashtags diferentes por semana. As duas coletas rodam por job diário, no mesmo padrão do job de insights.

## Outcome

O dono descobre o que bombou nas hashtags do seu nicho e acompanha contas de concorrentes dentro do painel.

## OKRs

Nenhum OKR do PRD cobre este épico. Veja a pergunta aberta em Notes.

## Invariants

- **INV-2 — Segredos no servidor:** O painel shall guardar tokens do Instagram somente no servidor, e nunca enviá-los ao navegador.
- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.
- **INV-6 — Token vencido:** IF o token da conta Instagram vence ou é revogado, THEN o painel shall marcar a conta como desconectada e avisar a pessoa.

## Requirements

- **E12-REQ-01 — Acompanhar uma conta:** WHEN o dono informa o @ de uma conta profissional, o painel shall conferi-la na Meta e adicioná-la à lista de acompanhadas.
- **E12-REQ-02 — Conta que não vem:** IF a Meta não devolve a conta pedida, THEN o painel shall dizer o motivo e não adicioná-la.
- **E12-REQ-03 — Dados da conta:** WHEN o painel coleta uma conta acompanhada, o painel shall gravar seguidores, total de posts e os posts recentes com curtidas e comentários.
- **E12-REQ-04 — Histórico das contas:** The painel shall gravar cada coleta de conta como linha nova, com a data, e nunca alterar uma linha antiga.
- **E12-REQ-05 — Coleta diária:** WHEN o job de descoberta roda, o painel shall coletar cada conta acompanhada uma vez por dia.
- **E12-REQ-06 — Número oculto:** IF a Meta omite as curtidas ou os comentários de um post, THEN o painel shall mostrar "oculto" e nunca o valor zero.
- **E12-REQ-07 — Deixar de acompanhar:** WHEN o dono remove uma conta da lista, o painel shall parar de coletá-la.
- **E12-REQ-08 — Tela Concorrentes:** WHEN o dono abre Concorrentes, o painel shall mostrar cada conta com seguidores atuais, variação no período e posts recentes.
- **E12-REQ-09 — Recusa da Meta:** IF a Meta recusa a leitura por falta de permissão, THEN o painel shall mostrar o motivo da Meta e nunca uma lista vazia.
- **E12-REQ-10 — Token recusado:** IF a Meta recusa o token na coleta, THEN o painel shall marcar a conta e parar a coleta daquela conta.
- **E12-REQ-11 — Pesquisar hashtag:** WHEN o dono pesquisa uma hashtag, o painel shall mostrar os posts mais populares e os mais recentes dela.
- **E12-REQ-12 — Dados do post de hashtag:** The painel shall mostrar de cada post de hashtag a legenda, a data, as curtidas, os comentários e o link, sem o autor.
- **E12-REQ-13 — Cota da semana:** WHEN o dono abre Hashtags, o painel shall mostrar quantas das 30 hashtags da semana a Meta já contou.
- **E12-REQ-14 — Confirmar o gasto:** WHEN o dono pesquisa uma hashtag que ainda não conta na semana, o painel shall pedir confirmação antes de gastar uma das 30.
- **E12-REQ-15 — Cota esgotada:** IF as 30 hashtags da semana estão usadas e a pesquisada é nova, THEN o painel shall recusar a pesquisa sem chamar a Meta.
- **E12-REQ-16 — Sem acesso à busca:** IF a Meta recusa a busca por falta do acesso a conteúdo público, THEN o painel shall explicar o que liberar no painel de apps.
- **E12-REQ-17 — Acompanhar hashtag:** WHEN o dono salva uma hashtag, o painel shall incluí-la na lista de hashtags acompanhadas da empresa.
- **E12-REQ-18 — Limite de acompanhadas:** IF a lista já tem 25 hashtags acompanhadas, THEN o painel shall recusar mais uma e explicar o limite de 30 da Meta.
- **E12-REQ-19 — Coleta das hashtags:** WHEN o job de descoberta roda, o painel shall gravar os posts populares e recentes de cada hashtag acompanhada.
- **E12-REQ-20 — Histórico das hashtags:** The painel shall gravar cada coleta de hashtag como linha nova, com a data, e nunca alterar uma linha antiga.
- **E12-REQ-21 — Tela da hashtag:** WHEN o dono abre uma hashtag acompanhada, o painel shall mostrar os posts coletados, dia a dia.
- **E12-REQ-22 — Tendências dos concorrentes:** WHEN o dono abre Tendências, o painel shall ordenar os posts guardados dos concorrentes pela taxa de interação no período.
- **E12-REQ-23 — Tendências das hashtags:** WHERE há hashtags acompanhadas, o painel shall ordenar também os posts delas por curtidas e comentários no período.
- **E12-REQ-24 — Trocar período:** WHEN o dono troca o período ou a fonte, o painel shall reordenar a lista sem nova chamada à Meta.
- **E12-REQ-25 — Sem dados ainda:** IF não há dados coletados, THEN o painel shall dizer o que acompanhar primeiro.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **12.1** | O dono acompanha contas de concorrentes | E12-REQ-01 a E12-REQ-10 | INV-2, INV-3, INV-5, INV-6 | — |
| **12.2** | O dono pesquisa hashtags e vê a cota da semana | E12-REQ-11 a E12-REQ-16 | INV-2, INV-3, INV-5, INV-6 | — |
| **12.3** | O dono acompanha hashtags do nicho dia a dia | E12-REQ-17 a E12-REQ-21 | INV-2, INV-3, INV-5, INV-6 | — |
| **12.4** | O dono vê o que está bombando em Tendências | E12-REQ-22 a E12-REQ-25 | INV-3, INV-5 | — |

## Done when

- O dono adiciona uma conta profissional de concorrente e vê os seguidores e os posts recentes, e confere com o app do Instagram.
- O dono pesquisa uma hashtag e vê posts dela com curtidas e comentários, e a tela mostra quantas das 30 da semana já foram usadas.
- A tela Tendências ordena posts de concorrentes e de hashtags acompanhadas, sem chamar a Meta ao trocar o período.
- Nenhuma resposta do painel ao navegador contém o token (INV-2), provado por teste automático.
- `npm test`, `npm run typecheck` e `npm run lint` terminam com código 0.

## Boundaries

- Non-goal: contas pessoais. A Meta só devolve contas Business ou Creator, e não devolve contas com restrição de idade.
- Non-goal: lista de quem segue a conta, alcance ou insights de outra conta, e stories de outra conta. A doc da Meta não os entrega.
- Non-goal: o autor do post de uma hashtag. A Meta não devolve o `username` nesse acesso.
- Non-goal: hashtags em stories e comentar mídia achada por hashtag. A doc da Meta diz que não são suportados.
- Non-goal: sugerir hashtags ao gerar a legenda de um post (`lib/generate/`). Fica registrado em Parked.
- Touch point: `lib/publishing/meta-call.ts` (`metaCall`, `MetaRefusal`) e `guardProvider` — reaproveitados; owner: `epic-conectar-instagram` e `epic-insights`.
- Touch point: `lib/publishing/insights.ts` — o padrão do job por empresa e da gravação sem alterar linha antiga; owner: `epic-insights`.
- Touch point: tela Relatórios — compara só os posts da própria conta; Tendências compara posts de outras contas; owner de Relatórios: `epic-relatorios-do-painel`.
- Touch point: `components/Sidebar.tsx` e o dock — os itens "Concorrentes", "Hashtags" e "Tendências" entram no menu; owner: `epic-nova-interface`.

## References

- parent — _bmad-output/initiative-painel-marketing/initiative-painel-marketing.md, seção Capabilities
- architecture — _bmad-output/arch-painel-marketing/arch-painel-marketing.md (AD-1, AD-5, AD-6)
- design — _bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/DESIGN.md
- design — _bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/EXPERIENCE.md#component-patterns
- meta — https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/business-discovery (lida em 2026-12-16)
- meta — https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/business_discovery (lida em 2026-12-16)
- meta — https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/hashtag-search (lida em 2026-12-16)
- meta — https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-hashtag/recent-media (lida em 2026-12-16)
- meta — https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/recently_searched_hashtags (lida em 2026-12-16)
- meta — https://developers.facebook.com/documentation/instagram-platform/app-review (lida em 2026-12-16)

## Notes

- Decision: 2026-12-16, o dono não quer perguntas. As suposições abaixo valem até ele corrigir.
- Decision: 2026-12-16, concorrentes (12.1) vêm antes de hashtags. A tabela de revisão da Meta diz que um app só para o próprio negócio, em acesso padrão, não precisa de revisão; as páginas de hashtag exigem "Instagram Public Content Access" aprovado em revisão. O que não depende de revisão sai primeiro.
- Decision: 2026-12-16, "tendências" não tem API própria na Meta. Viram uma tela que ordena os posts já coletados de concorrentes e de hashtags (12.4), sem chamar a Meta.
- Decision: 2026-12-16, a coleta de conta e a de hashtag usam o mesmo job diário (`coletar-descoberta`, `JOBS_SECRET`), cada coleta uma linha nova (como `PostInsight`).
- Assumption: o job roda uma vez por dia. Os posts recentes de hashtag só cobrem as últimas 24 horas, então uma coleta por dia pega tudo que foi publicado no intervalo. Sem resposta do dono.
- Assumption: "taxa de interação" de um post de concorrente é (curtidas + comentários) dividido pelos seguidores da conta na coleta. Sem resposta do dono.
- Assumption: o painel aceita até 25 hashtags acompanhadas e deixa 5 das 30 da Meta para pesquisas avulsas (E12-REQ-18). Sem resposta do dono.
- Assumption: a tela Concorrentes, Hashtags e Tendências seguem o sistema visual do `DESIGN.md` (aprovado em 2026-12-16), sem `ux-epic` próprio. Se o dono quiser desenho específico, chamar a Sally em chat novo antes da 12.1.
- Assumption: sem arquitetura própria (`arch-epic`). As tabelas novas (`TrackedAccount`, `TrackedAccountSnapshot`, `TrackedHashtag`, `HashtagPost`) seguem AD-4 e AD-6. Recomendo o Winston em chat novo se o dono quiser desenho antes da 12.1.
- Source conflict: a página de business discovery manda ver "os campos públicos do IG User" sem listá-los. A de busca por hashtag lista os campos da mídia (legenda, data, curtidas, comentários, link, tipo), mas diz que a URL da mídia (`media_url`) não vem em mídia de outro usuário, e as miniaturas ficam sem imagem. A 12.1 confirma com uma chamada real quais campos de conta (nome, biografia, foto) voltam.
- Unknown: as permissões de business discovery no login do Facebook (`instagram_basic`, `instagram_manage_insights`, `pages_read_engagement`, e `ads_management` ou `ads_read` se o papel na página veio pelo Business Manager). O token do dono listou `instagram_basic` e outras três e não listou `instagram_manage_insights` nem `pages_read_engagement`. A 12.1 faz a primeira chamada real e mostra a recusa da Meta, se houver.
- Unknown: limite de taxa de business discovery. Um resultado de busca cita 1.000 consultas por usuário por hora, mas a página lida não o confirma.
- Unknown: se o concorrente precisa autorizar algo. Nenhuma página lida pede isso.
- Unknown: se a busca por hashtag funciona para a conta do dono sem revisão do app. As páginas de hashtag dizem que o app precisa passar pela revisão do "Instagram Public Content Access"; a tabela de revisão diz que acesso padrão basta para o próprio negócio e não trata desse recurso. A 12.2 faz uma pesquisa real: se a Meta recusar, o dono precisa pedir a revisão (prazo que o painel não controla).
- Unknown: a doc também pede token de usuário com tarefas na página do Facebook conectada. O token do dono é de usuário de sistema e `/me/accounts` vem vazio; se a busca por hashtag exigir a página, a 12.2 trava.
- Unknown: a mudança anunciada da Meta para `top_media` a partir de 16/02/2027 (até 200 resultados, sem paginação, inclui reels, pode trazer posts sem a hashtag). A 12.2 e a 12.3 devem funcionar nos dois comportamentos.
- Parked: sugerir hashtags para a legenda dos posts gerados (`lib/generate/`), usando as acompanhadas.
- Open question: o dono aceita pedir à Meta a revisão do app para "Instagram Public Content Access", se a pesquisa de hashtag for recusada? Sem a revisão, 12.2, 12.3 e a parte de hashtags da 12.4 não saem. Dono.
- Open question: o dono quer meta (OKR) para este épico? Hoje nenhuma. Dono.
