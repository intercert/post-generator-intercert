---
tracker_id: ""
type: epic
title: "O dono compara posts e períodos e descobre o que funciona"
parent: "initiative-painel-marketing"
covers: ["CAP-6"]
okrs: []
invariants: ["INV-2", "INV-3", "INV-5"]
sources:
  - "_bmad-output/initiative-painel-marketing/initiative-painel-marketing.md"
companions: []
after: ["epic-visao-geral-da-conta", "epic-todos-os-posts-e-stories", "epic-nova-interface"]
refined: true
risk: low
---

# O dono compara posts e períodos e descobre o que funciona

## Description

Com o histórico da conta e dos posts guardado pelos dois épicos de dados, o painel passa a responder perguntas: qual tipo de post rende mais, em que horário os seguidores estão online, como o mês de agora se compara ao anterior. Os relatórios são trabalho do painel sobre os dados guardados, sem nova chamada à Meta.

Há três relatórios: o mensal (um mês fechado), o semanal (sete dias fechados) e o de campanha (de uma data a outra, escolhidas pelo dono). Cada um é calculado na hora, a cada pedido, lendo as tabelas já coletadas; não existe tabela nova de relatório. O dono abre o relatório numa página feita para "Imprimir / salvar em PDF" do navegador e baixa os mesmos dados em CSV.

## Outcome

O dono compara posts, formatos e períodos e vê em que horários publicar, com base nos números reais da conta.

## OKRs

Nenhum OKR do PRD cobre este épico.

## Invariants

- **INV-2 — Segredos no servidor:** O painel shall guardar tokens do Instagram somente no servidor, e nunca enviá-los ao navegador.
- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.

## Requirements

- **E14-REQ-01 — Lista:** WHEN o dono abre Relatórios com o exemplo desligado, o painel shall listar os três últimos meses fechados e as quatro últimas semanas.
- **E14-REQ-02 — Mensal:** WHEN o dono pede um relatório mensal, o painel shall calcular os números do mês fechado, do primeiro ao último dia.
- **E14-REQ-03 — Semanal:** WHEN o dono pede um relatório semanal, o painel shall calcular os números dos sete últimos dias fechados.
- **E14-REQ-04 — Campanha:** WHEN o dono informa data inicial e final, o painel shall calcular esse intervalo, até ontem e no máximo 366 dias.
- **E14-REQ-05 — Dia sem dado:** IF um dia do período não tem número da Meta, THEN o painel shall tratá-lo como "sem dado", nunca como zero nem como queda.
- **E14-REQ-06 — Período vazio:** IF nenhum dia coletado nem post cai no período, THEN o painel shall mostrar "Sem dados neste período".
- **E14-REQ-07 — Indicadores:** O painel shall mostrar, em cada relatório, o alcance total, as interações e os seguidores ganhos do período.
- **E14-REQ-08 — Comparação:** O painel shall comparar cada indicador com o período anterior de mesmo tamanho, usando só os dias com dado nos dois períodos.
- **E14-REQ-09 — Melhor post:** O painel shall mostrar o post publicado no período com o maior alcance.
- **E14-REQ-10 — Por tipo:** O painel shall contar as publicações do período por tipo: reel, feed e carrossel.
- **E14-REQ-11 — Horários:** WHERE há leitura do público, o painel shall mostrar a faixa de duas horas com mais seguidores online e o dia de pico.
- **E14-REQ-12 — Calculado na hora:** O painel shall calcular cada relatório a cada pedido, sem nova chamada à Meta e sem tabela de relatório.
- **E14-REQ-13 — Imprimir:** WHEN o dono abre um relatório, o painel shall mostrar uma página própria para imprimir ou salvar em PDF pelo navegador.
- **E14-REQ-14 — CSV:** WHEN o dono pede o CSV, o painel shall baixar os mesmos dados, com ponto e vírgula, BOM UTF-8 e vazio onde não há dado.
- **E14-REQ-15 — Pedido inválido:** IF o tipo ou as datas do pedido são inválidos, THEN o painel shall recusar com a mensagem do erro em português.
- **E14-REQ-16 — Sem token:** O painel shall responder, em relatório e CSV, só o nome da conta e os números, nunca o token.
- **E14-REQ-17 — Carregando:** WHILE o relatório carrega, o painel shall mostrar o esqueleto da página.
- **E14-REQ-18 — Erro:** IF o relatório falha, THEN o painel shall mostrar o erro com o botão "Tentar de novo".
- **E14-REQ-19 — Exemplo:** WHILE o modo de exemplo está ligado, o painel shall mostrar os relatórios de exemplo da tela.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **14.1** | O dono abre, imprime e baixa em CSV os relatórios mensal, semanal e de campanha, calculados dos números já coletados | E14-REQ-01 a E14-REQ-19 | INV-2, INV-3, INV-5 | — |

## Done when

- O dono compara um mês, uma semana ou uma campanha com o período anterior e vê a diferença em alcance, interações e seguidores.
- O dono vê, no relatório, em que horários os seguidores estão online, calculado da leitura semanal do público.
- Um dia sem dado da Meta aparece como "sem dado" no relatório e no CSV, nunca como zero.
- Nenhuma resposta de relatório ou CSV contém o token (INV-2), provado por teste automático.
- `npm test`, `npm run typecheck` e `npm run lint` terminam com código 0.

## Boundaries

- Non-goal: nova coleta na Meta. Os relatórios leem só o histórico dos épicos de dados.
- Non-goal: sugestão automática do que postar. Isso é da equipe de agentes (E05 do PRD).
- Non-goal: biblioteca de PDF. O PDF sai do "Imprimir / salvar em PDF" do navegador, com `@media print`.
- Non-goal: relatório por e-mail e relatório agendado (R-37). Ficam para depois, pois pedem envio e agenda.
- Touch point: `app/relatorios/ReportsView.tsx` — o exemplo (`lib/mock/painel.ts`) continua como está e o real entra ao lado; owner: este épico.

## References

- parent — _bmad-output/initiative-painel-marketing/initiative-painel-marketing.md, seção Capabilities

## Notes

- Decision: 2026-12-16, três relatórios (mensal, semanal, de campanha), em tela, página de impressão (PDF pelo navegador) e CSV. Sem pergunta ao dono: foi a tarefa dada pela sessão que o coordena.
- Assumption: o relatório é calculado a cada pedido sobre `AccountInsightDaily`, `InstagramMedia` e `MediaInsight`, sem tabela nova. Se o cálculo ficar lento com anos de histórico, a saída é uma tabela de relatório pronto (migração); por ora não.
- Assumption: o mensal é um mês de calendário fechado; o semanal, os sete dias que terminam ontem (e os sete antes, para a lista de semanas); a campanha vai até ontem e tem no máximo 366 dias. O dia de hoje nunca entra, e o dia é o de São Paulo.
- Assumption: o "período anterior" é o intervalo de mesmo tamanho que termina na véspera do início (para um mês de 31 dias, os 31 dias antes, não o mês civil anterior).
- Assumption: "alcance total" é a soma do alcance diário da conta, como na Visão geral; a Meta não soma pessoas únicas entre dias, então o total pode contar a mesma pessoa mais de uma vez.
- Assumption: a variação percentual usa só os dias com dado nos dois períodos (como `compareAligned` da Visão geral), para um dia que faltou não parecer queda; o total e o "com dado em X de Y dias" aparecem ao lado.
- Assumption: "seguidores ganhos" é o último menos o primeiro dia com o total de seguidores. Como a coleta só grava o total no dia mais recente e a leitura traz a última linha de cada dia, quase sempre sobra um dia só; nesse caso o painel soma os seguidores novos de cada dia e diz qual regra usou (`fonte`).
- Assumption: "melhor post" é o de maior alcance (alcance maior que zero; empate, o mais recente) entre os publicados no período. O painel guarda os 200 posts mais recentes; se a lista está cheia e o início do período ficou fora dela, o relatório avisa que a contagem pode estar incompleta.
- Assumption: "melhores horários" saem da leitura mais recente de seguidores online (não do período do relatório). Horário pelo alcance dos próprios posts fica para depois.
- Assumption: publicações do período anterior só aparecem quando há algum dado do período anterior; senão ficam "sem dado" e não zero.
- Parked: melhor dia e hora de publicar calculados dos posts reais (por alcance, por interações ou por seguidores ganhos). Precisa de posts suficientes por faixa; o dono decide a regra depois de ver os relatórios.
- Parked: comparar formatos (reel contra feed contra carrossel) com média por tipo; o relatório hoje só conta as publicações por tipo.
- Open question: o dono quer o relatório por e-mail toda semana ou todo mês (R-37)? Dono. Exige envio de e-mail e um job.
- Open question: a lista de 200 posts basta para campanhas antigas? Se o dono quiser relatórios de anos atrás, é preciso ler as mídias por intervalo de datas; ainda sem tabela nova. Dono.
- Open question: o dono quer meta (OKR) para este épico, por exemplo "relatório do mês aberto toda virada de mês"? Dono.
