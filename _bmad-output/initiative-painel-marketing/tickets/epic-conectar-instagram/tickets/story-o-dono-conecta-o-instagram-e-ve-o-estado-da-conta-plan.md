---
title: 'O dono conecta o Instagram e vê o estado da conta'
type: feature
ticket: '1'
created: '2026-12-14'
status: built
baseline_revision: '83bbf95371f5dad6ba3cf2d9f80552af64bdd4ac'
route: full
route_source: auto
risk: high
review: quick
review_source: auto
lenses_ran: []
review_loop_iteration: 0
context: ['_bmad-output/arch-painel-marketing/arch-painel-marketing.md', 'prisma/schema.prisma', 'lib/db.ts', 'proxy.ts']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E01-REQ-01, E01-REQ-02, E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-06, E01-REQ-09, INV-2, INV-3, INV-5

**Problem:** O painel não conhece a conta do Instagram, então nada pode publicar nem medir. O token da Meta precisa ficar só no servidor e cifrado.

**Approach:** Tabela `InstagramAccount`, cofre de token (AES-256-GCM), cliente da Meta atrás de uma interface própria, rota `/api/instagram/account` (ver, conectar, desconectar) e uma tela `/instagram` atrás do login.

## Boundaries & Constraints

**Always:** INV-2: nenhuma resposta, log ou teste mostra o token, cifrado ou não. INV-3: cada rota chama `currentWorkspaceId()` por pedido, sem guardar a empresa em variável de módulo. INV-5: a rota e a tela nascem protegidas pelo `proxy.ts`, sem exceção nova. Texto, interface e comentários em português com acentos. Testes não usam banco, rede nem chave de API.

**Never:** Não conectar ao banco do dono nem ler o `.env` dele; a migração sai de `prisma migrate diff` sem banco e o dono a aplica. Não instalar pacote (a cifra é `node:crypto`). Não renovar token nem marcar `vencida` ou `revogada` (história 1.2). Não publicar nem coletar insights (épicos 2 e 3). Não mudar o JSON de `/api/generate` e `/api/og`, nem `currentWorkspaceId()`. Não fazer o botão de login por OAuth.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-01 | Conectar | Token e ID válidos; Meta simulada confirma; chave definida | Uma conta da empresa gravada com o token cifrado, diferente do texto enviado | Sem erro |
| E01-REQ-02 | Resposta sem token | Qualquer resposta da rota | O JSON não contém o token enviado nem o valor cifrado | Sem erro |
| E01-REQ-03 | ID diferente | A Meta devolve outro ID | Nada é gravado | 400 com o motivo |
| E01-REQ-04 | Meta recusa | A Meta responde erro 190 | Nada é gravado | 400 com o motivo da Meta |
| E01-REQ-05 | Ver estado | Conta gravada | `{ conectada, username, estado }`, sem token | Sem erro |
| E01-REQ-05 | Sem conta | Nenhuma conta | `{ conectada: false }` | Sem erro |
| E01-REQ-06 | Desconectar | Conta gravada | Linha apagada; estado volta a não conectada | Sem erro |
| E01-REQ-09 | Sem chave | `TOKEN_ENCRYPTION_KEY` ausente ou fora de 32 bytes | Nada é gravado | 503 explicando o que falta |
| INV-5 | Sem login | Pedido sem cookie à rota e à tela | API responde 401; tela redireciona ao login | Sem erro |

</frozen-after-approval>

## Code Map

- `prisma/schema.prisma` -- ganha enum `InstagramEstado` e model `InstagramAccount` (workspaceId, igUserId, username, tokenCifrado, estado, motivo, venceEm); relação em `Workspace`.
- `prisma/migrations/` -- nova pasta `20261214180000_instagram_conta/migration.sql`, gerada sem banco.
- `lib/db.ts` -- `currentWorkspaceId()` e `handle()`; reutilizar sem alterar. `lib/api-error.ts` -- `ApiError`, `jsonBody`.
- `app/api/brand/route.ts` -- modelo de rota (`connection()`, `handle`, `getPrisma`).
- `lib/api-client.ts` -- `apiJson`, `jsonRequest` para a tela. `components/Sidebar.tsx` -- lista `LINKS` do menu.
- `proxy.ts` -- só ganha teste; nenhuma exceção pública.
- `vitest.config.mts` -- `include` precisa cobrir `proxy.test.ts` e `lib/publishing/**`. `AGENTS.md`, `.env.example` -- documentar a chave.

## Tasks & Acceptance

**Execution:**
- [ ] `prisma/schema.prisma` e `prisma/migrations/20261214180000_instagram_conta/migration.sql` -- modelo e SQL da tabela nova -- AD-4; SQL por `migrate diff`, sem banco
- [ ] `lib/publishing/token-vault.ts` -- cifrar e decifrar com AES-256-GCM e `TOKEN_ENCRYPTION_KEY`; erro 503 se a chave faltar ou for inválida -- E01-REQ-09, INV-2
- [ ] `lib/publishing/types.ts` e `lib/publishing/instagram-meta.ts` -- interface `PublishingProvider` (`verificarConta`) e a implementação pela Graph API; erro da Meta vira `ApiError` com o motivo e sem o token -- AD-1, E01-REQ-03, E01-REQ-04
- [ ] `lib/publishing/instagram-account.ts` -- conectar, ver e desconectar sobre um repositório injetável; a visão nunca inclui token -- E01-REQ-01, E01-REQ-02, E01-REQ-05, E01-REQ-06
- [ ] `app/api/instagram/account/route.ts` -- GET, PUT e DELETE com `handle()` e `currentWorkspaceId()` -- INV-3, INV-5
- [ ] `app/instagram/page.tsx`, `app/instagram/InstagramConnect.tsx` e `components/Sidebar.tsx` -- tela de conexão, estado e botão desconectar; link "Instagram" no menu -- E01-REQ-05
- [ ] testes `lib/publishing/*.test.ts`, `app/api/instagram/account/route.test.ts`, `proxy.test.ts` e `vitest.config.mts` -- cada linha da matriz acima, com Meta e banco simulados
- [ ] `AGENTS.md`, `.env.example`, `_bmad-output/registro/diario.md`, `funcionalidades.md` -- documentar a chave, a migração a aplicar e o registro

**Acceptance Criteria:**
- E01-REQ-02: The painel shall responder ao navegador sem o token, nem cifrado nem decifrado, provado por teste que varre o corpo.
- INV-5: IF o pedido não traz login, THEN o painel shall recusar a rota e redirecionar a tela, provado por teste do `proxy.ts`.
- Os 118 testes que já existem continuam verdes e `npm run typecheck` e `npm run lint` terminam com código 0.

## Implementation Notes

- Feito na ordem do plano, sem subagentes (o dono não os autorizou). Arquivos novos: `lib/publishing/{token-vault,types,instagram-meta,instagram-account,account-repo}.ts`, `app/api/instagram/account/route.ts`, `app/instagram/{page,InstagramConnect}.tsx`, `proxy.test.ts`, mais os testes. Mudaram: `prisma/schema.prisma`, `components/Sidebar.tsx`, `vitest.config.mts`, `AGENTS.md`, `.env.example`.
- Migração gerada com `prisma migrate diff` entre o schema do commit anterior e o novo, sem banco; o SQL ganhou só um cabeçalho em português.
- Tipo `Env = Record<string, string | undefined>` no lugar de `NodeJS.ProcessEnv`, para os testes passarem só a chave sem casts.
- Achado na revisão (INV-2): um erro do Prisma pode trazer os dados gravados na mensagem e `handle()` o imprime. `account-repo.ts` agora relança o erro sem o valor cifrado e sem a cadeia de causas, mantendo texto e código; há teste.
- Fora do plano: nada. Não foi testado com o banco real nem com a Meta de verdade; `next build` compila a página e a rota.

## Plan Change Log

## Review Triage Log

Revisão rápida feita pelo próprio construtor, sobre o diff inteiro (sem revisores independentes). Contagem: 0 alta, 1 média, 0 baixa.

| Veredito | Rota | Evidência e ação |
|---|---|---|
| média, confirmada | patch | Erro do Prisma podia levar o valor cifrado ao log (INV-2). `withoutSecret` em `account-repo.ts` e dois testes. |
| ok | sem ação | Matriz do plano: as 9 linhas têm teste que rodou (`token-vault`, `instagram-meta`, `instagram-account`, `route`, `proxy`); nenhuma resposta nem mensagem de erro repete o token. |

## Design Notes

- Estados da conta: `conectada`, `perto_de_vencer`, `vencida`, `revogada` (AD-3). Esta história só grava `conectada`; as demais entram em 1.2. Desconectar apaga a linha, então "não conectada" é a ausência de linha.
- Formato do token cifrado: `v1.<iv>.<tag>.<texto>`, em base64url. Chave: 32 bytes em base64 (gerar com `openssl rand -base64 32`).
- Visão devolvida ao navegador: `{ conectada: true, username, igUserId, estado, conectadaEm }`, montada por função própria e nunca pelo registro do Prisma.
- A Meta é chamada por `fetch` com `fetchImpl` injetável: `GET https://graph.facebook.com/<igUserId>?fields=id,username`. O token vai no parâmetro `access_token`, como no teste real, e nunca entra em mensagem de erro.
- Uma conta por empresa na tela: conectar de novo substitui a anterior.

## Verification

**Commands:**
- `npm test` -- expected: todos os testes passam, os 118 atuais mais os novos
- `npm run typecheck` -- expected: código 0
- `npm run lint` -- expected: código 0, só o aviso antigo de `Sidebar.tsx`
- `npx prisma validate` -- expected: schema válido

**Manual checks (if no CLI):**
- Com o banco real (a cargo do dono): `npm run db:migrate`, definir `TOKEN_ENCRYPTION_KEY`, abrir `/instagram`, colar o token e o ID, ver `@intercertsolucoes` conectada; a aba de rede não mostra o token em nenhuma resposta; desconectar apaga a conta.
