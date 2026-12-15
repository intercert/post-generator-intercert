---
tracker_id: ""
type: epic
title: "O dono vê os números de cada post publicado"
parent: "initiative-painel-marketing"
covers: ["CAP-3"]
okrs: ["OKR-2"]
invariants: ["INV-2", "INV-3", "INV-4", "INV-5"]
sources:
  - "_bmad-output/initiative-painel-marketing/initiative-painel-marketing.md"
companions:
  - "_bmad-output/arch-painel-marketing/arch-painel-marketing.md"
after: ["epic-aprovar-e-publicar"]
refined: true
risk: medium
---

# O dono vê os números de cada post publicado

## Description

Depois de publicar, o painel coleta sozinho os números de cada post (alcance, salvamentos, compartilhamentos, curtidas, comentários e interações) e os guarda a cada coleta. Uma tela lista os posts publicados com esses números e deixa ordenar por qualquer coluna para comparar. Um botão busca os números na hora, sem esperar o job.

A coleta reaproveita o que o épico anterior montou: o job protegido por `JOBS_SECRET`, o provedor da Meta e a conta com token cifrado. A Meta pode demorar até 48 horas para fechar os números de um post, então o painel coleta de novo nos dias seguintes e mostra o que já foi coletado como provisório.

## Outcome

O dono vê, por post publicado, os números coletados em até 24 horas da publicação, compara os posts e sabe quando uma coleta falhou.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-2 | Posts publicados com insights coletados em até 24 h | 0% | 70% | 90% | 99% | Data da coleta contra data da publicação, por post; leitura semanal | S5 |

"Coletado" quer dizer uma coleta com sucesso gravada com `collectedAt` até 24 h depois de `publishedAt`. O número ainda pode mudar nas 48 h seguintes; a meta mede a primeira coleta, não o número final.

## Invariants

- **INV-2 — Segredos no servidor:** O painel shall guardar tokens do Instagram somente no servidor, e nunca enviá-los ao navegador.
- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-4 — Falha visível:** IF uma operação com a Meta falha, THEN o painel shall mostrar o motivo à pessoa, e não só no log.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login`, `/api/login`, o endereço assinado da imagem e os jobs com segredo.

## Requirements

- **E03-REQ-01 (OKR-2) — Coletar:** WHEN o job de insights roda, o painel shall gravar os números de cada post `publicada` na janela de coleta, com a data e hora.
- **E03-REQ-02 — Histórico:** The painel shall guardar cada coleta como uma linha nova, sem sobrescrever a anterior.
- **E03-REQ-03 — Cadência:** The painel shall coletar cada post a cada 6 horas na primeira semana e a cada 24 horas até o 30º dia.
- **E03-REQ-04 — Ausente não é zero:** IF a Meta não devolve um número, THEN o painel shall guardá-lo como "sem dado", e nunca como zero.
- **E03-REQ-05 — Job só com segredo:** IF o pedido ao job de insights não traz o segredo correto, THEN o painel shall recusar o pedido sem coletar nada.
- **E03-REQ-06 — Cada empresa com a sua conta:** The painel shall coletar cada post com a conta e o `workspaceId` da própria publicação.
- **E03-REQ-07 — Falha visível:** IF a coleta de um post falha, THEN o painel shall guardar o motivo e mostrá-lo na tela desse post.
- **E03-REQ-08 — Sem ID do post:** IF uma publicação `publicada` não tem o ID da mídia, THEN o painel shall mostrar que não dá para coletá-la, em vez de tentar.
- **E03-REQ-09 — Ver os números:** WHEN o dono abre a tela de insights, o painel shall listar os posts publicados com os últimos números coletados e a data dessa coleta.
- **E03-REQ-10 — Comparar:** WHEN o dono escolhe uma coluna, o painel shall ordenar os posts por ela.
- **E03-REQ-11 — Atualizar na hora:** WHEN o dono clica em "Atualizar insights", o painel shall coletar agora os posts da própria empresa e mostrar o resultado, inclusive as falhas.
- **E03-REQ-12 — Só com login:** The painel shall exigir login para a tela de insights e para o botão de atualizar.
- **E03-REQ-13 — Provisório:** WHILE um post tem menos de 48 horas, o painel shall avisar que os números ainda podem mudar.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S5 (3.1)** | O painel coleta e guarda os números de cada post publicado, por job | E03-REQ-01 a E03-REQ-08 | INV-2, INV-3, INV-4 | OKR-2 |
| **S6 (3.2)** | O dono vê os números, compara os posts e atualiza na hora | E03-REQ-09 a E03-REQ-13 | INV-3, INV-4, INV-5 | OKR-2 |

## Done when

- Um post publicado pelo painel ganha números coletados sozinhos em até 24 h, sem o dono abrir o painel (OKR-2 Passável).
- A tela de insights lista os posts, ordena por coluna e mostra a data de cada coleta.
- O botão "Atualizar insights" busca os números na hora.
- Uma falha de coleta (token sem permissão, Meta fora do ar, post sem ID) aparece na tela com o motivo (INV-4).
- Nenhuma rota nova fica fora do login além do job, que exige o segredo (INV-5), conferido por teste.
- `npm test`, `npm run typecheck` e `npm run lint` terminam com código 0.

## Boundaries

- Non-goal: sugestão de melhor horário (R-36), relatório mensal (R-37) e agente analista (R-27).
- Non-goal: insights de posts publicados fora do painel, de stories, carrossel e reels; insights da conta (seguidores, perfil); gráficos de evolução no tempo (o histórico fica guardado para isso).
- Non-goal: webhooks de insights. A Meta não os oferece para este tipo de login, então a coleta é por job.
- Touch point: job e `JOBS_SECRET` — criados na história 2.2 do épico aprovar-e-publicar; esta entrega só adiciona a rota `coletar-insights`. A exceção de `/api/jobs/` no `proxy.ts` já cobre a rota nova.
- Touch point: `lib/publishing/types.ts` e `instagram-meta.ts` — o provedor ganha `lerInsights`; owner: este épico.
- Touch point: `components/Sidebar.tsx` — ganha o link da tela; owner: este épico.

## References

- parent — _bmad-output/initiative-painel-marketing/initiative-painel-marketing.md, seção Capabilities
- architecture — _bmad-output/arch-painel-marketing/arch-painel-marketing.md, AD-1, AD-4, AD-5
- Meta, Instagram Media Insights — https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights (lida em 2026-12-15)
- record — _bmad-output/registro/diario.md, seção Insights detalhados

## Notes

- Verificado na documentação da Meta (2026-12-15): para post de feed existem `reach`, `saved`, `shares`, `likes`, `comments`, `total_interactions`, `views`, `profile_visits` e `follows`. `reach` é estimado. `impressions` está depreciada para mídia criada depois de 2/7/2024. `views` e `total_interactions` estão marcadas "em desenvolvimento". Os dados "podem atrasar até 48 horas" e ficam guardados por até 2 anos. Pedido: `GET /{id-da-midia}/insights?metric=a,b,c`; o período é sempre o total do post (a página se contradiz sobre `period`, então o painel não o envia). Quando falta dado a API devolve lista vazia, e não zero. Permissão com token de usuário de sistema: `instagram_basic` e `instagram_manage_insights`.
- Decision: a lista de métricas coletadas é `reach`, `saved`, `shares`, `likes`, `comments` e `total_interactions`. `views` fica de fora por estar "em desenvolvimento"; entra quando a Meta a estabilizar.
- Assumption: janela de coleta de 30 dias, a cada 6 h na primeira semana e a cada 24 h depois. O dono pode mudar.
- Assumption: "desempenho" para ordenar é qualquer coluna de número, mais a taxa de interação (interações ÷ alcance). Sem nota composta.
- Assumption: cada rodada coleta no máximo 40 posts (mais antigos sem coleta primeiro), porque os limites de taxa da Meta para insights não foram verificados.
- Not verified: um relato de fórum (uma só fonte) diz que o pedido com `reach,saved,shares` deu erro 400 depois de maio de 2026 e propõe o campo `insights.metric(...)` como alternativa. A história 3.1 trata isso: se o pedido em lote for recusado, o painel tenta métrica por métrica e guarda as que funcionarem. A prova real é o teste com um post publicado de verdade.
- Not verified: se o token de usuário de sistema do dono tem `instagram_manage_insights`. Sem ela a coleta falha com um motivo claro (E03-REQ-07) e o dono gera um token novo com a permissão.
- Not verified: a Meta devolve insights de uma conta com poucos seguidores, e o código de erro quando a métrica não se aplica ao tipo de mídia.
- Open question (dono): a janela de 30 dias e o intervalo de 6 h servem?
- Open question (dono): o `cron` do VPS vai chamar também `coletar-insights` (uma linha a mais no agendador, a cada 6 horas). Depende de OQ-A4.
