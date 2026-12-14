---
title: "Arquitetura do painel de marketing: primeira entrega (Instagram)"
template: arch-spine
label: "Architecture Spine"
version: 1.0.0
status: draft
created: "2026-12-14"
updated: "2026-12-14"
sources:
  - "_bmad-output/prd-painel-marketing/prd-painel-marketing.md (commit b2f4e47)"
  - "_bmad-output/roteiro.md"
  - "AGENTS.md, prisma/schema.prisma, lib/db.ts, lib/auth.ts, proxy.ts, lib/ai-clients.ts, lib/keepalive.ts, lib/generate/, app/api/posts/, package.json"
  - "Documentação da Meta, lida nos resultados de busca em 2026-12-14 (lista na seção Fatos externos)"
---

# Arquitetura do painel de marketing: primeira entrega (Instagram)

Escrito em modo rápido, sem perguntas ao dono. Toda decisão minha está marcada com `[ASSUMPTION: ...]`. O documento cobre a primeira entrega (E01, E02 e E03) e deixa ganchos para E04 a E08, sem desenhar tabelas dessas fases. Nada foi implementado, e nenhuma migração foi criada.

## Table of Contents

- [Context and inherited invariants](#context-and-inherited-invariants)
- [Fatos externos verificados](#fatos-externos-verificados)
- [Coupling radar](#coupling-radar)
- [Design paradigm and boundaries](#design-paradigm-and-boundaries)
- [AI and probabilistic boundaries](#ai-and-probabilistic-boundaries)
- [Invariants and decisions](#invariants-and-decisions)
- [Consistency conventions](#consistency-conventions)
- [Stack](#stack)
- [Structural seed and operations](#structural-seed-and-operations)
- [Contract index](#contract-index)
- [Capability map](#capability-map)
- [Para a Sofia fatiar](#para-a-sofia-fatiar)
- [Explicitly deferred decisions](#explicitly-deferred-decisions)
- [Open questions](#open-questions)

## Context and inherited invariants

Base: o [PRD do painel](../prd-painel-marketing/prd-painel-marketing.md) e o [roteiro](../roteiro.md). O código é o do commit `8aabac7`, já reestruturado (S1 a S7).

**Metas que as decisões precisam respeitar** (faixas do PRD):

| Meta | Passável | Bom |
|---|---|---|
| Publicado pelo painel (OKR-1) | 50% | 80% |
| Insights em dia (OKR-2) | 70% em até 24 h | 90% em até 24 h |
| Do gerado ao ar (OKR-3) | mediana até 24 h | mediana até 2 h |
| Custo registrado (OKR-4) | 80% | 95% |

**Invariantes herdadas:** aprovação humana (INV-1), segredos no servidor (INV-2), uma empresa por pedido (INV-3), falha visível (INV-4), login em tudo (INV-5), token vencido (INV-6).

**Convenções do código que este desenho ratifica** (lidas no código):

- `proxy.ts` protege tudo; só exceções são listadas lá. O matcher **deixa passar sem login** qualquer caminho que termine em `.png`, `.jpg`, `.js`, `.css` e similares.
- As rotas de dados usam `handle()` (`lib/db.ts`), `ApiError` e `jsonBody` (`lib/api-error.ts`). As rotas lentas respondem 200 na hora com `withKeepAlive` e levam o erro no corpo.
- `currentWorkspaceId()` devolve a empresa `default` e guarda o id numa variável do módulo (`cachedWorkspaceId`).
- O login é um e-mail e uma senha únicos do ambiente (`lib/auth.ts`), com cookie assinado.
- `Post.image` é `LongBlob` no MySQL, servida por `app/api/posts/[date]/image` (atrás do login).

**Há três correções ao PRD**, nascidas da verificação na documentação da Meta (ver [Fatos externos](#fatos-externos-verificados)). John deve ajustar o PRD:

1. O PRD diz que o Instagram precisa estar ligado a uma página do Facebook. Isso vale só para o login pelo Facebook. Com o **login do Instagram**, a conta profissional (Business ou Creator) basta, sem página.
2. OQ-2 do PRD: para a conta do próprio dono, o app **não precisa de revisão da Meta** (acesso padrão). Contas de terceiros exigem acesso avançado, revisão do app e verificação da empresa. Isso empurra a revisão para E06 e E07.
3. Um app só pode usar um tipo de login, o do Instagram ou o do Facebook. A escolha vira a AD-1.

**Revisão de 2026-12-14, depois do teste real com a Meta** (ver [diário](../registro/diario.md)): o painel do dono só ofereceu o caminho do Meta Business Suite (login do Facebook), que entrega um token de usuário de sistema `EAA`. Esse caminho funcionou no teste. A AD-1 e a AD-3 foram reescritas para ele, e o agendamento entrou na AD-4 e na AD-5. As correções 1 e 3 acima passam a valer só se o dono mudar para o login do Instagram.

## Fatos externos verificados

Lidos nos resultados de busca (os trechos das páginas oficiais da Meta); **as páginas não foram abertas por inteiro**. `[ASSUMPTION: os trechos estão corretos; confirmar na documentação ao implementar E01]`

| Fato | Situação | Fonte |
|---|---|---|
| A Meta busca a imagem por uma URL pública, no momento da tentativa de publicar | Confirmado | [Content Publishing](https://developers.facebook.com/docs/instagram-platform/content-publishing/) |
| Só JPEG é aceito para imagem | Confirmado | mesma página |
| Publicar é em dois passos: criar o contêiner (`/<IG_ID>/media` com `image_url`) e publicar (`/<IG_ID>/media_publish` com `creation_id`); o contêiner expira em 24 h | Confirmado | [IG User Media](https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media/) |
| Limite de publicações por API em 24 h | **Divergente na documentação** (100 contra 50). **No teste real, a conta do dono devolveu 100.** Não fixar o número; consultar `content_publishing_limit` antes de publicar | [Content Publishing Limit](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/content_publishing_limit.md) |
| Token de longa duração vale 60 dias; renova em `graph.instagram.com/refresh_access_token` se tiver ao menos 24 h e ainda não tiver vencido; token vencido não renova | Confirmado | [Refresh Access Token](https://developers.facebook.com/docs/instagram-platform/reference/refresh_access_token/) |
| A troca do token curto pelo longo roda no servidor (usa o segredo do app) | Confirmado | [Business Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login) |
| Login do Instagram: sem página do Facebook; insights e publicação disponíveis; um app usa um só tipo de login | Confirmado | [Visão geral](https://developers.facebook.com/docs/instagram-platform/overview/) |
| Para contas próprias, o acesso padrão basta, sem revisão; contas de terceiros exigem acesso avançado, revisão e verificação da empresa | Confirmado | [App Review](https://developers.facebook.com/documentation/instagram-platform/app-review) |
| Para conta própria, não é preciso implementar o fluxo de login: dá para gerar o token de longa duração no painel do app | Confirmado | mesma página |
| Insights de post de feed: existem `reach`, `saved` e `shares`; `views` está marcado "em desenvolvimento" | Parcial | [Media Insights](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights) |
| Nome exato da permissão de publicar | **Inconsistente** entre páginas (`instagram_business_content_publish` e `..._publishing`); conferir no painel do app | App Review e changelog |
| Limite de legenda, tamanho e proporção da imagem, janela mínima para coletar insights | **Não verificado** | |
| **Teste real (2026-12-14), conta do dono:** a Meta aceitou criar o contêiner com um JPEG por URL e o contêiner chegou a `FINISHED`; o limite devolvido foi 100 em 24 h | **Verificado** | script do passo 0 |
| **Teste real:** criar contêiner com `scheduled_publish_time` foi recusado com o erro 3, "User must be on whitelist". Sem agendamento por API para este app: o painel agenda sozinho | **Verificado** (não se sabe qual parâmetro causou o erro) | script do passo 0 |
| **Teste real:** o token do painel do dono começa com `EAA` (usuário de sistema do Business Suite), traz `instagram_basic`, `instagram_content_publish`, `instagram_manage_comments` e `instagram_manage_messages`, e **não** lista páginas do Facebook (`/me/accounts` vazio). A conta do Instagram é lida pelo **ID numérico** | **Verificado** | script do passo 0 |
| Prazo de validade e renovação do token de usuário de sistema | **Não verificado** | |
| **Publicar de verdade** (`media_publish`) | **Ainda não provado**; a primeira fatia de E02 prova | |
| Um relato em fórum diz que a publicação falhou com "Authorization Error" para todas as contas desde 23/05/2026, e outro que pedidos de insights deram erro 400 em maio de 2026 | **Não verificado** (uma só fonte, fórum); por isso a primeira tarefa de E01 é um teste real de ponta a ponta | [Fórum Meta](https://developers.facebook.com/community/threads/2162512441262894/) |

## Coupling radar

Padrões que cruzam épicos, tirados das notas `Saved for this epic` do PRD:

| Sinal | Onde veio | O que o desenho faz |
|---|---|---|
| Imagem precisa ser pública e em JPEG | E02 | AD-2 |
| `currentWorkspaceId()` e login únicos | E06 | AD-6; E01 a E03 já nascem sem depender do valor em memória |
| Estado do token e da publicação mudam em segundo plano | E01, E02, E03 | AD-5 (rotas de job e tabela de estado) |
| Provedor e custo de IA por chamada | E04 | AD-7 (só o gancho) |
| Nomes dos agentes a definir | E05 | Fora do desenho; AD-8 só fixa o que um agente nunca pode fazer |

## Design paradigm and boundaries

**Paradigma:** monólito Next.js em camadas finas, que já é o app. Rotas finas em `app/api/`, regras em `lib/`, banco pelo Prisma. Nenhum serviço novo. `[ASSUMPTION: um só processo e um só banco bastam; nada aqui exige fila externa nem micro-serviço]`

**Fronteiras novas**

| Módulo | Dono de | Não pode |
|---|---|---|
| `lib/publishing/` | A interface do provedor de publicação e a implementação do Instagram (AD-1) | Ler cookies ou sessão; chamar IA |
| `lib/publishing/token-vault.ts` | Cifrar, decifrar e renovar tokens (AD-3) | Devolver o token a qualquer rota que responda ao navegador |
| `lib/publishing/media-token.ts` | Assinar e verificar a URL pública da imagem (AD-2) | Servir imagem sem verificar a assinatura |
| `lib/jobs/` | Tarefas de segundo plano idempotentes (AD-5) | Guardar estado em memória do processo |
| `lib/generate/` (existente) | Texto e arte do post | Conhecer o Instagram |

**Responsabilidade das entidades**

- Empresa, marca, calendário e post: como hoje.
- Conta Instagram, publicação e insight: novos, criados em E01 a E03, sempre com `workspaceId`.
- O status do item do calendário passa a ser derivado: `postado` vem só de uma publicação concluída (AD-4).

```mermaid
flowchart TD
  UI[Telas do painel] --> API[Rotas em app/api]
  JOB[Agendador externo] -->|segredo| JR[Rotas de job]
  API --> PUB[lib/publishing]
  JR --> PUB
  PUB --> VAULT[token-vault]
  PUB --> MEDIA[media-token]
  PUB -->|Graph API| META[Instagram]
  META -->|busca a imagem| PM[Rota pública de mídia]
  PM --> MEDIA
  API --> GEN[lib/generate]
  GEN --> IA[OpenAI, Gemini, Claude]
  API --> DB[(MySQL)]
  JR --> DB
  PUB --> DB
```

A seta de dependência vai sempre para baixo: telas e rotas conhecem `lib/`; `lib/publishing` não conhece rotas nem telas.

**Telemetria que prova as metas:** `Publication` guarda `createdAt`, `approvedAt` e `publishedAt` (OKR-1 e OKR-3); `PostInsight` guarda `collectedAt` (OKR-2). Nenhum painel novo é necessário para medi-los.

## AI and probabilistic boundaries

Inclui, porque a IA gera o conteúdo que será publicado.

- **O código decide o que é crítico:** login, aprovação, estado da publicação, token e chamada à Meta ficam em código determinístico. A IA só propõe texto e arte.
- **Nenhuma IA publica.** A rota de aprovar só aceita a sessão de uma pessoa (AD-8). O agente da E05 poderá criar rascunhos, nunca aprovar nem publicar.
- **Quando a IA falha:** o fallback entre provedores de texto já existe. A imagem de fallback do Unsplash continua como está até a decisão do dono (OQ-5 do PRD).
- **Limites de gasto e de laço** (máximo de turnos, de chamadas de ferramenta e teto diário por empresa): **adiados para E04 e E05**, que são donos do custo e dos agentes. Esta entrega não adiciona chamada de IA nova.
- **Isolamento por empresa:** toda leitura de dados que alimente um prompt filtra por `workspaceId` no código, nunca no texto do prompt (INV-3).

## Invariants and decisions

### AD-1 — Provedor de publicação atrás de uma interface própria

- **Binds:** E01, E02, E03.
- **Prevents:** chamadas à API da Meta espalhadas por rotas e telas; trocar de rede ou de tipo de login exigir reescrever o painel.
- **Rule:** O painel shall chamar a Meta somente por `PublishingProvider` (`conectar`, `renovar`, `publicarImagem`, `lerInsights`). A primeira implementação usa a **API do Instagram com login do Facebook** (`graph.facebook.com`), com o ID numérico da conta do Instagram guardado em `InstagramAccount`.
- **Why:** é o único caminho que o painel do dono ofereceu e o teste real provou (contêiner criado, limite lido). Como o app só usa um tipo de login, a interface limita o custo de trocar depois, caso a Meta passe a oferecer o login do Instagram (`IGAA`).
- **Rejeitadas:** login do Instagram (`graph.instagram.com`; o token `IGAA` não apareceu no painel do dono, motivo não investigado); ferramenta pronta de agendamento (Buffer e similares: custo por conta, dependência externa e pouco controle sobre INV-1).

### AD-2 — Imagem para a Meta: JPEG derivado e URL pública assinada

- **Binds:** E02.
- **Prevents:** abrir a rota de imagem atual (INV-5); a Meta receber PNG; um `.jpg` público sem verificação.
- **Rule:** WHEN o dono aprova um post, o painel shall gerar um JPEG a partir do PNG do `Post` e guardá-lo junto da publicação. O painel shall servir esse JPEG só por `/api/public/media/<publicationId>/<assinatura>`, com assinatura HMAC (`lib/publishing/media-token.ts`) e validade curta. Essa é a única rota pública além de `/login` e `/api/login`.
- **Why:** a Meta só aceita JPEG e busca a imagem por URL pública. O matcher do `proxy.ts` deixa passar sem login tudo que termina em `.jpg`, então a assinatura dentro da rota é o único controle: o caminho **não** termina em extensão de imagem. `[ASSUMPTION: validade de 1 hora e um JPEG por publicação]`
- **Rejeitadas:** armazenamento de objetos (S3 e similares: infraestrutura nova sem necessidade com um cliente só; revisitar em E06); tornar pública a rota de imagem atual (viola INV-5 e expõe todos os posts); mandar a imagem em base64 (a Meta pede URL).
- **Dependência:** converter PNG em JPEG exige a biblioteca `sharp`. Ela existe em `node_modules` (0.35.5) só porque o Next a traz; não está em `package.json`. Passar a depender dela é uma instalação que **o dono precisa aprovar** (OQ-A3).

### AD-3 — Tokens cifrados no banco; conexão em duas etapas

- **Binds:** E01, E06.
- **Prevents:** token em texto puro; token chegando ao navegador (INV-2); conta vencida sem aviso (INV-6).
- **Rule:** O painel shall guardar o token e o ID numérico da conta do Instagram em `InstagramAccount`, o token cifrado com AES-256-GCM e uma chave `TOKEN_ENCRYPTION_KEY` do ambiente do servidor. A rota que lista contas shall devolver só um objeto sem o token (tipo de saída próprio, não o registro do Prisma). A renovação shall ocorrer pelo job (AD-5) quando faltarem 30 dias para vencer. `[ASSUMPTION: renovar na metade da vida, 30 dias antes]` O estado da conta é `conectada`, `perto_de_vencer` (menos de 10 dias), `vencida` ou `revogada`.
- **Conexão em duas etapas:** a primeira fatia de E01 guarda o **token de usuário de sistema** do painel da Meta por uma tela do painel protegida pelo login, nunca pelo chat, porque é o caminho provado e o mais curto até o primeiro post. `[ASSUMPTION: o dono aceita isto como atalho; ele pediu só o login, mas o login do cliente depende do fluxo OAuth, que ainda não foi testado]` Logo depois, E01 ganha o botão "Conectar com a Meta" (OAuth do login do Facebook para empresas), que o dono quer como forma de conectar, e o que vale para contas de terceiros (R-31) cabe a E06.
- **Validade do token:** o token de usuário de sistema não segue o prazo de 60 dias; a validade e a renovação **não foram verificadas**. O estado da conta (`conectada`, `perto_de_vencer`, `vencida`, `revogada`) e o job de renovação ficam como estão e se ajustam depois da verificação.
- **Rejeitadas:** token em variável de ambiente (impede várias contas e várias empresas); serviço de chaves gerenciado (exagero hoje); OAuth já na E01 (exige URL de retorno pública e mais trabalho, sem ganho para um dono só).

### AD-4 — Três tabelas novas, todas com `workspaceId`, e status derivado

- **Binds:** E01, E02, E03.
- **Prevents:** dados de uma empresa visíveis a outra; publicar duas vezes o mesmo post; o calendário e a publicação divergirem.
- **Rule:** O banco shall ganhar `InstagramAccount`, `Publication` e `PostInsight`, cada uma com `workspaceId` indexado e `onDelete: Cascade` para a empresa. A publicação segue `rascunho`, `aprovada`, `agendada` (com a data e hora em `agendadaPara`), `publicando`, `publicada` ou `falhou`. O painel shall gravar o `creation_id` da Meta **antes** de chamar `media_publish`. IF uma publicação já está em `publicando` ou `publicada` para o mesmo post, THEN o painel shall recusar outra. O status `postado` do item do calendário shall mudar na mesma transação que marca a publicação como `publicada`; `agendado` continua manual. `PostInsight` guarda coletas sucessivas (uma linha por coleta), não só a última. `[ASSUMPTION: histórico de coletas]`
- **Migração:** uma migração por épico, criada com `npx prisma migrate dev --name <descricao>`, por exemplo `instagram_conta` (E01), `publicacao` (E02), `insights` (E03). Colunas e tipos são definidos em cada `arch-epic`.
- **Rejeitadas:** guardar o estado dentro de `Post` (mistura o conteúdo com o ciclo de publicação e impede republicar); `postado` como valor livre digitado (já causa divergência hoje).

### AD-5 — Segundo plano sem fila: rotas de job com segredo e tabela de estado

- **Binds:** E01, E02, E03.
- **Prevents:** temporizadores dentro do processo (morrem no reinício e duplicam com mais de uma instância); uma publicação perdida no meio.
- **Rule:** O painel shall rodar renovação de token e coleta de insights em rotas `POST /api/jobs/<nome>`, protegidas por `JOBS_SECRET` (comparação em tempo constante) e **não** pelo login. Cada rota shall ser idempotente e processar todas as empresas, uma por vez, usando o `workspaceId` de cada conta. Um agendador externo chama as rotas: a cada 6 horas para insights (`[ASSUMPTION: 6 h, para o OKR-2 Bom de 90% em 24 h]`) e uma vez por dia para renovar token. A publicação imediata roda no pedido de "Aprovar e publicar", com `withKeepAlive`. A publicação **agendada** roda no job `POST /api/jobs/publicar-agendadas`, chamado a cada poucos minutos, que publica o que estiver `agendada` com a hora vencida `[ASSUMPTION: a cada 5 minutos]`, e o estado `publicando` mais o `creation_id` permitem retomar. IF o processo cair em `publicando`, THEN o job de varredura shall consultar a Meta e fechar a publicação como `publicada` ou `falhou`.
- **O que muda conforme a hospedagem (OQ-7 do PRD, aberto):**

| Hospedagem | O agendador |
|---|---|
| Servidor fixo (VPS) | `cron` do sistema chamando a rota com `curl` |
| Serverless (por exemplo Vercel) | Agendamentos da plataforma chamando a rota; respeitar o tempo máximo da função |
| Sem opção alguma | Botão "Atualizar insights" na tela, que chama a mesma rota (vale em qualquer caso) |

- **Rejeitadas:** BullMQ com Redis (infraestrutura nova); processo de trabalho separado (exige servidor fixo; adiar até haver volume); `setInterval` no app.

### AD-6 — Trilha para várias empresas: sem cache de empresa no código novo

- **Binds:** E01 a E03 (regra), E06 (troca).
- **Prevents:** retrabalho nas tabelas novas quando entrar o multi-tenant; vazamento por variável de módulo.
- **Rule:** O código novo shall obter a empresa chamando `currentWorkspaceId()` a cada pedido e nunca guardá-la em variável de módulo, nem receber de fora o id de outra empresa. Os jobs (sem pedido) shall obter o `workspaceId` da linha que processam. Em E06, `currentWorkspaceId()` passa a ler a empresa da sessão; o login único de `lib/auth.ts` dá lugar a usuários e o cookie passa a levar `userId` e `workspaceId`. A assinatura da função não muda, então as rotas novas não mudam.
- **Rejeitadas:** passar `workspaceId` como parâmetro em tudo agora (muita mudança sem ganho hoje); adotar uma biblioteca de autenticação já (decisão de E06).
- **Atenção:** `cachedWorkspaceId` em `lib/db.ts` é uma armadilha para E06 e precisa sair antes de existir mais de uma empresa. Está fora desta entrega.

### AD-7 — Gancho de IA por tarefa e custo

- **Binds:** E04.
- **Prevents:** chamadas de IA novas fora de `lib/generate/` e `lib/ai-clients.ts`; custo invisível (OKR-4).
- **Rule:** Todo código novo que chame IA shall passar por `lib/ai-clients.ts` e informar uma tarefa nomeada (`texto-post`, `imagem-post`, `analise-marca`; novas tarefas entram com E05). Nenhum código das E01 a E03 chama IA. A tabela de uso e o registro de custo são definidos em E04.
- **Rejeitadas:** gateway de IA de terceiros agora (não avaliado; custo e dependência a decidir em E04).

### AD-8 — Só uma pessoa aprova

- **Binds:** E02, E05.
- **Prevents:** publicação disparada por job, por agente ou por chamada sem sessão (INV-1).
- **Rule:** A rota de aprovar shall aceitar somente a sessão de uma pessoa logada, nunca o `JOBS_SECRET`. A rota de publicar shall aceitar só publicações em `aprovada`. O registro shall guardar `approvedAt` e, a partir de E06, o `userId`.
- **Rejeitadas:** interruptor de "publicar sozinho" (contraria a regra "nunca" do PRD).

## Consistency conventions

| Assunto | Convenção |
|---|---|
| Nomes novos | Modelos em inglês e campos em português, como o schema atual (`Post`, `CalendarEntry`, `usadoEm`) `[ASSUMPTION: manter esse padrão misto]` |
| Rotas | `app/api/<recurso>/...`; jobs em `app/api/jobs/<nome>`; pública só `app/api/public/media/...` |
| Erros | `ApiError` e `jsonBody`; rotas lentas com `withKeepAlive` e erro no corpo; mensagens em português com acentos |
| Banco | `getPrisma()` e `currentWorkspaceId()`; toda consulta filtra por `workspaceId` |
| Datas | `YYYY-MM-DD` para dias do calendário (como hoje); instantes como `DateTime` do Prisma, em UTC |
| Segredos | Só em variáveis de ambiente do servidor; novas: `TOKEN_ENCRYPTION_KEY`, `JOBS_SECRET`, `PUBLIC_BASE_URL`, `INSTAGRAM_APP_ID` e `INSTAGRAM_APP_SECRET` (a partir de E06) |
| Falhas visíveis (INV-4) | Cada falha grava uma mensagem em português na publicação e a tela a mostra |
| Testes | Vitest sem rede, sem banco e sem chave; a Meta é simulada, como as IAs em `app/api/generate/route.test.ts` |
| Logs | Nunca registrar token, `JOBS_SECRET` nem URL assinada |

## Stack

Versões lidas de `package.json` e do `node_modules`; **não consultei a web** para versões, porque esta entrega não pede nenhuma nova, exceto `sharp` (AD-2).

| Nome | Versão |
|---|---|
| Next.js | 16.4.6 |
| React | 19.3.0 |
| Prisma e adaptador MariaDB | 7.10.1 |
| `mariadb` | 3.5.4 (exata) |
| TypeScript | ^5 |
| Vitest | 5.1.2 |
| `openai`, `@google/genai`, `@anthropic-ai/sdk` | 7.33.0, 2.29.1, 0.134.0 |
| Node | `^22.13.0 ou >=24` (local: 24.15.0) |
| `sharp` | 0.35.5 no `node_modules`, **não declarada**; AD-2 propõe declará-la |
| API do Instagram | Versão do Graph a fixar em E01 (**não verificada**) |

## Structural seed and operations

**Ambientes.** Desenvolvimento local e produção. Para testar a publicação, a Meta precisa alcançar a URL da imagem: o desenvolvimento local exige um túnel HTTPS, ou testar já no servidor. `[ASSUMPTION: a hospedagem de produção tem um endereço HTTPS público]` (OQ-7)

**Operação**

- **Cópia de segurança:** o `Post.image` e os novos registros ficam no MySQL; a política de backup do banco é do dono e não está descrita (OQ-7).
- **Custos:** esta entrega não chama IA nova; o custo novo é só o do agendador (zero em `cron`).
- **Antes de publicar de verdade (portão de verificação):** um teste de ponta a ponta com uma conta de teste, para descartar os relatos de falha em fórum (ver Fatos externos).
- **Limite de publicações:** consultar `content_publishing_limit` antes de cada publicação; não fixar o número (100 ou 50).

**Estrutura de pastas proposta (só nomes)**

```text
lib/publishing/     provider.ts, instagram.ts, token-vault.ts, media-token.ts
lib/jobs/           renovar-tokens.ts, coletar-insights.ts
app/api/instagram/  contas (listar, conectar por token, desconectar)
app/api/publications/  aprovar, publicar
app/api/jobs/       renovar-tokens, coletar-insights
app/api/public/media/[id]/[assinatura]
```

```mermaid
erDiagram
  Workspace ||--o{ InstagramAccount : tem
  Workspace ||--o{ Publication : tem
  Post ||--o{ Publication : gera
  InstagramAccount ||--o{ Publication : publica
  Publication ||--o{ PostInsight : mede
  CalendarEntry ||--o| Post : "mesma data e posição"
```

## Contract index

| Contrato | Situação | Épico dono | Caminho |
|---|---|---|---|
| `PublishingProvider` (interface) | Proposto | E01 | `lib/publishing/provider.ts` (a criar) |
| `currentWorkspaceId()` | Existente; troca em E06 | E06 | `lib/db.ts` |
| Máquina de estados da `Publication` | Proposto | E02 | `lib/publishing/` (a criar) |
| URL pública da imagem (assinatura e validade) | Proposto | E02 | `lib/publishing/media-token.ts` (a criar) |
| Rotas de job (`JOBS_SECRET`) | Proposto | E01, E03 | `app/api/jobs/` (a criar) |

Os arquivos de contrato ficam dentro de cada `arch-epic` futuro; nada de carga útil de rota aparece aqui.

## Capability map

| Épico | Onde vive | Decisões e convenções |
|---|---|---|
| E01 Conectar o Instagram | `lib/publishing/`, `app/api/instagram/`, `app/api/jobs/renovar-tokens` | AD-1, AD-3, AD-4, AD-5 |
| E02 Aprovar e publicar | `lib/publishing/`, `app/api/publications/`, `app/api/public/media/` | AD-1, AD-2, AD-4, AD-5, AD-8 |
| E03 Insights | `lib/jobs/coletar-insights.ts`, `app/api/jobs/coletar-insights` | AD-4, AD-5 |
| E04 IA por tarefa e custo | `lib/ai-clients.ts`, `lib/generate/` | AD-7 |
| E05 Equipe de agentes | A definir | AD-8 (limite) |
| E06 Usuários e empresas | `lib/auth.ts`, `lib/db.ts`, `proxy.ts` | AD-6, AD-3 (OAuth) |
| E07 White label | A definir | AD-6 |
| E08 Planos e cobrança | A definir | AD-7 |

## Para a Sofia fatiar

**Ordem e dependências técnicas**

| Passo | Entrega | Depende de |
|---|---|---|
| 0 | Teste de ponta a ponta com uma conta de teste: publicar uma imagem e ler um insight por um script descartável, sem entrar no produto | O dono criar o app na Meta e ter uma conta profissional (OQ-A2) |
| E01 | Tabela de contas, cofre de token, interface do provedor, conexão por token colado, estado da conta, renovação por job | Passo 0; `TOKEN_ENCRYPTION_KEY`; migração `instagram_conta` |
| E02 | JPEG derivado, URL pública assinada, máquina de estados, aprovar e publicar, `postado` no calendário | E01; `sharp` aprovado; `PUBLIC_BASE_URL` com HTTPS público; migração `publicacao` |
| E03 | Job de coleta, tabela e tela de insights | E02; `JOBS_SECRET`; migração `insights` |

**Cuidados de fatiamento**

- A conexão por token de usuário de sistema (E01) é a menor fatia que prova a Meta; o botão de OAuth vem logo depois.
- A prioridade do dono é **agendar um post pelo painel o mais rápido possível**: a ordem é conectar, publicar agora, depois agendar (R-17), e só então insights.
- O agendador só é necessário a partir de E01 (renovação); até lá o botão manual basta.
- Cada fatia nova que mexa em `proxy.ts` precisa de teste para a exceção não abrir mais do que o previsto.
- Não há iniciativa ativa no BMAD; a Sofia cria uma ao fatiar.

**Fica para depois:** OAuth, várias empresas, white label, planos, agentes, outras redes, stories e carrossel.

## Explicitly deferred decisions

| O que | Dono | Gatilho |
|---|---|---|
| Colunas, tipos e cargas das rotas das três tabelas | `arch-epic` de E01, E02 e E03 | Início de cada épico |
| Tabela de uso de IA e custo, tetos de gasto | E04 | Fim da primeira entrega |
| Papéis, limites e ferramentas dos agentes | E05 | Existirem insights reais |
| Usuários, sessão com empresa, OAuth do Instagram, acesso avançado e revisão da Meta | E06 | Decisão de vender |
| Armazenamento de objetos para imagens | E06 | Mais de uma empresa ou crescimento do banco |
| Domínio e identidade por cliente | E07 | E06 pronto |
| Planos, cobrança e franquias de uso | E08 | Primeiro cliente externo |
| Stories, carrossel, vídeo (exigem checagem de status do contêiner) | Épico novo | Publicação de imagem estável |

## Open questions

| ID | Pergunta | Quem responde | Quem precisa |
|---|---|---|---|
| OQ-A1 | ~~Login do Instagram ou do Facebook?~~ Resolvida pelo teste: vale o login do Facebook (AD-1) | - | - |
| OQ-A2 | ~~App na Meta e conta profissional?~~ Resolvida: app criado e conta conectada no teste | - | - |
| OQ-A3 | Pode adicionar `sharp` ao `package.json` (AD-2)? | Dono | E02 |
| OQ-A4 | Onde roda o app em produção, com HTTPS público, e que agendador usar (AD-5)? (continua a OQ-7 do PRD) | Dono | E02 |
| OQ-A5 | Manter o padrão misto de nomes (modelos em inglês, campos em português)? | Dono | E01 |
