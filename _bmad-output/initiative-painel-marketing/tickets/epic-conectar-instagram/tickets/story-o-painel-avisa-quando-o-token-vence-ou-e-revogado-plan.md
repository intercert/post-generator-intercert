---
title: 'O painel avisa quando o token vence ou é revogado'
type: feature
ticket: 'epic-conectar-instagram/2'
created: '2026-12-15'
status: built
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [self-review, mutation]
context: ['lib/publishing/account-health.ts', 'lib/publishing/instagram-meta.ts', 'lib/publishing/instagram-account.ts', 'lib/publishing/account-repo.ts', 'lib/publishing/publish.ts', 'lib/publishing/schedule.ts', 'lib/publishing/insights.ts', 'app/api/instagram/account/verificar/route.ts', 'app/instagram/InstagramConnect.tsx']
---

## Intent

**Traces:** E01-REQ-07, E01-REQ-10, E01-REQ-11, E01-REQ-12, E01-REQ-13, INV-2, INV-3, INV-5, INV-6

Quando a Meta recusa o token guardado (código 190), a conta vira `vencida` ou `revogada` com o motivo, só para o mesmo token gravado. "Conferir agora" faz a checagem na hora. Outras falhas da Meta não mudam o estado.

## Implementation Notes

- `guardProvider(provider, { accounts, workspaceId, account })` embrulha todo método do provedor: na recusa 190 chama `markRefused` e repete o erro. Ligado em `approveAndPublish` (depois do `prepare`), em `publishDue` e `closeStuck` (agendadas) e em `collectOne` (insights). Os núcleos mudaram em uma linha cada.
- `MetaRefusal` ganhou `detail` (texto da Meta sem o token). `refusalState` olha só ele: "expired" é `vencida`, o resto `revogada`. Não use a mensagem pronta do painel, que sempre diz "vencido".
- `AccountRepo.markState(workspaceId, tokenCifrado, estado, motivo)`: `updateMany` com o token cifrado no `where`, então se o dono reconectou no meio nada é marcado.
- `checkAccount` (rota `POST /api/instagram/account/verificar`, atrás do login): recusa 190 marca e devolve o estado; aceite de conta marcada a devolve a `conectada`; rede, permissão e limite sobem como erro sem mudar nada.
- Job de insights: depois da recusa, `forget` apaga a conta do cache da rodada, e os próximos posts dela leem o estado novo e falham sem chamar a Meta.
- Sem migração, sem variável de ambiente, sem pacote.

## Review Triage Log

- Autorrevisão: o cache da conta no job de insights deixava até 40 posts chamarem a Meta com o token já recusado. Corrigido com `forget` e teste.
- Mutação: sem o guarda em `publish.ts` 2 testes falham; com qualquer recusa marcando, 8 falham.
- Aceito: a regra vencida/revogada depende do texto "expired" da Meta (suposição da história). O motivo grava o texto inteiro, então o dono lê a causa de qualquer forma.
- Não feito, de propósito: e-mail ou notificação; `venceEm` e `perto_de_vencer` (história 1.3); renovar o token.

## Verification

- `npm test`: 360 testes passam (eram 327). `tsc` 0. Lint 0 erros (só o aviso antigo). `next build` compila e lista `/api/instagram/account/verificar`.
- A tela com o aviso não foi vista renderizada. A recusa 190 na Meta de verdade só se prova quando um token vencer ou for revogado.
