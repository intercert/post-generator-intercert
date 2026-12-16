---
tracker_id: ""
type: epic
title: "O dono compara posts e períodos e descobre o que funciona"
parent: "initiative-painel-marketing"
covers: ["CAP-6"]
okrs: []
invariants: ["INV-3", "INV-5"]
sources:
  - "_bmad-output/initiative-painel-marketing/initiative-painel-marketing.md"
companions: []
after: ["epic-visao-geral-da-conta", "epic-todos-os-posts-e-stories", "epic-nova-interface"]
refined: false
risk: low
---

# O dono compara posts e períodos e descobre o que funciona

## Description

Com o histórico da conta e dos posts guardado pelos dois épicos de dados, o painel passa a responder perguntas: qual tipo de post rende mais, em que dia e hora os posts vão melhor, como o mês de agora se compara ao anterior. Os relatórios são trabalho do painel sobre os dados guardados, sem nova chamada à Meta.

## Outcome

O dono compara posts, formatos e períodos e vê em que horários publicar, com base nos números reais da conta.

## OKRs

Nenhum OKR do PRD cobre este épico.

## Invariants

- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.

## Done when

- O dono compara dois períodos e vê a diferença em alcance, interações e seguidores.
- O dono vê os melhores horários e dias, calculados dos posts reais.
- `npm test`, `npm run typecheck` e `npm run lint` terminam com código 0.

## Boundaries

- Non-goal: nova coleta na Meta. Os relatórios leem só o histórico dos épicos de dados.
- Non-goal: sugestão automática do que postar. Isso é da equipe de agentes (E05 do PRD).

## References

- parent — _bmad-output/initiative-painel-marketing/initiative-painel-marketing.md, seção Capabilities

## Notes

- Open question: quais relatórios o dono quer ver primeiro, e em que formato (tela, PDF, e-mail semanal)? Dono. Product discovery para o John ou a Sally antes de refinar.
- Parked: as regras do que conta como "melhor horário" (por alcance, por interações ou por seguidores ganhos) ficam para o refinamento.
