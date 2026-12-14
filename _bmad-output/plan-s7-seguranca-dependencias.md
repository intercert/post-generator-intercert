---
title: 'S7: aviso de segurança do Next e dependências vulneráveis'
type: chore
ticket: ''
created: '2026-12-14'
status: built
baseline_revision: 'e3e152250c797a6e9c70b194f8e553789f5bd373'
route: full
route_source: auto
risk: medium
review: quick
review_source: auto
lenses_ran: []
review_loop_iteration: 0
context: ['_bmad-output/agent-readiness-reestruturacao/agent-readiness-reestruturacao.md', 'AGENTS.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** o `next build` e o `next dev` do Next 16.4.3 terminam com um erro de segurança do próprio CLI e o `npm audit` aponta 18 vulnerabilidades (1 crítica, 7 altas, 10 moderadas). O aviso do Next é real: são 7 avisos moderados que valem até a 16.4.4. Sinal de sucesso: `npm run build` e `npm run dev` rodam sem o erro de segurança e o `npm audit` não aponta mais `next`, `mariadb`, `mysql2` nem `ws`.

**Approach:** atualizar só o necessário, sem `--force` e sem mudar de versão maior:
1. `next` e `eslint-config-next` de 16.4.3 para **16.4.6** (correção de patch na mesma linha; os avisos terminam na 16.4.4).
2. `npm audit fix` sem `--force`, que leva `prisma`, `@prisma/client` e `@prisma/adapter-mariadb` a 7.10.1, mais `mysql2`, `ws`, `typescript-eslint` e `minimatch`.
3. `mariadb` de 3.4.5 para **3.5.4**, a versão exata que o `@prisma/adapter-mariadb` 7.10.1 exige (evita duas cópias do driver).

## Boundaries & Constraints

**Always:** manter os pins exatos que já existem (`next`, `eslint-config-next`, `mariadb`, `react`). Rodar `npx prisma generate` depois de subir o Prisma. Anotar no plano o `npm audit` antes e depois, com o que sobrou e por quê.

**Never:** `npm audit fix --force`; rodar `next upgrade`; Next 16.5.x (só se a 16.4.6 ainda constar no audit, e então parar e perguntar); Prisma 8 (só existe em RC); mudar o `engines` do Node; tocar em `react`/`react-dom` ou no código do app (`app/`, `lib/`, `components/`); alterar o schema ou as migrações; conectar ao banco do dono.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| V-01 | Versões | `npm ls next eslint-config-next mariadb prisma @prisma/client @prisma/adapter-mariadb` | Next e config 16.4.6; mariadb 3.5.4 em uma só cópia; as três do Prisma em 7.10.1 | `ERESOLVE` ou duas cópias do mariadb: parar e relatar |
| V-02 | Build | `npm run build` | termina com código 0, sem `SecurityFatalError`, lista as mesmas rotas de antes | falha por mudança do Next: parar e relatar, sem consertar o app |
| V-03 | Dev e rotas | `next dev` na porta 3917 e, com as credenciais do `.env`, `POST /api/generate` com `{}` e `/api/analyze` com `{}` | sobe sem o erro de segurança; respostas `Informe um tema.` e `Envie ao menos um post para analisar.` | sem credenciais no `.env`: registrar como não verificado |
| V-04 | Prisma | `npx prisma generate` e `npx prisma validate` | sem erro; `generated/prisma` regenerado (fora do git) | falha: parar e relatar |
| V-05 | Testes e checagens | `npm test`, `npm run typecheck`, `npm run lint` | os três com código 0; lint sem aviso novo | regressão: parar e relatar |
| V-06 | Auditoria | `npm audit` depois | nenhum aviso em `next`, `mariadb`, `mysql2`, `ws`; total menor que 18; o que sobrar listado | restante esperado: `prisma`, `@prisma/config`, `effect`, `deepmerge-ts` (CLI de desenvolvimento) e `cross-spawn` (só Windows) |
| V-07 | Escopo | `git diff --stat` | só `package.json`, `package-lock.json`, `AGENTS.md` e o plano | qualquer outro arquivo: reverter |

</frozen-after-approval>

## Code Map

- `package.json` -- linha 28 `"mariadb": "3.4.5"`, 29 `"next": "16.4.3"`, 42 `"eslint-config-next": "16.4.3"`; `@prisma/*` e `prisma` com `^7.10.0`. `engines.node` fica `^22.13.0 || >=24`.
- `package-lock.json` -- muda pelo npm; não editar à mão.
- `lib/prisma.ts` -- só ler: `allowPublicKeyRetrieval` é de propósito e não pode sumir. Nenhum arquivo do app importa `mariadb` direto; ele entra pelo adapter.
- `next.config.ts` -- só ler: `cacheComponents: true`. O app não usa `use cache`, `unstable_cache`, `next/image` nem rotas Edge, então a exposição aos 7 avisos do Next é baixa, mas a correção é barata.
- `AGENTS.md` -- bloco `bmad:context`, "Known pitfalls": uma linha dizendo que o `mariadb` tem de ficar na versão exata que o `@prisma/adapter-mariadb` pede, e que `npm audit` ainda lista o CLI do Prisma (dev).
- Comandos: `npm install --save-exact next@16.4.6 eslint-config-next@16.4.6`, `npm audit fix`, `npm install --save-exact mariadb@3.5.4`.

## Tasks & Acceptance

**Execution:**
- [x] `npm audit --json` antes: guardar a contagem (18) para o plano
- [x] Subir `next` e `eslint-config-next` para 16.4.6, exatos
- [x] `npm audit fix` sem `--force`; conferir a lista de mudanças contra a simulação (Prisma 7.10.1, mysql2, ws, typescript-eslint, minimatch)
- [x] `mariadb` para 3.5.4, exato
- [x] `npx prisma generate` e `npx prisma validate`
- [x] `AGENTS.md`: a linha do pitfall
- [x] Rodar V-02..V-06 e registrar o `npm audit` depois

**Acceptance Criteria:**
- V-01..V-07: WHEN the checks of the matrix run, they shall pass as described; any row that cannot run shall be reported as not verified, never as passed.
- WHEN `npm run build` runs, it shall exit 0 and print no security error.
- WHEN `npm audit` runs, it shall report no vulnerability in `next`, `mariadb`, `mysql2` or `ws`.

## Implementation Notes

- `npm audit` antes: 18 (1 crítica, 7 altas, 10 moderadas). Depois: **3** (todas altas): `prisma`, `@prisma/config` e `effect`, o CLI de desenvolvimento. Nenhum aviso em `next`, `mariadb`, `mysql2`, `ws`, `cross-spawn` nem `deepmerge-ts`. O que sobra só some com o Prisma 8, hoje em RC (fora do escopo).
- Versões: `next` e `eslint-config-next` 16.4.6; `mariadb` 3.5.4 em uma só cópia; `prisma`, `@prisma/client` e `@prisma/adapter-mariadb` 7.10.1. O `npm audit fix` subiu o `prisma` e o adapter, mas deixou o `@prisma/client` em 7.10.0; alinhei à mão para 7.10.1 (pedido como `npm install @prisma/client@7.10.1`, faixa `^7.10.1`). A 16.4.6 bastou, não foi preciso a 16.5.1.
- `npx prisma generate` (client 7.10.1) e `npx prisma validate` sem erro. `npm test` 61 passam, `typecheck` e `lint` com código 0 (só o aviso antigo do `Sidebar.tsx`).
- `npm run build` terminou com código 0, sem erro de segurança, com as mesmas 17 páginas e rotas.
- `next dev` subiu sem o aviso. Com o login do `.env`: `/api/login` 200; `/api/generate` com `{}` → "Informe um tema."; com texto que não é JSON → "Corpo da requisição inválido. Envie um JSON."; `/api/analyze` com `{}` → "Envie ao menos um post para analisar."; com `[]` → "Corpo da requisição inválido..."; `/api/providers` 200. Servidor parado ao final (porta 3917 livre). Isto também confirma a S3 num servidor de verdade.
- Não verificado: conexão com o banco usando o driver novo (mariadb 3.5.4 + Prisma 7.10.1) e as rotas de dados com banco; não conectei ao banco do dono. Vale abrir o app com o banco uma vez antes de publicar.
- `git diff --stat`: só `package.json`, `package-lock.json`, `AGENTS.md` e este plano.

## Plan Change Log

## Review Triage Log

Revisão rápida em linha (sem subagente). Diff lido: só versões e uma linha do `AGENTS.md`.

- Limites do plano: sem `--force`, sem `next upgrade`, sem Next 16.5.x nem Prisma 8, `engines` e `react` intactos, código do app, schema e migrações sem alteração.
- Matriz V-01..V-07 executada. V-06 melhor que o esperado (3 em vez do resto previsto). Único desvio: o `@prisma/client` precisou de alinhamento manual (acima).
- Nada a corrigir.

## Design Notes

16.4.6 em vez de 16.5.1: o `npm audit` sugere a 16.5.1, mas os avisos terminam na 16.4.4, então um patch da mesma linha basta e muda menos. Se o audit ainda apontar a 16.4.6, o plano pede parar e perguntar. O que sobra do `npm audit` (CLI do Prisma e `cross-spawn` só de Windows) não chega ao app em produção; fica registrado e não bloqueia. Subir o Prisma de 7.10.0 para 7.10.1 troca também o `@prisma/engines-version` por um da linha 8.x; por isso `prisma generate` e `prisma validate` entram como verificação.

## Verification

**Commands:**
- `npm audit --json` -- antes e depois, comparar
- `npm ls next eslint-config-next mariadb prisma @prisma/client @prisma/adapter-mariadb` -- versões do V-01
- `npx prisma generate && npx prisma validate` -- sem erro
- `npm test && npm run typecheck && npm run lint` -- código 0
- `npm run build` -- código 0, sem `SecurityFatalError`
- Fumaça com `next dev` e as credenciais do `.env` (V-03), parando o servidor no fim
