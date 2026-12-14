---
tracker_id: ""
type: epic
title: "O dono conecta o Instagram ao painel"
parent: "initiative-painel-marketing"
covers: ["CAP-2"]
okrs: []
invariants: ["INV-2", "INV-3", "INV-5", "INV-6"]
sources:
  - "_bmad-output/initiative-painel-marketing/initiative-painel-marketing.md"
companions:
  - "_bmad-output/arch-painel-marketing/arch-painel-marketing.md"
after: []
refined: true
risk: high
---

# O dono conecta o Instagram ao painel

## Description

Sem a conta conectada nada publica. Este épico guarda o token da Meta cifrado, com o ID numérico da conta do Instagram, numa tela protegida pelo login, e mostra o estado da conta. O token vem do painel da Meta; ele nunca passa pelo chat nem volta ao navegador. O botão de login (OAuth) fica para depois.

## Outcome

O dono liga o Instagram da Intercert ao painel e vê o perfil conectado e o estado do token.

## OKRs

Nenhum OKR é medido neste épico; a medição de publicações fica em E02.

## Invariants

- **INV-2 — Segredos no servidor:** O painel shall guardar tokens do Instagram somente no servidor, e nunca enviá-los ao navegador.
- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.
- **INV-6 — Token vencido:** IF o token da conta Instagram vence ou é revogado, THEN o painel shall marcar a conta como desconectada e avisar a pessoa.

## Requirements

- **E01-REQ-01 — Guardar a conta:** WHEN o dono envia o token e o ID da conta, o painel shall guardar a conta da empresa atual com o token cifrado.
- **E01-REQ-02 — Token não volta:** The painel shall responder ao navegador sem o token, nem cifrado nem decifrado.
- **E01-REQ-03 — Confirmar com a Meta:** WHEN o dono envia o token e o ID, o painel shall consultar a Meta e guardar a conta só se ela confirmar o ID.
- **E01-REQ-04 — Motivo da recusa:** IF a Meta recusa o token ou o ID, THEN o painel shall mostrar o motivo da Meta e não guardar a conta.
- **E01-REQ-05 — Estado da conta:** WHEN o dono abre a tela de conexão, o painel shall mostrar o nome do perfil e o estado `conectada`, `perto_de_vencer`, `vencida` ou `revogada`.
- **E01-REQ-06 — Desconectar:** WHEN o dono pede para desconectar, o painel shall apagar o token guardado e mostrar a conta como não conectada.
- **E01-REQ-07 — Token vencido avisa:** IF a Meta recusa o token guardado por vencimento ou revogação, THEN o painel shall marcar a conta `vencida` ou `revogada` e avisar.
- **E01-REQ-08 — Renovar:** WHEN faltam 30 dias para o token vencer, o painel shall renovar o token pelo job protegido por segredo.
- **E01-REQ-09 — Sem chave, sem gravar:** IF a chave de cifra do servidor falta ou é inválida, THEN o painel shall recusar guardar o token e explicar o que falta.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | O dono conecta a conta pela tela protegida, confere o estado e desconecta | E01-REQ-01, E01-REQ-02, E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-06, E01-REQ-09 | INV-2, INV-3, INV-5 | |
| **S2** | O painel avisa e renova o token que vence | E01-REQ-07, E01-REQ-08 | INV-2, INV-6 | |

## Done when

- O dono cola o token numa tela protegida, vê `@intercertsolucoes` como `conectada` e a resposta do painel não contém o token (INV-2).
- Um token recusado pela Meta não grava nada e mostra o motivo (E01-REQ-04).
- Desconectar apaga o token do banco (E01-REQ-06), conferido por teste automático.
- Um token vencido simulado marca a conta como `vencida` e mostra o aviso (INV-6).

## Boundaries

- Non-goal: botão "Conectar com a Meta" por OAuth e várias contas por empresa. O banco já permite várias contas; a tela mostra uma.
- Non-goal: publicar e insights (E02 e E03).
- Touch point: `currentWorkspaceId()` em `lib/db.ts` — toda rota nova chama a função por pedido; owner: E06.
- Touch point: `proxy.ts` — nenhuma exceção pública neste épico; owner: epic-aprovar-e-publicar.

## References

- parent — _bmad-output/initiative-painel-marketing/initiative-painel-marketing.md, seção Capabilities
- architecture — _bmad-output/arch-painel-marketing/arch-painel-marketing.md, AD-1, AD-3, AD-4, AD-6
- record — _bmad-output/registro/diario.md, seção Teste real com a Meta

## Notes

- Assumption: a tela de conexão fica em uma página do painel atrás do login (por exemplo em Configurações). O dono pode mudar o lugar.
- Assumption: a renovação em E01-REQ-08 segue o prazo de 60 dias do token comum. O token de usuário de sistema do dono pode não vencer; S2 espera essa verificação.
- Open question: validade e renovação do token de usuário de sistema. Dono, com teste na Meta.
