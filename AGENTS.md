<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- bmad:context -->
<!-- Verified 2026-12-14 against 46cf678. Managed by bmad-project-context; edits inside this block are replaced on refresh. Keep anything you want preserved outside the markers. -->

## post-generator-intercert

Gerador de posts institucionais: IA de texto e imagem, calendário de datas e marca aprendida de posts de exemplo. Next.js 16 (App Router), React 19, Prisma 7 sobre MySQL/MariaDB. Interface, mensagens e comentários em português, sempre com acentos. Planejamento BMAD em `_bmad-output/`.

## Where things are

- Geração: `app/api/generate/route.ts` só valida o pedido e orquestra; as etapas (system prompt, provedores de texto, `parsePost`, prompts, imagem, arte com referências) ficam em `lib/generate/`. Análise da marca: `app/api/analyze/route.ts`; renderizador da arte: `app/api/og/route.tsx`.
- Instagram: `lib/publishing/` (cofre do token AES-256-GCM, provedor da Meta, regras da conta) e `app/api/instagram/account/`; a tela é `screens/Instagram/`. O token nunca volta ao navegador: só o `AccountView`. Exige `TOKEN_ENCRYPTION_KEY` no ambiente. Publicar: `lib/publishing/publish.ts` e `app/api/publications/`; exige `PUBLIC_BASE_URL` (HTTPS público). Publica feed e story de imagem (`Publication.story`: `media_type=STORIES`, sem legenda, só conta Comercial; fora dos insights do feed). Agendar: `lib/publishing/schedule.ts` e o job `POST /api/jobs/publicar-agendadas` (cron do servidor, `JOBS_SECRET`; veja `docs/agendador-instagram.md`). Insights: `lib/publishing/insights.ts` e o job `POST /api/jobs/coletar-insights` (mesmo segredo; uma linha nova de `PostInsight` por coleta, nunca atualizada). A tela de resultados é `screens/Resultados/`, em `/visao-geral`: Resumo, Publicações, Público e Anúncios, com o relatório como exportação (`/posts`, `/insights`, `/stories`, `/publico`, `/anuncios` e `/relatorios` só redirecionam para ela; o que fica no endereço está em `screens/Resultados/view-state.ts`). Lista de insights em `GET /api/insights`, botão em `POST /api/insights/atualizar`, que usa o mesmo núcleo só para a empresa do pedido); as regras de ordenar e mostrar ficam em `lib/publishing/insights-view.ts`. Fora do login ficam `/api/public/media/` (JPEG por endereço assinado), `/api/jobs/` (segredo conferido na rota), a aprovação do cliente e a captura (veja `proxy.ts`).
- Anúncios (só leitura): `lib/ads/` (Marketing API, só pedidos GET), `app/api/anuncios/` e a visão Anúncios de `screens/Resultados/`. Usa o token guardado da conta do Instagram (passe por `guardProvider`), que precisa de `ads_read`; a conta de anúncios e o Pixel são configuração por empresa (`AdsConfig`). Nada é guardado: lê a Meta na hora.
- Impulsionar (escrita, separada de `lib/ads/`): `lib/boost/`, `app/api/impulsionar/` e a janela `screens/Resultados/_components/BoostDialog` (botão no detalhe do post, em Publicações). Tudo nasce `PAUSED` e não existe pedido que ative ou mude orçamento. Teto diário em `BOOST_MAX_DAILY_CENTS` (padrão R$ 50); exige `ads_management`.
- Token recusado: `lib/publishing/account-health.ts`. O código 190 da Meta marca a conta `vencida` ou `revogada` (só para o mesmo token gravado) em publicar, agendar e insights, por `guardProvider`; os outros erros da Meta não mexem no estado. "Conferir agora" é `POST /api/instagram/account/verificar`. Quem usa o token da conta para falar com a Meta deve passar o provedor por `guardProvider`.
- Helpers das rotas em `lib/`: `ai-clients.ts` (provedores, retry, fallback), `db.ts` (workspace, erros do banco), `keepalive.ts`, `formats.ts`, `brand.ts`.
- Menu (`lib/nav.ts`): seis seções (Início, Campanha, Calendário, Vendas, Resultados, Ajustes); as telas de dentro são abas. O Início (`screens/Inicio/`, `/inicio`) é para onde o login leva; `/` continua sendo o Criar post, aba do Calendário.
- Campanha: `/campanha` é o caminho em linha reta (Produto → Plano → Peças → Anúncios → Acompanhar), com o passo no endereço (`lib/campaign/steps.ts`; os valores antigos `pedir` e `criar` ficaram). O Plano de anúncios aparece só no passo Anúncios. `screens/Estrategia`, `Funil`, `Pesquisa`, `Trafego` e `Pipelines` são painéis desse caminho; os endereços antigos só redirecionam, com os mesmos parâmetros.
- Leads: `lib/leads/`, `app/api/leads/` e a tela `screens/Leads/` (`/leads`, seção própria do menu); só o dono cadastra e move. Retorno ao lead (quem está parado e sugestão de mensagem pela IA; nada é enviado): `lib/leads/follow-up.ts`. Envio ao CRM só por clique, em POST assinado (`CRM_WEBHOOK_URL`, `CRM_WEBHOOK_SECRET`): `lib/leads/crm.ts` e `docs/integracao-crm.md`. Agenda do funil no Calendário: `lib/agents/funnel-agenda.ts`. Medição do funil (ligar peça ao post): `lib/agents/funnel-results*.ts` e `screens/Funil/_components/FunnelMeasure`.
- Comentários e Direct: `lib/inbox-social/`, `app/api/caixa/` e a tela `screens/CaixaSocial/` (`/caixa`, seção Conversas do menu). Lê a Meta na hora (sem webhook), só envia por clique do dono; o Direct usa o token da Página obtido na hora e só responde dentro de 24 h.
- Captura e rastreio: `lib/capture/`, links em `/links` ("Links para divulgar", aba de Leads; `screens/Links/`, `app/api/links/`), páginas públicas `/c/<código>` e `/b/<código>` com as rotas `app/api/public/captura|bio/`, e "O que trouxe contato e venda" em Resultados (também lido pelo Estrategista). Plano em `docs/plano-captura-e-rastreio.md`.
- Plano de anúncios (Estratégia e Funil): `lib/ad-plan/`, `app/api/plano-anuncios/` e `components/ui/AdPlan`. Pesquisa na web, recomenda Google Ads e/ou Meta Ads, o dono aprova item por item e só então sai o prompt para o agente dele; o sistema não anuncia nada. Abaixo do plano, o Caminho da venda (`components/ui/SalesPath`): funil de quem vê até quem renova, por canal de venda, sempre levando a compra para o site; regras fixas em `lib/ad-plan/path.ts`, a conta do teto por venda em `margin.ts` (nada é guardado nem vai para prompt) e o prompt de medição em `path-prompt.ts`.
- Vendas do site: links com destino `site` (`/c/<código>` leva à página de compra com `?ic=`) e `POST /api/public/vendas`, assinado com `SITE_WEBHOOK_SECRET` (`lib/capture/sales.ts`, `docs/integracao-site.md`); entra em "O que trouxe contato e venda".
- Produtos: `lib/products/`, `app/api/produtos/` e a tela `screens/Produtos/` (`/produtos`, seção própria do menu): lista e, ao lado, a conversa salva de cada produto com o agente escolhido.
- Trilha do produto: `lib/products/trail.ts` (regras) e `trail-server.ts` (liga aos geradores de estratégia e de funil), `/api/produtos/[id]/trilha` e `_components/Trail` na tela de Produtos. Conteúdo escreve, peça a peça do funil aprovado, o roteiro de vídeo (reel, salvo em Roteiros) ou de foto (`ProductContent`). Postagem e Resultados só apontam para o Calendário e para Resultados.
- Pipelines: `lib/pipeline/` (contrato em `types.ts`), `app/api/pipelines/` e a tela `screens/Pipelines/`; nascem de uma estratégia salva. Manual com imagens em `docs/manual-do-usuario.pdf`.
- Tela Criar post (`/`): três modos num lugar só. `screens/CriarPost/index.tsx` guarda o tema e o objetivo que os três repartem; `modes.ts` tem as regras de endereço (`/?modo=pedir`, `/?modo=roteiro`; `/pedidos` e `/roteiros` só redirecionam). Cada modo está em `_components/` (`PostMode`, `OrderMode`, `ScriptMode`) e o pedido de geração à API em `lib/generate/screen-request.ts`.
- Organização: `app/(private)/<rota>/page.tsx` (ou `app/(public)/`, para o que abre sem login: `login` e `aprovar`) é só a rota; o grupo não entra no endereço e quem protege continua sendo o `proxy.ts`. O `page.tsx` é só a rota; a tela fica em `screens/<Tela>/` e os componentes em `components/layout`, `components/ui` ou no `_components` da tela, cada um em pasta PascalCase com `index.tsx` e `types.ts`. Regras em `docs/arquitetura.md`.
- Spec original, só como contexto histórico: `docs/spec-original.md`.

## Running and verifying

- Verifique com `npm test`, `npm run typecheck` e `npm run lint`; os três terminam com código 0 hoje, inclusive num clone limpo (o `typecheck` roda `next typegen` antes do `tsc`, porque `LayoutProps` e outros tipos de rota vivem em `.next/types`, que não vai para o git). O GitHub Actions roda os mesmos três a cada `push` (`.github/workflows/ci.yml`, sem segredos e só com leitura); a primeira rodada (15/12) falhou no `typecheck` por falta desses tipos; corrigido, falta ver a rodada verde.
- Os testes (Vitest) cobrem funções puras de `lib/`, o pedido da tela (`lib/generate/screen-request.test.ts`), a rota `/api/generate` com as IAs simuladas (`app/api/generate/route.test.ts`, com snapshots dos prompts), a conta do Instagram (`lib/publishing/`, `app/api/instagram/`) e o login do `proxy.ts`; as demais rotas e as telas não têm teste. Teste novo não pode exigir banco, rede nem chave de API.
- Mudou `prisma/schema.prisma`? Crie a migração com `npx prisma migrate dev --name <descricao>`; `npm run db:migrate` só aplica as existentes.
- `generated/prisma` vem do `postinstall` e fica fora do git; se faltar, rode `npx prisma generate`.

## Conventions that differ from defaults

- O login protege tudo em `proxy.ts` (não existe `middleware.ts`); rota nova já nasce protegida. Só exceções vão lá.
- Rotas de dados envolvem o corpo em `handle()` de `lib/db.ts`; o banco vem de `getPrisma()` e `currentWorkspaceId()`.
- Erro esperado de rota é `throw new ApiError(mensagem, status)` e o corpo JSON é lido com `jsonBody(req)`, ambos de `lib/api-error.ts`. `generate` e `analyze` fecham o `catch` com `errorResponse`.

## Known pitfalls

- `/api/generate`, `/api/analyze`, `POST /api/publications` e os jobs respondem 200 na hora e mandam espaços até terminar (`withKeepAlive`, por causa do 504 do proxy). Erros vão no corpo como `{ error }`: leia o corpo, não o status. Na tela, leia essas respostas com `readKeepAliveJson` (e `errorFrom` para as demais) de `lib/api-client.ts`; para as outras rotas use `apiJson`.
- Não existe foto padrão. Se nenhuma IA de imagem entrega a imagem, `/api/generate` responde `{ error, imageError: true, texto }` (o texto já escrito vai junto, sem a marca); a tela lê isso como `ImageFailedError` em `lib/generate/screen-request.ts`, mostra `ImageFailureBlock` e não salva nada. Posts antigos gravados com `PLACEHOLDER_IMAGE_PROVIDER` (`lib/publishing/constants.ts`) são recusados na publicação.
- `mariadb` em `package.json` é exato e tem de ser a versão que `@prisma/adapter-mariadb` pede (veja `npm view @prisma/adapter-mariadb dependencies`); ao subir um, suba o outro, senão o `node_modules` fica com duas cópias do driver. O `npm audit` ainda lista `prisma`, `@prisma/config` e `effect` (CLI de desenvolvimento); a correção só vem com o Prisma 8, hoje em RC.
- `allowPublicKeyRetrieval` em `lib/prisma.ts` é de propósito (MySQL 8 com `caching_sha2`); não remova.

<!-- /bmad:context -->
