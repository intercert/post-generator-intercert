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
- **E01-REQ-07 — Token recusado marca a conta:** IF a Meta recusa o token guardado, THEN o painel shall marcar a conta `vencida` ou `revogada` e gravar o motivo.
- **E01-REQ-08 — Renovar:** WHEN faltam 30 dias para o token vencer, o painel shall renovar o token pelo job protegido por segredo.
- **E01-REQ-09 — Sem chave, sem gravar:** IF a chave de cifra do servidor falta ou é inválida, THEN o painel shall recusar guardar o token e explicar o que falta.
- **E01-REQ-10 — Conferir agora:** WHEN o dono clica em "Conferir agora", o painel shall consultar a Meta com o token guardado e atualizar o estado da conta.
- **E01-REQ-11 — Só o token muda o estado:** IF a falha da Meta é de rede, de permissão ou de limite, THEN o painel shall manter o estado da conta.
- **E01-REQ-12 — Aviso na tela:** WHILE a conta está `vencida` ou `revogada`, a tela do Instagram shall mostrar o aviso, o motivo e como reconectar.
- **E01-REQ-13 — Conta aceita volta ao normal:** IF a Meta aceita o token de uma conta marcada `vencida` ou `revogada`, THEN o painel shall marcá-la `conectada` e limpar o motivo.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | O dono conecta a conta pela tela protegida, confere o estado e desconecta | E01-REQ-01, E01-REQ-02, E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-06, E01-REQ-09 | INV-2, INV-3, INV-5 | |
| **S2** | O painel avisa quando o token vence ou é revogado | E01-REQ-07, E01-REQ-10, E01-REQ-11, E01-REQ-12, E01-REQ-13 | INV-2, INV-3, INV-5, INV-6 | |
| **S3** | O painel renova o token que está perto de vencer (descartada: o token do dono nunca expira) | E01-REQ-08 | INV-2, INV-6 | |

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
- Verified (2026-12-15, páginas oficiais da Meta): o token de usuário de sistema tem dois tipos, "nunca expira" e "válido por 60 dias". O de 60 dias se renova com `GET /oauth/access_token` (`grant_type=fb_exchange_token`, `client_id`, `client_secret`, `set_token_expires_in_60_days=true`, `fb_exchange_token`); a resposta traz o novo `access_token` e `expires_in`; o token antigo funciona até o próprio vencimento; é preciso renovar dentro dos 60 dias, sem janela mínima documentada. Renovar exige o **segredo do app**, que o painel não tem hoje.
- Not verified: o valor de `expires_at` do `debug_token` para token sem vencimento; o formato do token usado para chamar o `debug_token`; o que acontece ao renovar um token "nunca expira" (risco: virar um de 60 dias). Por isso a 1.3 só renova quando o vencimento é conhecido.
- Decision: S2 (avisar e conferir) não depende do tipo de token e vai antes.
- Decision (2026-12-15): o dono gerou um token que **nunca expira**, então S3 (renovar) está descartada e o painel não precisa do ID nem do segredo do app. Um token sem vencimento ainda pode ser revogado, e isso a S2 já cobre. E01-REQ-08 fica sem construção; reabrir S3 só se o dono passar a um token de 60 dias.
