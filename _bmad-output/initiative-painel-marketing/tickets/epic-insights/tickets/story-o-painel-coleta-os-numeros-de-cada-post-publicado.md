---
id: 1
type: story
title: "O painel coleta os números de cada post publicado"
parent: epic-insights
covers: [E03-REQ-01, E03-REQ-02, E03-REQ-03, E03-REQ-04, E03-REQ-05, E03-REQ-06, E03-REQ-07, E03-REQ-08]
okrs: [OKR-2]
invariants: [INV-2, INV-3, INV-4]
context: [_bmad-output/arch-painel-marketing/arch-painel-marketing.md, prisma/schema.prisma, lib/publishing/types.ts, lib/publishing/instagram-meta.ts, lib/publishing/schedule.ts, lib/publishing/publication-repo.ts, lib/jobs-auth.ts, app/api/jobs/publicar-agendadas/route.ts, proxy.ts]
after: []
refined: true
hitl: true
risk: medium
---

# O painel coleta os números de cada post publicado

## Description

Um job, chamado a cada 6 horas pelo agendador do servidor, lê na Meta os números de cada post que o painel publicou e guarda cada leitura numa tabela nova, `PostInsight`, uma linha por coleta. Assim o painel tem o histórico de cada post e a data de cada coleta, que é o que mede OKR-2.

A história entrega a coleta e a tabela. Ela não tem tela: quem vê os números é a história seguinte. O dono confere esta aqui pelo banco ou pela resposta do job.

O job usa a mesma rota de exceção do `proxy.ts` e o mesmo `JOBS_SECRET` do job de publicar. Ele trata cada publicação com o `workspaceId` e a conta dela, nunca com `currentWorkspaceId()`.

## Requirements

- **E03-REQ-01 (OKR-2) — Coletar:** WHEN o job de insights roda, o painel shall gravar os números de cada post `publicada` na janela de coleta, com a data e hora.
- **E03-REQ-02 — Histórico:** The painel shall guardar cada coleta como uma linha nova, sem sobrescrever a anterior.
- **E03-REQ-03 — Cadência:** The painel shall coletar cada post a cada 6 horas na primeira semana e a cada 24 horas até o 30º dia.
- **E03-REQ-04 — Ausente não é zero:** IF a Meta não devolve um número, THEN o painel shall guardá-lo como "sem dado", e nunca como zero.
- **E03-REQ-05 — Job só com segredo:** IF o pedido ao job de insights não traz o segredo correto, THEN o painel shall recusar o pedido sem coletar nada.
- **E03-REQ-06 — Cada empresa com a sua conta:** The painel shall coletar cada post com a conta e o `workspaceId` da própria publicação.
- **E03-REQ-07 — Falha visível:** IF a coleta de um post falha, THEN o painel shall guardar o motivo, para a tela mostrá-lo.
- **E03-REQ-08 — Sem ID do post:** IF uma publicação `publicada` não tem o ID da mídia, THEN o painel shall registrar que não dá para coletá-la, em vez de tentar.

## Invariants & Boundaries

- Binding invariants: `INV-2` (o token só é decifrado no servidor; nem ele nem o `JOBS_SECRET` aparecem em log, resposta ou linha de insight), `INV-3` (cada linha de `PostInsight` leva o `workspaceId` da publicação), `INV-4` (a falha fica gravada com o motivo, não só no log).
- Must not change: publicar agora, agendar e o job `publicar-agendadas`; as tabelas existentes (só se cria `PostInsight`); o JSON de `/api/generate` e `/api/og`; os 244 testes continuam verdes.
- Touch point: `lib/publishing/types.ts` ganha `lerInsights` no `PublishingProvider`; `instagram-meta.ts` o implementa; `proxy.ts` não muda (a exceção `/api/jobs/` já existe), mas o teste dele ganha a rota nova.
- Migração: `insights`, criada sem banco com `prisma migrate diff`; o dono a aplica (`npm run db:migrate`).
- Fora desta história: tela, ordenação, botão de atualizar (3.2); insights de stories, carrossel, reels e da conta; `views`; gráficos.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-01 | Post `publicada` com `mediaId`, Meta devolve os seis números | Uma linha `PostInsight` com os números, `collectedAt` e o `workspaceId` da publicação | Teste automático, Meta simulada |
| E03-REQ-01 | Pedido à Meta | `GET /{mediaId}/insights` com `metric=reach,saved,shares,likes,comments,total_interactions`, sem `period`, token no `access_token` | Teste do provedor |
| E03-REQ-02 | Duas rodadas seguidas | Duas linhas; a primeira não muda | Teste automático |
| E03-REQ-03 | Post com 3 dias, última coleta há 7 h | Coletado | Teste automático |
| E03-REQ-03 | Post com 3 dias, última coleta há 2 h | Pulado | Teste automático |
| E03-REQ-03 | Post com 10 dias, última coleta há 20 h / há 25 h | Pulado / coletado | Teste automático |
| E03-REQ-03 | Post com 31 dias | Nunca coletado | Teste automático |
| E03-REQ-03 | Post publicado, nenhuma coleta ainda | Coletado na primeira rodada | Teste automático |
| E03-REQ-04 | Meta devolve lista vazia, ou sem uma das métricas | Número guardado como nulo; zero verdadeiro continua zero | Teste automático |
| E03-REQ-05 | Sem segredo, segredo errado, ou `JOBS_SECRET` não configurado | 401 (ou 503); a Meta e o banco de insights não são tocados | Teste automático |
| E03-REQ-06 | Duas empresas, cada uma com a sua conta | Cada post é lido com o token da própria empresa; a falha de uma não impede a outra | Teste automático |
| E03-REQ-07 | Meta recusa (token sem permissão, token vencido) | Linha com `ok=false` e o motivo em português, sem o token; o job segue com os demais | Teste automático |
| E03-REQ-07 | Pedido em lote recusado, métricas uma a uma funcionam | Linha `ok=true` com as que vieram; as que falharam ficam nulas | Teste automático |
| E03-REQ-07 | Conta vencida ou revogada | Linha `ok=false` com "reconecte a conta"; a Meta não é chamada | Teste automático |
| E03-REQ-08 | `publicada` com `mediaId` nulo | Linha `ok=false` "sem ID do post"; a Meta não é chamada; a linha não se repete a cada rodada | Teste automático |
| INV-2 | Respostas e logs de uma rodada com falha | Não contêm o token nem o segredo | Teste automático |
| INV-5 | Rota nova sem login e sem segredo | 401; `proxy.ts` só abre `/api/public/media/` e `/api/jobs/` | Teste do `proxy.ts` |

Verify: com o app no servidor, a migração `insights` aplicada e o `cron` chamando `coletar-insights` (ou o dono chamando a rota uma vez com `curl`), um post que o painel publicou ganha, em até 6 horas, uma linha em `PostInsight` com alcance e demais números, que o dono compara com o aplicativo do Instagram. Se o token não tem a permissão de insights, a linha traz esse motivo. O teste usa o post real da história 2.1, sem criar outro.

## References

- parent — _bmad-output/initiative-painel-marketing/tickets/epic-insights/epic-insights.md, seção Requirements
- architecture — _bmad-output/arch-painel-marketing/arch-painel-marketing.md, AD-1, AD-4, AD-5
- Meta — https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights

## Notes

- Assumption: tabela `PostInsight` com `id`, `workspaceId`, `publicationId` (cascata), `collectedAt`, `ok`, `motivo`, e os seis números como inteiros anuláveis (`reach`, `saved`, `shares`, `likes`, `comments`, `totalInteractions`). Índice por `[workspaceId, publicationId, collectedAt]`.
- Assumption: uma coleta que falha também vira linha (`ok=false`), para a tela mostrar o motivo e para o job saber quando tentou. A cadência conta a última tentativa, com sucesso ou não, para não martelar a Meta com um erro fixo. Uma falha de token sem permissão se repete a cada 6 horas e mostra sempre o motivo.
- Assumption: a publicação `publicada` fechada pelo job de presas pode ter `mediaId` nulo (história 2.2). Nesse caso o painel registra a falha uma vez e não tenta de novo. Descobrir o ID de outra forma fica para depois.
- Assumption: sem `period` no pedido, porque a página da Meta diz que é sempre o total do post, e a mesma página aceita outros valores. Se a Meta recusar, o teste real mostra.
- Assumption: "pedido em lote primeiro, métrica por métrica se for recusado" cobre o relato de fórum não verificado. Uma recusa de todas as métricas vira falha com o motivo da Meta.
- Assumption: o job segue o desenho do `publicar-agendadas`: segredo por Bearer, `withKeepAlive`, só contagens na resposta (`coletadas`, `falhas`, `puladas`), no máximo 40 posts por rodada, `maxDuration` de 300 s.
- Open question (dono): o `cron` ganha a linha `0 */6 * * *` para `coletar-insights`? A receita vai em `docs/agendador-instagram.md`.
