---
id: 1
type: story
title: "O dono conecta o Instagram e vê o estado da conta"
parent: epic-conectar-instagram
covers: [E01-REQ-01, E01-REQ-02, E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-06, E01-REQ-09]
okrs: []
invariants: [INV-2, INV-3, INV-5]
context: [_bmad-output/arch-painel-marketing/arch-painel-marketing.md, prisma/schema.prisma, lib/db.ts, proxy.ts]
after: []
refined: false
hitl: true
risk: high
---

# O dono conecta o Instagram e vê o estado da conta

## Description

O dono cola o token da Meta e o ID da conta numa tela protegida, o painel confere com a Meta, guarda o token cifrado e mostra o estado. O dono também pode desconectar. O dono gera o token no painel da Meta (nunca no chat) e define a chave de cifra `TOKEN_ENCRYPTION_KEY` no servidor.

## Requirements

- **E01-REQ-01 — Guardar a conta:** WHEN o dono envia o token e o ID da conta, o painel shall guardar a conta da empresa atual com o token cifrado.
- **E01-REQ-02 — Token não volta:** The painel shall responder ao navegador sem o token, nem cifrado nem decifrado.
- **E01-REQ-03 — Confirmar com a Meta:** WHEN o dono envia o token e o ID, o painel shall consultar a Meta e guardar a conta só se ela confirmar o ID.
- **E01-REQ-04 — Motivo da recusa:** IF a Meta recusa o token ou o ID, THEN o painel shall mostrar o motivo da Meta e não guardar a conta.
- **E01-REQ-05 — Estado da conta:** WHEN o dono abre a tela de conexão, o painel shall mostrar o nome do perfil e o estado da conta.
- **E01-REQ-06 — Desconectar:** WHEN o dono pede para desconectar, o painel shall apagar o token guardado e mostrar a conta como não conectada.
- **E01-REQ-09 — Sem chave, sem gravar:** IF `TOKEN_ENCRYPTION_KEY` falta ou é inválida, THEN o painel shall recusar guardar o token e explicar o que falta.

## Invariants & Boundaries

- Binding invariants: `INV-2` (segredos no servidor), `INV-3` (uma empresa por pedido), `INV-5` (login em tudo)
- Must not change: o formato do JSON de `/api/generate` e `/api/og`; a rota `app/api/posts/[date]/image` continua atrás do login; os 118 testes continuam verdes.
- Must not change: `currentWorkspaceId()` em `lib/db.ts` — esta história só chama a função por pedido, sem guardar o id em variável de módulo.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-01 | Token e ID válidos, Meta simulada confirma | Linha criada em `InstagramAccount` com o `workspaceId` atual e o token diferente do texto enviado | Teste automático com a Meta simulada e banco simulado |
| E01-REQ-02 | Qualquer resposta de rota da conta | O corpo JSON não contém o token enviado nem o cifrado | Teste automático varre o corpo |
| E01-REQ-03 | Meta devolve outro ID | Nada gravado | Teste automático |
| E01-REQ-04 | Meta recusa o token (erro 190) | Resposta com o motivo; nenhuma linha criada | Teste automático |
| E01-REQ-05 | Conta conectada | Resposta traz perfil e estado, sem token | Teste automático |
| E01-REQ-06 | Pedido de desconectar | Token apagado da linha; estado não conectada | Teste automático |
| E01-REQ-09 | `TOKEN_ENCRYPTION_KEY` ausente | Pedido recusado com mensagem; nada gravado | Teste automático |
| INV-5 | Pedido sem login às rotas novas | Redirecionado ou recusado | Teste do `proxy.ts` |

Verify: O dono abre a tela de conexão no painel, cola o token e o ID gerados na Meta, vê `@intercertsolucoes` como conectada, e a aba de rede do navegador não mostra o token em nenhuma resposta; desconectar apaga o token do banco.

## References

- parent — _bmad-output/initiative-painel-marketing/tickets/epic-conectar-instagram/epic-conectar-instagram.md, seção Requirements
- architecture — _bmad-output/arch-painel-marketing/arch-painel-marketing.md, AD-1, AD-3, AD-4, AD-6
- record — _bmad-output/registro/diario.md, seção Teste real com a Meta

## Notes

- Assumption: a tela de conexão fica numa página nova atrás do login. A chave de cifra tem 32 bytes em base64 e é gerada pelo dono.
- Assumption: nome do perfil vem da Meta (`username`) no momento da conexão e fica guardado na conta.
- Assumption: o estado `perto_de_vencer` e a renovação só entram em S2, depois da verificação do prazo do token.
- Open question: o dono define `TOKEN_ENCRYPTION_KEY` no servidor e localmente, sem a colocar no chat. Dono.
