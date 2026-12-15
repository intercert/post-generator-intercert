---
id: 2
type: story
title: "O dono vê os números, compara os posts e atualiza na hora"
parent: epic-insights
covers: [E03-REQ-09, E03-REQ-10, E03-REQ-11, E03-REQ-12, E03-REQ-13]
okrs: [OKR-2]
invariants: [INV-3, INV-4, INV-5]
context: [_bmad-output/arch-painel-marketing/arch-painel-marketing.md, app/instagram/page.tsx, app/instagram/InstagramConnect.tsx, components/Sidebar.tsx, lib/publishing/schedule.ts, lib/api-client.ts, lib/keepalive.ts, lib/db.ts]
after: [1]
refined: true
hitl: true
risk: low
---

# O dono vê os números, compara os posts e atualiza na hora

## Description

Uma tela nova, `/insights`, no menu lateral. Ela lista os posts que o painel publicou, mais recentes primeiro, com os números da última coleta: alcance, salvamentos, compartilhamentos, curtidas, comentários, interações e a taxa de interação (interações ÷ alcance). Cada coluna ordena a lista. Cada linha mostra quando foi a coleta e, se a última tentativa falhou, o motivo.

O botão "Atualizar insights" coleta agora os posts da empresa do dono, sem esperar o job, e mostra o resultado, inclusive as falhas. Ele usa o mesmo núcleo da coleta da 3.1, pelo login, não pelo segredo.

Posts com menos de 48 horas levam o aviso de que os números podem mudar, porque a Meta pode demorar até esse prazo para fechá-los.

## Requirements

- **E03-REQ-09 — Ver os números:** WHEN o dono abre a tela de insights, o painel shall listar os posts publicados com os últimos números coletados e a data dessa coleta.
- **E03-REQ-10 — Comparar:** WHEN o dono escolhe uma coluna, o painel shall ordenar os posts por ela.
- **E03-REQ-11 — Atualizar na hora:** WHEN o dono clica em "Atualizar insights", o painel shall coletar agora os posts da própria empresa e mostrar o resultado, inclusive as falhas.
- **E03-REQ-12 — Só com login:** The painel shall exigir login para a tela de insights e para o botão de atualizar.
- **E03-REQ-13 — Provisório:** WHILE um post tem menos de 48 horas, o painel shall avisar que os números ainda podem mudar.

## Invariants & Boundaries

- Binding invariants: `INV-3` (a lista e o botão só tocam publicações da empresa do pedido, via `currentWorkspaceId()` a cada pedido), `INV-4` (falha de coleta aparece na linha e no resultado do botão), `INV-5` (a tela e as rotas novas ficam atrás do login; o `proxy.ts` não ganha exceção).
- Must not change: a coleta da 3.1 (o botão chama o mesmo núcleo, não o duplica); as telas de gerar, calendário e Instagram; os testes existentes continuam verdes.
- Touch point: `components/Sidebar.tsx` ganha o link "Insights".
- Resposta da tela: só números, datas, motivos e o ID da publicação; nunca o token, o JPEG nem o `JOBS_SECRET`.
- Fora desta história: gráficos, filtros por período, exportar, nota composta de desempenho, relatório (R-37), sugestão de horário (R-36).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-09 | Três posts publicados, dois com coletas | `GET /api/insights` devolve os três, cada um com a última coleta com sucesso e sua data; o sem coleta vem com "ainda não coletado" | Teste automático |
| E03-REQ-09 | Post com duas coletas | Mostra a mais recente com sucesso | Teste automático |
| E03-REQ-09 | Número nulo | A tela mostra "—", não 0 | Teste de função pura de formatação |
| E03-REQ-09 | Posts de outra empresa | Não aparecem | Teste automático |
| E03-REQ-10 | Ordenar por alcance, por salvamentos, por taxa de interação, crescente e decrescente | Ordem correta; nulos sempre no fim | Teste de função pura |
| E03-REQ-11 | Clicar em "Atualizar insights" | Os posts da empresa são coletados; a tela mostra quantos foram coletados e quais falharam, com o motivo | Teste da rota, Meta simulada |
| E03-REQ-11 | Meta fora do ar | Resultado com a falha; a lista continua com os números antigos | Teste automático |
| E03-REQ-11 | Clicar duas vezes seguidas | O segundo pedido espera ou é recusado com aviso; a Meta não é chamada em dobro para o mesmo post | Teste automático |
| E03-REQ-12 | `GET /api/insights` e `POST /api/insights/atualizar` sem login | 401; nada é lido | Teste do `proxy.ts` |
| E03-REQ-13 | Post publicado há 10 horas / há 3 dias | Aviso de "números provisórios" / sem aviso | Teste de função pura |
| INV-4 | Última tentativa de um post falhou | A linha mostra o motivo ao lado dos últimos números bons | Teste automático |

Verify: com o app no servidor, o dono abre Insights, vê o post que publicou com os números da última coleta, ordena por alcance, clica em "Atualizar insights" e a data da coleta muda. Com o token sem a permissão de insights, a linha e o resultado do botão mostram esse motivo. A tela sem login manda para o login.

## References

- parent — _bmad-output/initiative-painel-marketing/tickets/epic-insights/epic-insights.md, seção Requirements
- architecture — _bmad-output/arch-painel-marketing/arch-painel-marketing.md, AD-4, AD-5

## Notes

- Assumption: rotas `GET /api/insights` (lista) e `POST /api/insights/atualizar` (coleta na hora, com `withKeepAlive`, porque pode levar até um minuto por post). Os posts são coletados em sequência, no máximo 20 por clique.
- Assumption: "atualizar" respeita a janela de 30 dias, mas ignora o intervalo de 6 h; o intervalo mínimo entre dois cliques no mesmo post é 1 minuto, para não gastar a cota da Meta.
- Assumption: a taxa de interação é `totalInteractions ÷ reach` em porcentagem; sem alcance ou sem interações, "—".
- Assumption: a ordenação é feita no navegador, sobre a lista que a rota devolve (poucos posts por empresa).
- Assumption: a tela usa o visual das telas existentes (`app/instagram/`), sem biblioteca nova de tabela ou gráfico.
