---
title: "Agent readiness: post-generator-intercert"
template: agent-readiness
version: 1.0.0
category: codebase-readiness
description: "Diagnose a codebase for agentic delivery friction, doc/comment noise, and pattern drift."
agents: [bmad-agent-architect]
status: final
created: 2026-12-14
updated: 2026-12-14
mode: fast
sources:
  - ../brief-reestruturacao.md
  - ../../AGENTS.md
---

# Agent readiness: post-generator-intercert

Diagnóstico feito por Winston em 2026-12-14, sobre o commit `46cf678` mais as mudanças da Fase 0 (ainda sem commit). Todo número abaixo foi medido no repositório nesta data; o que não foi verificado está marcado [ASSUMPTION: ...]. Exigência: uso interno, uma pessoa; processo leve.

## Table of Contents

- [Executive scorecard](#executive-scorecard)
- [Repository baseline](#repository-baseline)
- [Pattern consistency](#pattern-consistency)
- [Attention and doc hygiene](#attention-and-doc-hygiene)
- [Comment hygiene](#comment-hygiene)
- [Modularity and context fit](#modularity-and-context-fit)
- [Feedback loops and guardrails](#feedback-loops-and-guardrails)
- [Remediation backlog](#remediation-backlog)
- [Open questions](#open-questions)
- [Assumptions](#assumptions)

## Executive scorecard

**Veredito: Adequate, com atrito concentrado e barato de remover.** O código próprio é limpo (tipos passam, quase nenhum aviso de lint, poucos comentários inúteis). O que atrapalha um agente é a falta de prova automática de que uma mudança funciona e dois padrões concorrentes de erro de API.

| Dimensão | Nota | Em uma linha |
|---|---|---|
| Repository baseline | Adequate | Pequeno e tipado; sem versão de Node declarada |
| Pattern consistency | Friction | Dois sistemas de erro de API e um trecho de cliente copiado em duas páginas |
| Attention and doc hygiene | Adequate | Era Broken (spec de 5,3 mil tokens carregada sempre); a Fase 0 resolveu |
| Comment hygiene | Strong | 0 a 7% de linhas de comentário nos arquivos grandes; sem código comentado |
| Modularity and context fit | Friction | `app/page.tsx` com 939 linhas e 14 `useState` é o arquivo mais alterado |
| Feedback loops and guardrails | Friction | Sem testes nem CI; `npm run lint` falha por um arquivo gerado |

**Três vazamentos de atenção, em ordem:**

1. **Lint inutilizável (1566 mensagens).** 5 erros e 1561 avisos vêm só de `public/pdf.worker.min.mjs`; o código próprio tem 1 aviso. Um agente não consegue usar `npm run lint` como portão.
2. **Dois mecanismos de erro de API.** Um agente que cria uma rota escolhe um deles por sorte.
3. **Nenhum teste nos caminhos quentes.** Refatorar `app/page.tsx` ou as rotas de IA hoje só tem `tsc` como rede.

**Primeira fatia a rodar: S1 (lint e typecheck utilizáveis).** É pequena, sem risco de comportamento e destrava todas as outras. Aprovar S1 leva dois minutos; veja o [backlog](#remediation-backlog).

## Repository baseline

| Item | Medido |
|---|---|
| Stack | Next.js 16.4.3, React 19.3.0, Prisma 7, MySQL/MariaDB, Tailwind 4, TypeScript |
| Tamanho | 27 arquivos em `lib/`, 21 em `app/`, 9 em `components/`; 7 commits, uma pessoa |
| Maiores arquivos | `app/page.tsx` 939, `app/api/generate/route.ts` 792, `app/api/og/route.tsx` 790, `components/BrandModal.tsx` 490, `lib/brand.ts` 338, `lib/formats.ts` 329, `app/api/analyze/route.ts` 325 (linhas) |
| Mais alterados (7 commits) | `app/page.tsx` 4; `prisma/schema.prisma`, `lib/db.ts`, `app/marca/page.tsx`, `app/api/generate/route.ts`, `app/api/analyze/route.ts` 3 cada |
| Typecheck | `npx tsc --noEmit` sai com código 0, sem mensagens |
| Lint | `npm run lint`: 5 erros e 1561 avisos em `public/pdf.worker.min.mjs`; 1 aviso em `components/Sidebar.tsx`; 0 em todo o resto |
| Testes e CI | Nenhum arquivo de teste versionado; sem `.github/workflows` |
| Versão de Node | Sem `engines` nem `.nvmrc`; a máquina usa Node 24.15.0 |
| Build | `npm run build` compila e lista as rotas, mas termina com código 1 por um aviso de segurança impresso pelo próprio Next 16.4.3. [ASSUMPTION: o aviso é legítimo; não foi confirmado com `npm audit`] |

**Escopo ativo:** todo o código em `app/`, `lib/`, `components/` e `prisma/`. [ASSUMPTION: não há área congelada; o dono não informou nenhuma]. `lib/migrate-local.ts` e `components/LocalDataMigration.tsx` (migração de dados antigos do navegador) podem ser legado, mas continuam em uso e ficam no escopo.

## Pattern consistency

Encontrei três lugares onde o mesmo problema é resolvido de duas formas.

### AD-1 — Erros e corpo de requisição nas rotas

**Binds:** todas as rotas em `app/api/**/route.ts` que leem JSON ou devolvem erro.
**Prevents:** um agente copiar a rota errada e misturar `HttpError` com `ApiError`.
**Rule:** rotas usam `ApiError`, `handle()` e `jsonBody` de `lib/db.ts`. Exceção documentada: `/api/og` devolve imagem e mantém o próprio `fail()`. `HttpError` e `readJsonBody` de `lib/ai-clients.ts` são **legado**, usados só por `generate` e `analyze`, e saem quando essas duas rotas migrarem.
**Why:** 8 das 13 rotas já usam `handle()` (6 delas leem o corpo com `jsonBody`); só `generate` e `analyze` usam o outro par.

[ASSUMPTION: a vencedora é a de lib/db.ts; o dono pode inverter aprovando outra direção antes de S3]

| Rota | Hoje |
|---|---|
| `brand`, `brand/samples`, `calendar`, `calendar/[date]`, `calendar/import`, `posts`, `posts/[date]`, `posts/[date]/image` | `handle()` + `jsonBody` (padrão) |
| `generate`, `analyze` | `HttpError` + `readJsonBody`, dentro de `withKeepAlive` |
| `providers`, `login`, `og` | sem `handle()` |

### AD-2 — Leitura de erro da API no cliente

**Binds:** `app/page.tsx`, `app/marca/page.tsx` e `lib/api-client.ts`.
**Prevents:** a mesma lógica de `{ error }` e de 502/503/504 evoluir em três lugares.
**Rule:** o tratamento de erro vive em `lib/api-client.ts`. `errorFrom` e `readJson` (idênticos nas duas páginas, `app/page.tsx` ~linhas 95 a 118 e `app/marca/page.tsx` ~linhas 83 a 106) migram para lá. A leitura de respostas com keep-alive (erro no corpo com status 200) vira uma função própria desse módulo.
**Why:** `lib/api-client.ts` já é usado por `post-store`, `use-brand`, `use-calendar` e `use-samples`; as duas páginas são as únicas que chamam `fetch` com cópia própria.

### AD-3 — Imagem padrão quando a IA falha

**Binds:** `app/api/generate/route.ts` (~linha 680).
**Prevents:** postar uma foto genérica do Unsplash sem o dono perceber.
**Rule:** [ASSUMPTION: manter o comportamento atual]. A rota devolve a imagem do Unsplash com aviso (`imageWarning`) quando nenhuma IA de imagem responde. Essa decisão é de produto; fica nas [perguntas em aberto](#open-questions).

## Attention and doc hygiene

Medido em bytes divididos por 4 (aproximação de tokens).

| Arquivo | Tokens | Problema | Ação |
|---|---|---|---|
| `AGENTS.md` | ~675 | Bloco do Next.js (gerado) mais bloco BMAD de 5 seções | **keep** |
| `CLAUDE.md` | ~2 | Só `@AGENTS.md` | **keep** |
| `docs/spec-original.md` | ~5285 | Spec histórica; contradiz o código (edge runtime, modelos, sem banco nem login) e não é carregada sozinha | **archive** (mantida só como histórico; apague se não servir mais) |
| `README.md` | ~614 | A frase "não há login" foi corrigida na Fase 0 | **keep** |
| `.env.example` | n/a | Atual: login e banco documentados | **keep** |

Antes da Fase 0, o `CLAUDE.md` com ~5285 tokens era carregado em toda sessão e descrevia um sistema que já não existia. Esse era o maior vazamento de atenção do repositório e já foi removido.

Reescrever ou atualizar o `AGENTS.md` pertence ao `bmad-project-context`. Uma linha dele já foi corrigida durante este diagnóstico: `npm run lint` não serve como portão hoje (veja S1).

## Comment hygiene

Verificação por amostragem nos sete maiores arquivos.

| Arquivo | Linhas de comentário |
|---|---|
| `app/page.tsx` | 21 de 939 (2%) |
| `app/api/generate/route.ts` | 43 de 792 (5%) |
| `app/api/og/route.tsx` | 19 de 790 (2%) |
| `components/BrandModal.tsx` | 4 de 490 (0%) |
| `lib/brand.ts` | 26 de 338 (7%) |
| `lib/formats.ts` | 7 de 329 (2%) |
| `app/api/analyze/route.ts` | 4 de 325 (1%) |

- **Código comentado:** 0 ocorrências pela busca por `// const|let|return|if|import|await|console`.
- **Comentários de valor (preservar):** `lib/keepalive.ts` (por que a resposta manda espaços), `lib/prisma.ts` (por que `allowPublicKeyRetrieval` fica ligado), `lib/db.ts` (cadeia de erros do driver).
- **Docblocks desatualizados:** dois diziam "sem login" (`lib/db.ts` e `prisma/schema.prisma`); já corrigidos na Fase 0.
- **Alvos de poda:** nenhum. Não vale gastar fatia com comentários.

As 22 ocorrências de `any`, `@ts-ignore` ou `eslint-disable` incluem 8 de `no-img-element` (justificadas: `next/og` e imagens base64 não usam `<img>` do Next). [ASSUMPTION: as outras 14 não foram lidas uma a uma].

## Modularity and context fit

| Arquivo | Linhas | Mexido? | Chamada |
|---|---|---|---|
| `app/page.tsx` | 939 (14 `useState`, 4 `useEffect`) | mais alterado (4 de 7 commits) | **dividir** em hooks e componentes, depois de S2 e S4 |
| `app/api/generate/route.ts` | 792 | 3 commits | **dividir** a montagem de prompts e a escolha de modelos, depois de S2 e S3 |
| `app/api/og/route.tsx` | 790 (~20 funções pequenas, `renderCartao`, `renderTelaCheia`, `renderProduto`) | 1 commit (não está entre os mais alterados) | **leave-alone**: já é um arquivo por responsabilidade, só longo |
| `components/BrandModal.tsx` | 490 | não medido | **leave-alone** até alguém precisar mexer |
| `lib/brand.ts`, `lib/formats.ts`, `app/api/analyze/route.ts` | 338, 329, 325 | `analyze` 3 commits | **leave-alone** |

`lib/` não virou depósito de utilidades: os nomes dizem o que cada arquivo faz (`calendar`, `brand`, `formats`, `db`, `keepalive`).

## Feedback loops and guardrails

| Verificação | Estado |
|---|---|
| Tipos | `npx tsc --noEmit` passa; não há script em `package.json` |
| Lint | Quebrado por `public/pdf.worker.min.mjs` (gerado no `postinstall`, fora do git, não ignorado em `eslint.config.mjs`) |
| Testes | Nenhum; sem runner instalado |
| CI | Nenhum [ASSUMPTION: o repositório pode ter outro remoto de CI; não foi verificado] |
| Build | Compila; termina com código 1 pelo aviso de segurança do Next |

**Prosa que pode virar checagem:**

- A linha do `AGENTS.md` "`npm run lint` falha só por causa de `public/pdf.worker.min.mjs`" **some** quando S1 entrar (o lint passa a falhar só por culpa do código).
- A regra "rotas de dados envolvem o corpo em `handle()`" pode virar uma regra de lint ou um teste que lista as rotas e confere. Só depois de S3.
- A linha "login protege tudo em `proxy.ts`" já é garantida pelo desenho; sem ação.

## Remediation backlog

Ordem por impacto sobre a confiança de mudar o código. Cada fatia é de um só assunto.

| # | Fatia | Alvo | Portão de teste | Verificação |
|---|---|---|---|---|
| S1 | **Lint e typecheck utilizáveis** | `eslint.config.mjs` ignora `public/pdf.worker.min.mjs`; novo script `typecheck` (`tsc --noEmit`) em `package.json`; declarar `engines` do Node | Antes: 1566 mensagens. Depois: 0 erros e no máximo 1 aviso | `npm run lint` e `npm run typecheck` |
| S2 | **Rede de segurança** | Testes de caracterização das funções puras: `lib/calendar.ts`, `lib/brand.ts` (`normalizeBrand`), `lib/formats.ts`, `lib/auth.ts` (token) | Os próprios testes passam antes de qualquer refatoração | `npm test` [ASSUMPTION: runner a escolher; ver perguntas em aberto] |
| S3 | **Unificar erro de API (AD-1)** | Migrar `generate` e `analyze` para `ApiError`, `handle()` e `jsonBody`, mantendo `withKeepAlive`; remover `HttpError` e `readJsonBody` | S2 verde; as telas continuam lendo `{ error }` do corpo | `npm run typecheck`, `npm run lint`, geração de um post de ponta a ponta |
| S4 | **Cliente de erro único (AD-2)** | Mover `errorFrom` e `readJson` para `lib/api-client.ts`; remover as cópias de `app/page.tsx` e `app/marca/page.tsx` | S2 verde; fluxos "Gerar post" e "Analisar posts" testados à mão | `npm run typecheck`, `npm run lint` |
| S5 | **Dividir `app/page.tsx`** | Extrair hooks e componentes (após S4) | Tipos e lint verdes; telas idênticas | `npm run typecheck`, `npm run lint`, abrir `/` e `/calendario` |
| S6 | **Dividir `app/api/generate/route.ts`** | Separar prompts, escolha de modelo e geração de imagem (após S3) | S2 e S3 verdes | `npm run typecheck`, `npm run lint`, geração de um post |
| S7 | **Aviso de segurança do Next** | Conferir `npm audit` e a mensagem do `npm run build`; atualizar o Next só se for confirmado | `npm run build` termina com código 0 | `npm audit`, `npm run build` |

**Aceitos ou adiados:**

- **CI:** adiado até saber onde o código fica hospedado.
- **Unsplash (AD-3):** decisão de produto adiada.
- **`app/api/og/route.tsx`, `components/BrandModal.tsx`:** aceitos como estão.
- **Comentários:** nada a podar.

## Open questions

- **Open question:** qual runner de testes usar em S2 (Vitest é o candidato natural; falta o dono confirmar)? Dono decide antes de S2.
- **Open question:** a imagem do Unsplash quando a IA falha (AD-3) é intencional ou o post deve falhar com erro? Dono decide antes de qualquer mudança em `generate`.
- **Open question:** onde o repositório é hospedado e há CI? Define a fatia de CI. Dono responde quando quiser CI.
- **Open question:** o aviso de segurança do Next 16.4.3 é real? Responde S7.

## Assumptions

- A canônica de AD-1 é `lib/db.ts` (8 das 13 rotas usam `handle()`); o dono pode escolher o outro caminho antes de S3.
- Não há área congelada no código.
- As 14 ocorrências de `any`, `@ts-ignore` e `eslint-disable` que não são `no-img-element` não foram lidas uma a uma.
- Não existe CI fora do repositório.
- O aviso de segurança do `npm run build` é legítimo; falta confirmar com `npm audit`.
