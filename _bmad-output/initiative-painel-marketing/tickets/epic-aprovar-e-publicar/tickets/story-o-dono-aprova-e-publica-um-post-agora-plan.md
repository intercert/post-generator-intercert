---
title: 'O dono aprova e publica um post agora'
type: feature
ticket: '2.1'
created: '2026-12-14'
status: built
baseline_revision: 'dfb39e282ab1663bcc51bef0f930276d2ad6892a'
route: full
route_source: auto
risk: high
review: thorough
review_source: auto
lenses_ran: []
review_loop_iteration: 0
context: ['_bmad-output/arch-painel-marketing/arch-painel-marketing.md', 'prisma/schema.prisma', 'proxy.ts', 'lib/calendar.ts', 'lib/keepalive.ts', 'lib/publishing/instagram-account.ts', 'lib/publishing/instagram-meta.ts']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-05, E02-REQ-06, E02-REQ-07, E02-REQ-08, E02-REQ-09, E02-REQ-10, E02-REQ-11, OKR-1, OKR-3, INV-1, INV-2, INV-3, INV-4, INV-5

**Problem:** O painel conecta a conta do Instagram, mas não publica. A Meta só aceita JPEG por URL pública, e a rota de imagem atual exige login.

**Approach:** Tabela `Publication`; JPEG por `sharp`; endereço público assinado e de validade curta; serviço de publicação sobre o provedor da Meta (limite, contêiner, espera, publicar); rota `POST /api/publications` com keep-alive; botão "Aprovar e publicar agora" na tela de resultado.

## Boundaries & Constraints

**Always:** INV-1: só uma pessoa logada aprova; nada publica sem aprovação. INV-2: token só no servidor; nem token, nem URL assinada, nem valor cifrado em log ou resposta. INV-3: cada rota chama `currentWorkspaceId()` por pedido. INV-4: falha deixa a publicação `falhou` com o motivo, o item do calendário continua `gerado` e a tela mostra o motivo. INV-5: a única exceção pública é `/api/public/media/`. O caminho assinado não termina em extensão de imagem. O `creation_id` é gravado antes de `media_publish`. Texto, interface e comentários em português com acentos. Testes sem banco, rede nem chave de API.

**Never:** Não conectar ao banco do dono nem ler o `.env` dele; migração gerada sem banco. Não publicar de verdade nos testes. Não agendar, não criar job, não tentar de novo sozinho (2.2). Não publicar story, carrossel nem reels. Não mudar o JSON de `/api/generate` e `/api/og`, `currentWorkspaceId()`, nem a rota `app/api/posts/[date]/image`. Não instalar pacote além do `sharp` já declarado. Não fazer push.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E02-REQ-01 | Aprovar | Post salvo do dia e conta conectada | Publicação `aprovada` com `approvedAt`, do workspace atual | Sem erro |
| E02-REQ-02 | JPEG | PNG do post | JPEG válido, mesmas dimensões, guardado na publicação | Sem erro |
| E02-REQ-03 | Publicar | Meta simulada aceita | Contêiner com URL assinada e legenda, espera `FINISHED`, `media_publish` com o `creation_id` | Sem erro |
| E02-REQ-04 | Endereço assinado | Válido, vencido, adulterado | 200 `image/jpeg`; 403; 403 | 403 sem detalhes |
| E02-REQ-05 | Login | Pedido sem sessão a qualquer rota fora de `/login`, `/api/login`, `/api/public/media/` | 401 ou redirecionamento | Sem erro |
| E02-REQ-06 | Postado | Meta confirma | Publicação `publicada` com `mediaId`; item do calendário `postado`; mesma transação | Sem erro |
| E02-REQ-07 | Falha | Meta recusa | Publicação `falhou` com o motivo; item `gerado` | Resposta com o motivo |
| E02-REQ-08 | Duplicada | Post com publicação `publicando` ou `publicada` | Recusada (409); Meta não é chamada | 409 com explicação |
| E02-REQ-09 | Limite | `quota_usage` no total | Recusada antes do contêiner (429), com "tente de novo daqui a até 24 horas" | 429 |
| E02-REQ-10 | Só pessoa | Segredo de job sem sessão | Não aprova (rota atrás do login) | 401 |
| E02-REQ-11 | Tempo | Publicação concluída | `publishedAt` gravado | Sem erro |
| INV-4 | Falha no meio | Contêiner criado, `media_publish` falha | `creation_id` já gravado; `falhou` com motivo | Motivo na resposta |
| INV-2 | Sem rastro | Qualquer resposta ou erro | Sem token, sem valor cifrado, sem URL assinada | Sem erro |
| Guarda | Sem conta, conta vencida, sem `PUBLIC_BASE_URL`, sem post, legenda acima de 2.200, story | Recusado antes de qualquer chamada à Meta | 400, 404 ou 503 com o que falta | Mensagem em português |

</frozen-after-approval>

## Code Map

- `prisma/schema.prisma` -- ganha `PublicationEstado` e `Publication` (workspaceId, date, slot, igUserId, legenda, jpeg, estado, creationId, mediaId, motivo, approvedAt, agendadaPara, publishedAt).
- `lib/publishing/types.ts`, `instagram-meta.ts` -- interface e implementação do provedor; `verificarConta` já existe, ganham `lerLimite`, `criarConteiner`, `statusConteiner`, `publicarConteiner`.
- `lib/publishing/instagram-account.ts` -- `AccountRepo.find` e `readStoredToken` já entregam conta e token.
- `lib/publishing/token-vault.ts` -- `readEncryptionKey`; a chave da assinatura é derivada dela.
- `lib/post-rows.ts`, `lib/formats.ts` -- `Post` e os formatos de feed.
- `lib/keepalive.ts` -- `withKeepAlive`; `lib/db.ts` -- `handle`, `currentWorkspaceId`.
- `proxy.ts` -- login; ganha a exceção de `/api/public/media/`.
- `app/_home/ResultPanel.tsx`, `app/page.tsx`, `lib/post-store.ts`, `lib/use-calendar.ts` -- tela de resultado, legenda salva e `calendarStore.refresh()`.

## Tasks & Acceptance

**Execution:**
- [ ] `prisma/schema.prisma` e migração `publicacao` -- modelo e SQL por `migrate diff`, sem banco -- AD-4
- [ ] `lib/publishing/media-token.ts` -- assinar e verificar `<validade>-<assinatura>` com HMAC derivado da chave de cifra -- E02-REQ-04
- [ ] `lib/publishing/types.ts` e `instagram-meta.ts` -- limite, contêiner, status e publicar; erros da Meta viram `ApiError` sem o token -- E02-REQ-03, E02-REQ-09
- [ ] `lib/publishing/jpeg.ts` -- PNG para JPEG com `sharp`, fundo branco, qualidade 90 -- E02-REQ-02
- [ ] `lib/publishing/publish.ts` -- serviço com repositório, provedor, `toJpeg` e `sleep` injetáveis -- E02-REQ-01, 03, 06 a 09, 11, INV-4
- [ ] `lib/publishing/publication-repo.ts` -- repositório Prisma; transação publicada + `postado`; `claim` atômico -- E02-REQ-06, 08
- [ ] `app/api/publications/route.ts` -- `POST` aprova e publica com keep-alive; `GET` devolve a última publicação do dia -- E02-REQ-01, 03, 10
- [ ] `app/api/public/media/[id]/[token]/route.ts` e `proxy.ts` -- serve o JPEG verificando a assinatura; exceção única no proxy -- E02-REQ-04, 05
- [ ] `app/_home/PublishBlock.tsx`, `ResultPanel.tsx`, `app/page.tsx` -- botão, estado e motivo; recarrega o calendário -- E02-REQ-01, 07
- [ ] testes de cada módulo, da rota, da rota pública e do `proxy.ts` -- cada linha da matriz, com Meta, banco e `sharp` onde couber
- [ ] `.env.example`, `AGENTS.md`, diário, funcionalidades -- documentar `PUBLIC_BASE_URL` e a migração

**Acceptance Criteria:**
- E02-REQ-05: IF o pedido não traz login e a rota não é `/login`, `/api/login` nem `/api/public/media/`, THEN o painel shall recusar o pedido, provado por teste do `proxy.ts`.
- INV-2: Nenhuma resposta, mensagem de erro ou log dos testes contém o token, o valor cifrado ou a URL assinada.
- Os 153 testes que já existem continuam verdes; `npm run typecheck` e `npm run lint` terminam com código 0 (só o aviso antigo do `Sidebar.tsx`); `next build` compila.

## Implementation Notes

- Feito na ordem do plano, sem subagentes. Arquivos novos: `lib/publishing/{media-token,jpeg,publish,publication-repo,constants}.ts`, `app/api/publications/route.ts`, `app/api/public/media/[id]/[token]/route.ts`, `app/_home/PublishBlock.tsx` e os testes. Mudaram: `prisma/schema.prisma`, `proxy.ts`, `lib/publishing/{types,instagram-meta,instagram-account}.ts`, `app/page.tsx`, `.env.example`, `AGENTS.md`.
- `PUBLISHABLE_FORMATS` e `CAPTION_LIMIT` ficaram em `constants.ts`, sem imports de servidor, para a tela os usar sem levar `node:crypto` ao navegador.
- `connectAccount` passou a pedir só `Pick<PublishingProvider, 'verificarConta'>`, porque a interface ganhou métodos.
- Achado na revisão (E02-REQ-08): dois cliques quase juntos passariam pela checagem de duplicada e publicariam duas vezes. Depois do `claim`, o serviço confere de novo (`blocking` com `exceptId`); se vir outra publicação em andamento, desiste e marca `falhou`. Teste novo.
- Falha em `media_publish` por rede ou resposta ilegível é ambígua; o motivo manda conferir o Instagram antes de tentar de novo.
- A rota pública acha a publicação só pelo id (a empresa vem da linha); a assinatura é o controle, e ela recusa tudo igual (403).
- Limite conhecido: a legenda é salva (`PATCH`) antes de publicar, mas a função `updatePostCaption` engole erro de rede; se o PATCH falhar, o servidor publica a legenda antiga. Aceito nesta história.
- Não testado com a Meta de verdade nem com o banco real; `next build` compila.

## Plan Change Log

## Review Triage Log

Revisão feita pelo próprio construtor, sobre o diff inteiro (sem revisores independentes). Contagem: 0 alta, 1 média, 1 baixa.

| Veredito | Rota | Evidência e ação |
|---|---|---|
| média, confirmada | patch | Publicação dupla por dois cliques juntos (E02-REQ-08). Segunda checagem depois do `claim`; teste no serviço. |
| baixa, aceita | sem ação | `updatePostCaption` engole erro: legenda antiga pode ser publicada se o PATCH falhar. Anotada nas notas. |
| ok | sem ação | Matriz do plano: todas as linhas têm teste que rodou (`publish`, `instagram-meta`, `media-token`, `jpeg`, rotas e `proxy`). INV-2: testes varrem respostas e logs atrás do token. |

## Design Notes

- Fluxo de `aprovarEPublicar`: valida (conta `conectada`, `PUBLIC_BASE_URL` https, post existe, formato de feed, legenda até 2.200, nada `publicando`/`publicada` no dia) → lê o limite → gera o JPEG → cria `aprovada` → `claim` (`aprovada`→`publicando`, atômico) → contêiner → grava `creationId` → espera `FINISHED` (cerca de 60 s) → `media_publish` → transação `publicada` + `postado`. Qualquer erro depois do `claim` vira `falhou` com o motivo.
- Falha de rede em `media_publish` é ambígua (pode ter publicado): o motivo manda conferir o Instagram antes de tentar de novo.
- Assinatura: `<validade em segundos>-<hex HMAC-SHA256("media:<id>:<validade>")>`, chave derivada de `TOKEN_ENCRYPTION_KEY`; validade de 1 hora; comparação em tempo constante.
- A rota pública acha a publicação só pelo id (a empresa vem da linha); com assinatura inválida ou vencida devolve 403 igual, sem dizer qual.

## Verification

**Commands:**
- `npm test` -- expected: todos passam, os 153 atuais mais os novos
- `npm run typecheck` -- expected: código 0
- `npm run lint` -- expected: código 0, só o aviso antigo
- `npx prisma validate` -- expected: schema válido
- `npx next build` -- expected: compila, com `/api/publications` e `/api/public/media/[id]/[token]` na lista

**Manual checks (if no CLI):**
- A cargo do dono, com o app no servidor de endereço público: definir `PUBLIC_BASE_URL`, aplicar as migrações, abrir um post salvo, clicar "Aprovar e publicar agora" e ver o post em `@intercertsolucoes`; o item vira `postado`. Apagar o post de teste no Instagram depois.
