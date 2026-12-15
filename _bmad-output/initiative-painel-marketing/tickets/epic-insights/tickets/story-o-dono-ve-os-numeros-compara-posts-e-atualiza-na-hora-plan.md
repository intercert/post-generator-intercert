---
title: 'O dono vê os números, compara os posts e atualiza na hora'
type: feature
ticket: '3.2'
created: '2026-12-15'
status: built
baseline_revision: '01f9eab04e450c6e34d9c3fe0210bbe6dec748df'
route: full
route_source: auto
risk: low
review: thorough
review_source: auto
lenses_ran: []
review_loop_iteration: 0
context: ['_bmad-output/arch-painel-marketing/arch-painel-marketing.md', 'lib/publishing/insights.ts', 'lib/publishing/insight-repo.ts', 'app/instagram/page.tsx', 'app/instagram/InstagramConnect.tsx', 'components/Sidebar.tsx', 'lib/api-client.ts', 'lib/keepalive.ts', 'lib/db.ts']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E03-REQ-09, E03-REQ-10, E03-REQ-11, E03-REQ-12, E03-REQ-13, OKR-2, INV-3, INV-4, INV-5

**Problem:** O job da 3.1 guarda os números de cada post, mas o dono só os veria no banco. Ele precisa vê-los, compará-los e buscá-los na hora, sem esperar o `cron`.

**Approach:** Tela `/insights` (link "Insights" no menu) com a lista dos posts publicados, os últimos números de cada um, a data da coleta e o motivo da última falha. Cada coluna ordena a lista. O botão "Atualizar insights" chama `POST /api/insights/atualizar`, que reaproveita o núcleo da 3.1 só para a empresa do pedido. A lista vem de `GET /api/insights`.

## Boundaries & Constraints

**Always:** INV-3: a lista e o botão só tocam publicações da empresa do pedido, com `currentWorkspaceId()` lido a cada pedido. INV-4: a falha da última tentativa aparece na linha, ao lado dos últimos números bons, e o botão mostra o resumo do que falhou. INV-5: tela e rotas atrás do login; `proxy.ts` não ganha exceção. Número ausente aparece como "—", nunca 0. A resposta de `GET /api/insights` não leva token, ID da mídia, JPEG nem `JOBS_SECRET`. O botão reaproveita o núcleo de coleta da 3.1; não o duplica.

**Never:** Não conectar ao banco do dono. Não mudar o job `coletar-insights` nem o que a 3.1 grava; nenhuma migração nova. Não criar gráficos, filtros por período, exportação, nota composta de desempenho nem miniatura de imagem. Não instalar pacote (sem biblioteca de tabela ou de gráfico). Não fazer push.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E03-REQ-09 | Listar | Três posts publicados, dois com coleta | `GET /api/insights` devolve os três, mais recentes primeiro; cada um com a última coleta com sucesso e a data dela; o sem coleta vem sem números | Sem erro |
| E03-REQ-09 | Duas coletas | Post com duas coletas com sucesso | Mostra a mais recente | Sem erro |
| E03-REQ-09 | Outra empresa | Publicações de outra empresa | Não aparecem | Sem erro |
| E03-REQ-09 | Nulo | Número nulo | A tela mostra "—", não 0; zero verdadeiro mostra 0 | Sem erro |
| E03-REQ-09 | Sem posts | Nenhuma publicação `publicada` | Aviso "Nenhum post publicado pelo painel ainda" | Sem erro |
| E03-REQ-10 | Ordenar | Alcance, salvamentos, compartilhamentos, curtidas, comentários, interações, taxa e data; crescente e decrescente | Ordem correta; posts sem número sempre no fim | Sem erro |
| E03-REQ-10 | Taxa | Interações ÷ alcance, em % com uma casa | "—" quando falta um dos dois ou o alcance é 0 | Sem erro |
| E03-REQ-11 | Atualizar | Clique no botão | Coleta os posts da empresa na janela de 30 dias, ignorando a cadência de 6 h; devolve as contagens; a tela recarrega a lista | Falhas aparecem na linha e no resumo |
| E03-REQ-11 | Meta fora do ar | Meta recusa ou não responde | Linha da falha com o motivo; os números antigos continuam | Motivo gravado (INV-4) |
| E03-REQ-11 | Dois cliques | Segundo pedido menos de 1 minuto depois | Posts já tentados há menos de 1 minuto são pulados; a Meta não é chamada em dobro | Resumo diz quantos foram pulados |
| E03-REQ-11 | Limite | Mais de 20 posts devidos | Coleta 20, os mais antigos sem tentativa primeiro; o resto fica para o próximo clique | Resumo diz quantos ficaram |
| E03-REQ-12 | Login | `GET /api/insights`, `POST /api/insights/atualizar` e `/insights` sem login | 401 ou redirecionamento; nada é lido | Sem erro |
| E03-REQ-13 | Provisório | Post publicado há menos de 48 h / há 3 dias | Marca "provisório" com a explicação / sem marca | Sem erro |
| INV-4 | Falha | Última tentativa falhou, havia coleta boa antes | A linha mostra os números bons com a data e, abaixo, o motivo da falha | Sem erro |
| INV-2 | Vazamento | Respostas e logs de listar e atualizar | Sem token, segredo nem ID da mídia | Sem erro |

</frozen-after-approval>

## Code Map

- `lib/publishing/insights.ts` -- `runInsightsJob` ganha opções (`workspaceId`, `force`, `max`) para o botão; `InsightRepo.candidates` aceita filtro por empresa.
- `lib/publishing/insight-repo.ts` -- filtro por empresa em `candidates`; nova leitura da lista (`listForWorkspace`) com a última coleta com sucesso e a última tentativa por post.
- `lib/publishing/insights-view.ts` (novo, sem imports de servidor) -- tipo `InsightPostView`, ordenação, taxa de interação, `isProvisional`, formatação ("—").
- `app/api/insights/route.ts` (novo) -- `GET` lista; `app/api/insights/atualizar/route.ts` (novo) -- `POST` coleta na hora com `withKeepAlive`.
- `app/insights/page.tsx` e `app/insights/InsightsTable.tsx` (novos) -- tela, tabela ordenável, botão.
- `components/Sidebar.tsx` -- link "Insights".
- `AGENTS.md`, diário, funcionalidades (R-11, R-12, R-13).

## Tasks & Acceptance

**Execution:**
- [ ] `lib/publishing/insights.ts` e `insight-repo.ts` -- núcleo reaproveitado pelo botão, filtro por empresa, leitura da lista -- E03-REQ-09, 11
- [ ] `lib/publishing/insights-view.ts` -- ordenar, taxa, provisório, formatar -- E03-REQ-09, 10, 13
- [ ] `app/api/insights/route.ts` e `atualizar/route.ts` -- listar e coletar na hora -- E03-REQ-09, 11, 12
- [ ] `app/insights/` e `components/Sidebar.tsx` -- tela, tabela, botão, menu -- E03-REQ-09 a 13
- [ ] testes do núcleo (modo botão), da vista, das duas rotas e do `proxy.ts`
- [ ] `AGENTS.md`, diário, funcionalidades

**Acceptance Criteria:**
- E03-REQ-12: `GET /api/insights`, `POST /api/insights/atualizar` e `/insights` sem login não leem nada, provado por teste do `proxy.ts`.
- E03-REQ-04 (da 3.1) continua valendo: nulo aparece como "—" e zero como 0, provado por teste da formatação.
- Os 278 testes existentes continuam verdes; `npm run typecheck` e `npm run lint` com código 0 (só o aviso antigo); `next build` compila e lista `/insights`, `/api/insights` e `/api/insights/atualizar`.

## Implementation Notes

- Feito na ordem do plano, sem subagentes. Arquivos novos: `lib/publishing/insights-view.ts`, `app/api/insights/route.ts`, `app/api/insights/atualizar/route.ts`, `app/insights/page.tsx`, `app/insights/InsightsTable.tsx` e os testes. Mudaram: `insights.ts` (opções `workspaceId`, `force`, `max`; `listInsights`), `insight-repo.ts` (filtro por empresa e `list`), `components/Sidebar.tsx`, `app/globals.css`, `AGENTS.md`.
- A última coleta com sucesso sai de uma segunda consulta (`distinct` por publicação) porque o Prisma não permite a mesma relação duas vezes num `select`. Fica em no máximo 100 posts.
- O resumo do botão reaproveita as contagens do job (`coletadas`, `falhas`, `puladas`, `adiadas`); o detalhe de cada falha aparece na linha do post, não na resposta.
- Não foi possível ver a tela renderizada (exige login e banco do dono). Cobertos por teste: a lista, o botão, as regras de ordenar e mostrar; fica sem teste o componente em si, como as demais telas do projeto.

## Plan Change Log

## Review Triage Log

Revisão feita pelo próprio construtor, sobre o diff inteiro (sem revisores independentes). Contagem: 0 alta, 1 média, 1 baixa.

| Veredito | Rota | Evidência e ação |
|---|---|---|
| média, confirmada | patch (já no código) | O aviso de falha estava numa célula de tabela com `role="alert"`, o que troca a semântica da célula para leitores de tela. Tirei o papel; o texto continua visível na linha, abaixo do post. |
| baixa, aceita | sem ação | `distinct` do Prisma pode ler várias linhas de coleta de cada post antes de ficar com a mais recente (até uns 120 por post em 30 dias, 100 posts). Poucos milhares de linhas pequenas; revisitar se a tabela crescer. |
| ok | sem ação | Matriz do plano: todas as linhas têm teste que rodou (vista, núcleo no modo botão, lista, duas rotas e `proxy.ts`). INV-3: o botão passa `workspaceId`, e o teste prova que a outra empresa não é lida. INV-2: a resposta e a lista não levam token nem ID da mídia. |

## Design Notes

- Botão: usa a mesma coleta da 3.1 em modo "agora": ignora a cadência de 6 h, mas respeita a janela de 30 dias, não tenta de novo um post tentado há menos de 1 minuto, e coleta no máximo 20 por clique (os sem tentativa primeiro, depois os de tentativa mais antiga). Só toca a empresa do pedido.
- A lista traz no máximo 100 posts (os mais recentes), cada um com `publicationId`, `date`, `slot`, `publishedAt`, um trecho da legenda (até 120 caracteres), a última coleta com sucesso (`collectedAt`, números, aviso) e a última tentativa (`collectedAt`, `ok`, `motivo`). A ordenação é no navegador.
- Taxa de interação: `total_interactions ÷ reach`, em porcentagem com uma casa; sem um dos dois ou com alcance 0, "—".
- Provisório: menos de 48 horas desde `publishedAt`, contado com a hora em que a lista foi carregada (não com `Date.now()` no render, que o lint recusa).
- A tela segue o visual de `app/instagram/` (classes existentes de `globals.css`); tabela com cabeçalhos que são botões, `aria-sort` e rolagem horizontal em tela estreita.

## Verification

**Commands:**
- `npm test` -- expected: todos passam, os 278 atuais mais os novos
- `npm run typecheck` -- expected: código 0
- `npm run lint` -- expected: código 0, só o aviso antigo
- `npx next build` -- expected: compila, com `/insights`, `/api/insights` e `/api/insights/atualizar` na lista

**Manual checks (if no CLI):**
- A cargo do dono, com o app no servidor, a migração `insights` aplicada e ao menos um post publicado: abrir Insights, ver o post com os números, ordenar por alcance, clicar em "Atualizar insights" e ver a data da coleta mudar. Com o token sem a permissão de insights, a linha e o resumo mostram esse motivo. Sem login, a tela manda para o login.
