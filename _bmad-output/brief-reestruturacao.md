# Brief de partida: reestruturação do post-generator-intercert

Entrada para a primeira conversa com Winston (arquiteto), em chat novo. Só fatos verificados em 2026-12-14 (commit `46cf678`); nenhuma decisão de produto ou arquitetura está tomada aqui.

## Objetivo do dono do projeto

Ter um fluxo de trabalho completo e limpo no BMAD, em que o dono só orquestra e aprova nos pontos importantes. Tudo que já existe de estrutura pode ser reestruturado.

## Estado atual (fatos)

- Next.js 16 (App Router), React 19, Prisma 7 sobre MySQL/MariaDB, Tailwind 4. 7 commits, uma pessoa. Contexto do agente em `AGENTS.md`; spec original antiga em `docs/spec-original.md` (desatualizada).
- Não há testes, CI, script de typecheck nem versão de Node declarada (`engines`, `.nvmrc`).
- Arquivos grandes: `app/page.tsx` (939 linhas), `app/api/generate/route.ts` (792), `app/api/og/route.tsx` (790), `components/BrandModal.tsx` (490), `lib/brand.ts` (338), `lib/formats.ts` (329), `app/api/analyze/route.ts` (325).
- Dois mecanismos de erro de API convivem: `HttpError` e `readJsonBody` em `lib/ai-clients.ts`; `ApiError`, `handle()` e `jsonBody` em `lib/db.ts`. As rotas `providers`, `og` e `login` não passam por `handle()`.
- `/api/generate` e `/api/analyze` devolvem 200 com espaços e o erro no corpo (`lib/keepalive.ts`), por causa de um proxy que dava 504. As telas `app/page.tsx` e `app/marca/page.tsx` leem `{ error }` do corpo.
- `app/api/generate/route.ts` ainda tem uma imagem de fallback do Unsplash (linha ~680), herdada da spec original.
- Uma única empresa (`default`); o modelo já tem `workspaceId` em todas as tabelas. O login (`proxy.ts`, `lib/auth.ts`) não separa empresas.
- `lib/migrate-local.ts` e `components/LocalDataMigration.tsx` migram dados antigos do navegador (localStorage) para o banco.

## Perguntas em aberto (para Winston e o dono)

- O que dói hoje ao evoluir o código? (o dono ainda não listou)
- Vale uma avaliação `agent-readiness` antes de qualquer refatoração, já que faltam testes e padrões se repetem de forma diferente?
- Fluxo de git e de deploy não foram informados; ficam fora de `AGENTS.md` até alguém registrar.

## Saída esperada da conversa

Decidir o primeiro degrau: `agent-readiness`, `arch-spine` ou uma história avulsa. Depois Sofia (`bmad-agent-po`) abre a iniciativa e fatia em épicos.
