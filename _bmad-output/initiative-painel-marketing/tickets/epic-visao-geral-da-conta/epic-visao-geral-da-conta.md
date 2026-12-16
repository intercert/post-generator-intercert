---
tracker_id: ""
type: epic
title: "O dono vê como está a conta do Instagram"
parent: "initiative-painel-marketing"
covers: ["CAP-6"]
okrs: []
invariants: ["INV-2", "INV-3", "INV-5", "INV-6"]
sources:
  - "_bmad-output/initiative-painel-marketing/initiative-painel-marketing.md"
companions:
  - "_bmad-output/arch-painel-marketing/arch-painel-marketing.md"
after: ["epic-conectar-instagram"]
refined: true
risk: medium
---

# O dono vê como está a conta do Instagram

## Description

Hoje o painel só mostra os números dos posts publicados por ele. Este épico acrescenta a conta inteira: alcance, visualizações, interações, seguidores, quem seguiu e deixou de seguir, toques no perfil, o público por idade, cidade, país e gênero, e os horários em que os seguidores estão online. Um job coleta e guarda tudo todos os dias, e uma tela nova mostra o período escolhido contra o período anterior.

A conta `@intercertsolucoes` tem mais de 4.500 seguidores (dono, 2026-12-16), então os mínimos de 100 seguidores da Meta não valem aqui. A coleta reaproveita o provedor da Meta, o token cifrado, o `guardProvider` e o `JOBS_SECRET`. A tela depende do novo sistema visual do épico `epic-nova-interface`.

## Outcome

O dono abre uma tela e vê como a conta evolui por período, quem é o público e quando ele está online, sem sair do painel.

## OKRs

Nenhum OKR do PRD cobre este épico. Veja a pergunta aberta em Notes.

## Invariants

- **INV-2 — Segredos no servidor:** O painel shall guardar tokens do Instagram somente no servidor, e nunca enviá-los ao navegador.
- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.
- **INV-6 — Token vencido:** IF o token da conta Instagram vence ou é revogado, THEN o painel shall marcar a conta como desconectada e avisar a pessoa.

## Requirements

- **E09-REQ-01 — Alcance e visualizações:** WHEN o job diário roda, o painel shall gravar o alcance, as visualizações e as contas engajadas do dia de cada conta conectada.
- **E09-REQ-02 — Interações:** WHEN o job diário roda, o painel shall gravar interações totais, curtidas, comentários, salvamentos, compartilhamentos e reposts do dia.
- **E09-REQ-03 — Divisões:** WHEN a Meta divide uma métrica por tipo de conteúdo ou por seguidor, o painel shall gravar também essa divisão.
- **E09-REQ-04 — Toques no perfil:** WHEN o job diário roda, o painel shall gravar os toques no perfil por botão: ligar, e-mail, endereço, texto e reserva.
- **E09-REQ-05 — Seguidores:** WHEN o job diário roda, o painel shall gravar o total de seguidores e quantos seguiram e deixaram de seguir no dia.
- **E09-REQ-06 — Histórico:** O painel shall gravar cada coleta como linha nova, com a data da coleta, e nunca alterar uma linha antiga.
- **E09-REQ-07 — Sem dado:** IF a Meta devolve vazio para uma métrica, THEN o painel shall gravar "sem dado" e nunca o valor zero.
- **E09-REQ-08 — Provisório:** WHEN o dia coletado tem menos de 48 horas, o painel shall marcar os números desse dia como provisórios.
- **E09-REQ-09 — Métrica recusada:** IF a Meta recusa só uma métrica, THEN o painel shall gravar as demais e registrar o motivo da recusada.
- **E09-REQ-10 — Token recusado:** IF a Meta recusa o token na coleta, THEN o painel shall marcar a conta e parar a coleta daquela conta.
- **E09-REQ-11 — Público:** WHEN o job semanal roda, o painel shall gravar a demografia dos seguidores por idade, cidade, país e gênero.
- **E09-REQ-12 — Público engajado:** WHEN o job semanal roda, o painel shall gravar a demografia do público engajado do último mês.
- **E09-REQ-13 — Melhores horários:** WHEN o job semanal roda, o painel shall gravar os horários em que os seguidores estiveram online nos últimos 30 dias.
- **E09-REQ-14 — Tela da conta:** WHEN o dono abre a visão geral, o painel shall mostrar os números do período escolhido e a diferença para o período anterior.
- **E09-REQ-15 — Tela do público:** WHEN o dono abre o público, o painel shall mostrar idade, cidade, país, gênero e os melhores horários.
- **E09-REQ-16 — Atualizar agora:** WHEN o dono pede para atualizar, o painel shall coletar a conta na hora e mostrar a data da última coleta.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **9.1** | O painel coleta e guarda os números da conta todo dia | E09-REQ-01 a E09-REQ-10 | INV-2, INV-3, INV-6 | — |
| **9.2** | O painel guarda o público e os melhores horários toda semana | E09-REQ-11 a E09-REQ-13 | INV-2, INV-3, INV-6 | — |
| **9.3** | O dono vê a visão geral e o público na tela nova | E09-REQ-14 a E09-REQ-16 | INV-3, INV-5 | — |

## Done when

- Depois de uma coleta, a tela mostra alcance, seguidores e toques no perfil da conta real, e o dono confere com o app do Instagram.
- A coleta de um dia sem dado na Meta aparece como "sem dado", e não como zero.
- Nenhuma resposta do painel ao navegador contém o token (INV-2), provado por teste automático.
- `npm test`, `npm run typecheck` e `npm run lint` terminam com código 0.

## Boundaries

- Non-goal: posts, reels e stories um a um. Fica no épico `epic-todos-os-posts-e-stories`.
- Non-goal: relatórios comparativos e melhores horários para publicar. Ficam em `epic-relatorios-do-painel`, que lê o histórico daqui.
- Touch point: `lib/publishing/instagram-meta.ts` (`call`, `readMetrics`, `MetaRefusal`) e `lib/publishing/account-health.ts` (`guardProvider`) — a coleta usa os dois; owner: este épico.
- Touch point: `app/api/jobs/` e o cron do servidor — entram um job diário e um semanal; owner: este épico.
- Touch point: `components/Sidebar.tsx` — entra um item de menu; owner: `epic-nova-interface`.

## References

- parent — _bmad-output/initiative-painel-marketing/initiative-painel-marketing.md, seção Capabilities
- architecture — _bmad-output/arch-painel-marketing/arch-painel-marketing.md (AD-5, AD-6)
- meta — https://developers.facebook.com/documentation/instagram-platform/api-reference/instagram-user/insights (métricas de conta, lida em 2026-12-16)

## Notes

- Decision: 2026-12-16, só a história de tela espera o sistema visual novo (pergunta pendente na entrada). As histórias de coleta não dependem dele.
- Decision: 2026-12-16, o dono quer todas as informações e funcionalidades que a API permitir e confirmou mais de 4.500 seguidores na conta.
- Assumption: o job de conta roda uma vez por dia e o de público uma vez por semana. Sem resposta do dono.
- Assumption: a conta fica em fuso de São Paulo; o "dia" da métrica é o da Meta. Não verificado.
- Source conflict: a doc da Meta chama `follower_count` de "novos seguidores por dia" numa página e de "total de seguidores" em outra. A história 9.1 confirma na conta real qual métrica entrega o total e grava só a confirmada.
- Source conflict: a doc recomenda `viewers` no lugar de `reach`, e as duas aparecem como estimadas. A história 9.1 grava as duas e a tela mostra a que a Meta devolver.
- Unknown: o token do dono precisa de `pages_read_engagement` além de `instagram_basic` e `instagram_manage_insights`? A doc lista as três para o login do Facebook e duas para o token de usuário de sistema. Só o teste real responde; se faltar, o dono ajusta o token.
- Open question: o dono quer meta (OKR) para este épico, por exemplo "conta coletada todo dia"? Dono.
- Open question: Winston (arquitetura, `arch-epic`) deve desenhar as tabelas novas da conta antes da 9.1? Recomendado, em conversa nova. Se o dono dispensar, a 9.1 as define no plano.
