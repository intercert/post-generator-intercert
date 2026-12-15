---
id: 2
type: story
title: "O painel avisa quando o token vence ou é revogado"
parent: epic-conectar-instagram
covers: [E01-REQ-07, E01-REQ-10, E01-REQ-11, E01-REQ-12, E01-REQ-13]
okrs: []
invariants: [INV-2, INV-3, INV-5, INV-6]
context: [lib/publishing/instagram-account.ts, lib/publishing/account-repo.ts, lib/publishing/instagram-meta.ts, lib/publishing/types.ts, lib/publishing/publish.ts, lib/publishing/schedule.ts, lib/publishing/insights.ts, app/instagram/InstagramConnect.tsx, app/api/instagram/account/route.ts, lib/db.ts]
after: [1]
refined: true
hitl: true
risk: medium
---

# O painel avisa quando o token vence ou é revogado

## Description

Hoje o estado da conta existe (`vencida` e `revogada`), publicar, agendar e coletar números já recusam uma conta nesses estados, mas **nada a marca assim**. Se a Meta recusa o token, o dono vê só o erro solto da publicação e a conta continua `conectada` na tela. Esta história fecha essa lacuna (INV-6).

Quando a Meta recusa o token guardado, em qualquer uso (publicar, o job das agendadas, a coleta de números), o painel marca a conta como `vencida` ou `revogada`, grava o motivo e a tela do Instagram mostra o aviso com o caminho para reconectar. Um botão "Conferir agora" faz a mesma checagem na hora, sem publicar nada.

A renovação do token (E01-REQ-08) sai daqui e vira a história 1.3, porque depende do tipo de token que o dono gerou e de um segredo novo do app. Esta história não exige nada novo do dono: nem variável de ambiente, nem migração, nem pacote.

## Requirements

- **E01-REQ-07 — Token recusado marca a conta:** IF a Meta recusa o token guardado, THEN o painel shall marcar a conta `vencida` ou `revogada` e gravar o motivo.
- **E01-REQ-10 — Conferir agora:** WHEN o dono clica em "Conferir agora", o painel shall consultar a Meta com o token guardado e atualizar o estado da conta.
- **E01-REQ-11 — Só o token muda o estado:** IF a falha da Meta é de rede, de permissão ou de limite, THEN o painel shall manter o estado da conta.
- **E01-REQ-12 — Aviso na tela:** WHILE a conta está `vencida` ou `revogada`, a tela do Instagram shall mostrar o aviso, o motivo e como reconectar.
- **E01-REQ-13 — Conta aceita volta ao normal:** IF a Meta aceita o token de uma conta marcada `vencida` ou `revogada`, THEN o painel shall marcá-la `conectada` e limpar o motivo.

## Invariants & Boundaries

- Binding invariants: `INV-6` (token vencido ou revogado marca a conta e avisa), `INV-2` (nada novo devolve o token, cifrado ou não, nem o grava em log ou no motivo), `INV-3` (a marca vale só para a conta da empresa do pedido ou da linha), `INV-5` (a rota nova fica atrás do login).
- Must not change: conectar, desconectar e o formato de `AccountView`; o contrato do `PublishingProvider` para publicar e coletar; os testes existentes continuam verdes.
- Marcar só vale para o **mesmo token que falhou**: se o dono reconectou enquanto uma publicação rodava, a marca não cai sobre o token novo.
- Só a recusa do token (código 190 da Meta) muda o estado. Falta de permissão (10, 200, 102), limite, rede e resposta ilegível não mudam.
- Sem migração: `estado` e `motivo` já existem em `InstagramAccount`. Sem variável de ambiente nova, sem pacote novo.
- Fora desta história: renovar o token, ler a data de vencimento (`venceEm`) e o estado `perto_de_vencer` (história 1.3); aviso por e-mail ou mensagem; botão de login da Meta (OAuth).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-07 | Meta simulada recusa o token (190, "expired") ao publicar | Conta `vencida`, motivo com o texto da Meta, publicação falhou com o motivo | Teste de `publish.test.ts` com repositório em memória |
| E01-REQ-07 | Mesma recusa, sem "expired" no texto (revogado) | Conta `revogada` | Teste da regra de classificação |
| E01-REQ-07 | Recusa 190 no job das agendadas e na coleta de números | Conta marcada nos dois caminhos | Testes de `schedule.test.ts` e `insights.test.ts` |
| E01-REQ-07 | Recusa 190 de um token que já foi trocado por reconexão | A conta nova continua `conectada` | Teste do repositório em memória (marca só o mesmo token) |
| E01-REQ-10 | Clicar em "Conferir agora" com token recusado | Resposta com a conta `vencida` e o motivo; nada publicado | Teste da rota `POST /api/instagram/account/verificar` |
| E01-REQ-10 | Sem conta conectada | 400 "Conecte o Instagram…" | Teste da rota |
| E01-REQ-10 | Rota sem login | Redireciona ao login (proxy) | `proxy.test.ts` |
| E01-REQ-11 | Falha de rede, 10, 200, 102, limite ou resposta ilegível | Estado e motivo iguais aos de antes | Teste da regra de classificação |
| E01-REQ-12 | Conta `vencida` ou `revogada` | A tela mostra o aviso (`role="alert"`), o motivo e o formulário para reconectar | Conferência do dono na tela (a tela não tem teste automático) |
| E01-REQ-13 | "Conferir agora" com a Meta aceitando o token de uma conta `vencida` | Conta `conectada`, motivo vazio | Teste da rota |
| INV-2 | Qualquer resposta ou motivo gravado nos testes acima | Não contém o token, em texto puro nem cifrado | Verificação em cada teste |

Verify: com a Meta simulada recusando o token, a conta fica `vencida` ou `revogada`, o motivo aparece na tela do Instagram e "Conferir agora" mostra o estado atual. **Na Meta de verdade só se prova quando um token vencer ou for revogado**; antes disso só a conferência com um token válido (deve continuar `conectada`).

## References

- epic — _bmad-output/initiative-painel-marketing/tickets/epic-conectar-instagram/epic-conectar-instagram.md
- architecture — _bmad-output/arch-painel-marketing/arch-painel-marketing.md, AD-3 e AD-6
- Meta (tokens de usuário do sistema) — https://developers.facebook.com/docs/business-management-apis/system-users/install-apps-and-generate-tokens
- Meta (depurar token) — https://developers.facebook.com/docs/graph-api/reference/debug_token

## Notes

- Verified (2026-12-15, páginas oficiais da Meta): o token de usuário de sistema tem dois tipos, "nunca expira" e "válido por 60 dias" (renovável); um token de 60 dias que não for renovado "será perdido". Isso confirma que a recusa do token é um evento real e que a tela precisa tratá-lo, qualquer que seja o tipo gerado pelo dono.
- Not verified: o código 190 como sinal de token vencido ou revogado vem de memória e do texto que o painel já traz (`REJECT_MESSAGE[190]`: "inválido, vencido ou sem permissão"); a doc consultada não lista os códigos de erro. Os subcódigos que separam vencido de revogado também não foram confirmados.
- Assumption: sem esses subcódigos, a classificação usa o texto da Meta: se contém "expired" a conta fica `vencida`, senão `revogada`. O motivo grava o texto da Meta, então a pessoa lê a causa de qualquer forma, e a ação é a mesma (gerar token novo e reconectar). A primeira recusa real mostra se a regra acerta.
- Assumption: o aviso fica na tela do Instagram e nas mensagens que a publicação e a coleta já mostram. Sem e-mail nem notificação.
- Assumption: "Conferir agora" usa o mesmo pedido leve do conectar (`verificarConta`, que só lê o perfil), então não gasta cota de publicação.
- Open question (dono): o aviso só na tela basta por enquanto?
- Para a 1.3 (não decidida aqui): qual tipo de token o dono gerou (nunca expira ou 60 dias)?
