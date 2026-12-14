---
tracker_id: ""
type: epic
title: "O dono vê os números de cada post publicado"
parent: "initiative-painel-marketing"
covers: ["CAP-3"]
okrs: ["OKR-2"]
invariants: ["INV-2", "INV-3", "INV-5"]
sources:
  - "_bmad-output/initiative-painel-marketing/initiative-painel-marketing.md"
companions:
  - "_bmad-output/arch-painel-marketing/arch-painel-marketing.md"
after: ["epic-aprovar-e-publicar"]
refined: false
risk: medium
---

# O dono vê os números de cada post publicado

## Description

Depois de publicar, o painel coleta os insights de cada post (alcance, salvamentos e compartilhamentos) e os mostra. Uma tela deixa comparar posts e ordenar por desempenho. Este épico espera a publicação real de E02; os detalhes dos insights ainda dependem de verificação na Meta.

## Outcome

O dono vê, por post publicado, os números coletados em até 24 horas e compara os posts.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-2 | Posts publicados com insights coletados em até 24 h | 0% | 70% | 90% | 99% | Data da coleta contra data da publicação, por post; leitura semanal | a definir |

## Invariants

- **INV-2 — Segredos no servidor:** O painel shall guardar tokens do Instagram somente no servidor, e nunca enviá-los ao navegador.
- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.

## Done when

- Cada post publicado mostra seus insights em até 24 h (OKR-2 Passável).
- O botão "Atualizar insights" busca os números na hora.
- Uma falha de coleta aparece na tela, e não só no log.

## Boundaries

- Non-goal: sugestão de melhor horário (R-36), relatório mensal (R-37) e agente analista (R-27).
- Touch point: job de coleta e `JOBS_SECRET` — criados em S4 de E02; owner: epic-aprovar-e-publicar.

## References

- parent — _bmad-output/initiative-painel-marketing/initiative-painel-marketing.md, seção Capabilities
- architecture — _bmad-output/arch-painel-marketing/arch-painel-marketing.md, AD-4, AD-5

## Notes

- Open question: quais métricas de insights e qual janela mínima de coleta a Meta oferece para um post de feed (a arquitetura marca como não verificado). Verificar antes de refinar este épico.
- Parked: Requirements e histórias deste épico até a publicação real de E02 estar provada.
