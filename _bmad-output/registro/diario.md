# Diário do projeto

Só cresce. Cada entrada: data, o que foi feito, onde está e o que ficou pendente. Horas dos commits vêm do git.

## 2026-12-14

### Reestruturação da base

| Hora | O que | Onde |
|---|---|---|
| 13:18 | BMAD v7 instalado no projeto (agentes e habilidades de planejamento e construção) | commit `99d4bb4` |
| 13:18 | Contexto do agente registrado em `AGENTS.md`; especificação original arquivada | commit `c3dccf8` |
| 13:20 | S1: `lint` e `typecheck` utilizáveis; versão do Node declarada | commit `8876f8f` |
| 13:28 | S2: testes com Vitest nas funções puras de `lib/` | commit `c72b5e7` |
| 13:34 | S3: um só sistema de erros nas rotas de API | commit `e3e1522` |
| 13:40 | S7: Next, Prisma e `mariadb` atualizados; avisos de segurança de 18 para 3 (só da CLI de desenvolvimento) | commit `5113765` |
| 13:47 | S4: um só leitor de erro das rotas no cliente | commit `86b8f06` |
| 13:58 | S5: `app/page.tsx` dividido (914 para 326 linhas); HTML idêntico em 12 estados, comparado no navegador | commit `770e4ee` |
| 14:05 | S6, parte 1: 33 testes de caracterização da rota `/api/generate` | commit `1688880` |
| 14:34 | S6, parte 2: rota dividida em `lib/generate/` (787 para 127 linhas); snapshots intactos | commit `8aabac7` |
| depois | `main` local avançada até `8aabac7` e enviada ao `origin/main` (`46cf678..8aabac7`); 8 branches antigas apagadas | git |

Pendente da base: o dono precisa abrir o app com o banco real e gerar um post, para validar o driver novo do banco e a rota `generate`, que só rodaram com simulações. Os planos de cada fatia estão em `_bmad-output/plan-s*.md`.

### Visão do painel e requisitos

| Hora | O que | Onde |
|---|---|---|
| - | O dono descreveu por voz a visão: painel de marketing com Instagram (publicar e insights), geração de imagem e texto, equipe de agentes de IA, Claude, OpenAI e Gemini, e, em fase posterior, multi-tenant e white label | conversa |
| - | John escreveu o PRD do painel (modo rápido, suposições marcadas); o dono aprovou | [PRD](../prd-painel-marketing/prd-painel-marketing.md), commit `b2f4e47` |
| - | Roteiro vivo criado com feito, em andamento e sugestões | [roteiro](../roteiro.md), commit `b2f4e47` |
| - | Winston escreveu a arquitetura da primeira entrega (rascunho), com fatos da documentação da Meta. Três correções ao PRD: página do Facebook não é obrigatória com o login do Instagram; conta própria não precisa de revisão da Meta; um app usa um só tipo de login | [arquitetura](../arch-painel-marketing/arch-painel-marketing.md) |
| - | Página `requisitos.html` com o mapa do sistema e 42 funcionalidades para o dono marcar | [requisitos](../requisitos.html) |
| - | **Decisões do dono:** 37 "Vai ter", 5 "Depois" (R-01, R-18, R-20, R-32, R-33), 0 "Não vai ter" | [decisões](../decisoes-funcionalidades.md) |
| - | Efeitos identificados: o dono quer login do Instagram (OAuth) em vez de token colado, o que muda a AD-3; teto de gasto (R-21) depende do custo registrado (R-20, "Depois"); fila e agendamento (R-34, R-17) pedem revisão da AD-5; carrossel exige várias imagens por post; reels exigem vídeo; contas de clientes exigem revisão da Meta | [decisões](../decisoes-funcionalidades.md) |
| - | Respostas do dono por voz: a longo prazo, preferir o login pelo Instagram; token colado só como atalho para a conta do dono | conversa |
| - | Pedido do dono: um registro em pasta, como um log de tudo, para nada se perder. Criada esta pasta | `_bmad-output/registro/` |

### Decisões e prioridade (por voz, ainda em 2026-12-14)

- **R-01 descartado:** o dono quer só o login do Instagram, sem token colado. A arquitetura (AD-3) passa a prever só o login.
- **Prioridade:** o dono quer **agendar um post no Instagram pelo painel o mais rápido possível**. Se agendar direto ao gerar for difícil, aceita baixar a imagem e agendar pelo painel da Meta, como já é possível hoje. Se não for difícil, quer o agendamento no painel.
- Esse pedido antecipa R-17 (agendar) para o fim da Fase 1.

### Agendamento e hospedagem (2026-12-14)

- **Hospedagem informada pelo dono:** o sistema já roda num VPS com HTTPS público. Local (localhost) não é público. Se for preciso, o dono troca a branch que o VPS implanta, só para validar o teste, e depois voltamos.
- **Agendamento nativo no Instagram (pesquisa na documentação da Meta):** os resultados não mostraram nenhum parâmetro de agendamento nas rotas de publicação. A própria guia da Meta diz que o app deve impor o limite de publicações "se o app permite agendar posts no futuro", o que indica que o agendamento é do app. Fontes de terceiros dizem que não há agendamento nativo na API. **Não confirmado de forma definitiva**; o teste real confirma. Decisão provisória: o painel agenda por conta própria (rotina que publica na hora).
- **Endereço de retorno do login:** a documentação diz que o endereço deve estar na lista do painel do app e ser igual ao usado na troca do código. Os exemplos usam HTTPS, mas **não encontrei uma regra explícita sobre HTTPS ou localhost**. Verificar no painel do app.
- **Teste real (passo 0):** script descartável em `registro/spike-meta/`, que o dono roda com o próprio token. O modo padrão não publica nada. Não precisa de deploy no VPS: só de uma imagem JPEG pública. O VPS só será necessário para testar o login do Instagram (OAuth).

### Teste real com a Meta (passo 0), executado pelo dono em 2026-12-14

App criado no portal da Meta ("Intercert Studio") pelo perfil pessoal do dono; conta profissional @intercertsolucoes. O token vem do fluxo do Meta Business Suite (login do Facebook): é um **token de usuário de sistema** que começa com `EAA`, com as permissões `instagram_basic`, `instagram_content_publish`, `instagram_manage_comments` e `instagram_manage_messages`. O token do login do Instagram (`IGAA`) **não apareceu** no painel do dono. O token nunca passou pelo chat nem foi gravado em arquivo.

| Passo do teste | Resultado |
|---|---|
| Ler a conta pelo ID | OK: o token enxerga a conta |
| Limite de publicações em 24 h | **100** por conta (uso 0). Resolve a divergência da documentação (100 contra 50) para esta conta |
| Criar contêiner com horário de agendamento | **Recusado**: erro 3, "User must be on whitelist". Não há agendamento por API disponível para este app; o painel agenda por conta própria |
| Criar contêiner normal com imagem JPEG por URL | OK; estado `FINISHED`. A Meta aceitou e buscou a imagem |
| Publicar (`media_publish`) | **Não testado**: o modo padrão não publica |

Efeitos:
- **Agendamento:** decisão confirmada com evidência (era provisória). O painel guarda o horário e publica na hora. Não confirmado qual parâmetro causou o erro 3; o resultado vale para a combinação enviada.
- **Arquitetura (AD-3):** foi escrita para o login do Instagram sem página do Facebook. O dono só conseguiu o caminho do Facebook/Business Suite, e este caminho funciona. A AD-3 precisa ser revista pelo Winston (como o painel conecta contas, tipo de token e renovação; o token de usuário de sistema não vence do mesmo modo que o de 60 dias, a confirmar).
- **R-31 (login do cliente):** continua a depender de como a Meta autoriza contas de terceiros por esse caminho.
- Falta provar a publicação real (`media_publish`) com imagem do dono, o que cria um post de verdade na conta.

Arquivos: `registro/spike-meta/teste-meta.mjs` aceita os dois tipos de token (variável `IG_ID` para informar o ID da conta) e limpa espaços e aspas do token.

### Arquitetura revisada (2026-12-14)

- Winston (inline) reescreveu a AD-1 e a AD-3 para o caminho do login do Facebook (Meta Business Suite), com o ID numérico da conta guardado em `InstagramAccount`. A publicação agendada entrou na AD-4 (estado `agendada`) e na AD-5 (job `publicar-agendadas`). Fatos do teste real entraram na tabela de fatos. OQ-A1 e OQ-A2 foram resolvidas. O verificador do documento passa sem achados.
- **Suposição que o dono precisa confirmar:** a primeira fatia de E01 guarda o token de usuário de sistema por uma tela protegida pelo login (nunca pelo chat), porque é o caminho provado e o mais curto até o primeiro post; o botão "Conectar com a Meta" (OAuth) vem logo depois. Isso difere do pedido por voz de "só o login, sem token".
- Ordem de construção definida pela prioridade do dono (agendar o quanto antes): conectar, publicar agora, agendar, insights.

### Decisão do dono: token primeiro (2026-12-14, por voz)

- **Começar guardando o token numa tela protegida do painel** (nunca pelo chat); o botão "Conectar com a Meta" (login) fica para depois ("depois vemos a questão do login").
- Esclarecido ao dono: o agendamento é do painel (guarda data e hora; um job no servidor publica na hora). IA não substitui o job, mas pode sugerir o melhor horário (R-36).
- Esclarecido ao dono: os produtos "Instagram Managed Insights" e "Instagram Managed Events" não liberam agendamento; o de insights vale marcar para a Fase 1 (E03).
- Próximo passo: a Sofia cria a iniciativa e fatia a primeira entrega (conectar com token, publicar agora, agendar, insights).

### Iniciativa criada e primeira entrega fatiada (2026-12-14, Sofia)

Pasta `_bmad-output/initiative-painel-marketing/`, ativa no BMAD. Três épicos adotados do PRD, na ordem de construção:

| Ordem | Ticket | O que é | Bloqueios |
|---|---|---|---|
| 1.1 | O dono conecta o Instagram e vê o estado da conta | Tela protegida, token cifrado, estado, desconectar | Dono: gerar a chave de cifra do servidor. **Primeira que pode ser construída**, depois de o dono aprovar a história |
| 2.1 | O dono aprova e publica um post agora | JPEG, endereço assinado, publicação real, `postado` | 1.1; dono aprova o `sharp`; teste real exige o VPS com endereço público |
| 2.2 | O dono agenda um post e o painel o publica na hora marcada | Estado agendada, job protegido por segredo | 2.1; dono liga o agendador no VPS |
| 1.2 | O painel avisa e renova o token que vence | Aviso e renovação | 1.1; `unknown`: validade do token de usuário de sistema |
| épico 3 | Insights | Coleta e tela | 2.1; ainda sem requisitos (verificar métricas na Meta) |

Avulsas, independentes da entrega (`backlog/`): mostrar o erro em vez da foto do Unsplash (R-22) e testes automáticos a cada mudança (R-42, exige que o dono envie ao GitHub). Duas notas de fonte: o PRD está desatualizado quanto a agendar e ao caminho da Meta (precisa de revisão do John). A história 1.1 espera a aprovação do dono (`refined: false`) e as demais ficam finas até serem puxadas.

- **Aprovada pelo dono (2026-12-14):** a história 1.1 (conectar o Instagram). Passa a `refined: true` e vai para construção.

### História 1.1 construída (2026-12-14, branch `feat/instagram-conta-conectada`)

- **O que existe agora:** tabela `InstagramAccount` (migração `20261214180000_instagram_conta`, gerada sem banco), cofre do token AES-256-GCM (`lib/publishing/token-vault.ts`), provedor da Meta (`graph.facebook.com`, confere o ID e o perfil), regras da conta (`instagram-account.ts`), rota `/api/instagram/account` (ver, conectar, desconectar), tela `/instagram` e o link "Instagram" no menu.
- **Garantias provadas por teste:** a resposta nunca traz o token, nem cifrado; sem a chave de cifra nada é gravado (503) e a Meta nem é consultada; a Meta recusando ou devolvendo outra conta não grava nada; rota e tela sem login são recusadas pelo `proxy.ts`; um erro do banco não leva o valor cifrado ao log.
- **Verificação:** 153 testes passam (118 antigos, 35 novos), `typecheck` com código 0, `lint` só com o aviso antigo do `Sidebar.tsx`, `next build` compila a página e a rota.
- **Fora desta história, de propósito:** renovar o token e marcar `vencida` ou `revogada` (1.2), publicar (2.1), agendar (2.2).
- **Não foi testado com o banco real nem com a Meta de verdade.** Falta o dono: gerar `TOKEN_ENCRYPTION_KEY`, aplicar a migração (`npm run db:migrate`), abrir `/instagram`, colar o token e o ID e conferir que aparece `@intercertsolucoes`.

### Main atualizada e história 2.1 detalhada (2026-12-14)

- **Merge local:** a `main` avançou para `f275cd6` (a história 1.1 e os documentos do painel). 10 commits à frente da origem, nada enviado.
- **Decisão do dono:** `sharp` entra no `package.json` (`^0.35.5`). Já estava instalado como dependência do Next, então não baixou nada novo; o `package-lock.json` só passou a registrá-lo como dependência direta. Branch `feat/publicar-agora`.
- **História 2.1 detalhada** (`epic-aprovar-e-publicar/tickets/story-o-dono-aprova-e-publica-um-post-agora.md`), à espera da aprovação do dono. Cobre aprovar, JPEG, endereço assinado, publicar agora, marcar `postado`, falha visível, limite diário e sem duplicar.
- **Para o teste real, falta o dono:** `PUBLIC_BASE_URL` (endereço HTTPS do servidor), `TOKEN_ENCRYPTION_KEY` e a migração da 1.1 aplicadas, e aceitar que o teste crie um post real em `@intercertsolucoes`.

### História 2.1 construída (2026-12-14, branch `feat/publicar-agora`)

- **O que existe agora:** tabela `Publication` (migração `20261214200000_publicacao`, gerada sem banco), JPEG por `sharp`, endereço público assinado de 1 hora (`/api/public/media/<id>/<validade>-<assinatura>`, única exceção ao login), provedor da Meta com limite, contêiner, espera e publicar, serviço `approveAndPublish`, rota `POST /api/publications` (com keep-alive) e o botão "Aprovar e publicar agora" na tela de resultado.
- **Garantias provadas por teste (Meta, banco e `sharp` simulados ou em memória):** o `creation_id` é gravado antes de `media_publish`; falha da Meta deixa a publicação `falhou` com o motivo e o calendário como `gerado`; sucesso marca `publicada` e `postado` na mesma transação; sem duplicar (inclusive dois cliques juntos); limite diário esgotado, sem conta, conta vencida, sem `PUBLIC_BASE_URL`, sem chave, story e legenda acima de 2.200 são recusados antes de falar com a Meta; o proxy só abre `/api/public/media/`; nenhuma resposta traz o token, o JPEG nem o endereço assinado.
- **Verificação:** 201 testes passam (153 antes), `typecheck` 0, `lint` só com o aviso antigo, `next build` compila as rotas novas.
- **Não foi testado de verdade:** publicar no Instagram real (a Meta é simulada). Falta o dono, com o app no servidor de endereço público: definir `PUBLIC_BASE_URL`, aplicar as duas migrações, abrir um post salvo e clicar "Aprovar e publicar agora". Cria um post real em `@intercertsolucoes`, que o dono apaga depois.
- **Suposições a conferir no teste real:** proporções de imagem aceitas, tamanho máximo do arquivo (8 MB), limite de legenda (2.200), códigos de erro da Meta usados nas mensagens (de memória) e a permissão de publicar do token.

### Main atualizada com a 2.1 e história 2.2 detalhada (2026-12-15)

- **Merge local:** a `main` avançou para `fb47602` (histórias 1.1 e 2.1). 12 commits à frente da origem, nada enviado.
- **História 2.2 detalhada** (`epic-aprovar-e-publicar/tickets/story-o-dono-agenda-um-post-e-o-painel-o-publica-na-hora-marcada.md`), à espera da aprovação do dono, na branch `feat/agendar-post`. O painel agenda sozinho (a Meta recusa por API); um job protegido por `JOBS_SECRET`, chamado a cada 5 minutos pelo `cron` do VPS, publica na hora; cancelar agendamento; o job fecha publicações presas em `publicando`.
- **Falta do dono para o teste real:** `cron` no VPS, `JOBS_SECRET`, e as respostas sobre o prazo de 6 horas e o limite de 5 posts por rodada.

### História 2.2 construída (2026-12-15, branch `feat/agendar-post`)

- **O que existe agora:** agendar um post escolhendo data e hora na tela do post (mínimo de 5 minutos à frente), cancelar o agendamento, e o job `POST /api/jobs/publicar-agendadas`, protegido por `JOBS_SECRET` (cabeçalho `Authorization: Bearer`, comparado em tempo constante), que publica as agendadas que venceram pelo mesmo caminho da 2.1 e fecha as publicações presas em `publicando` perguntando à Meta. Receita do `cron` em `docs/agendador-instagram.md`. Nenhuma migração nova.
- **Garantias provadas por teste (Meta, banco e `sharp` simulados):** o job só publica o que uma pessoa aprovou e agendou, nunca cria nem aprova; sem o segredo (ou sem `JOBS_SECRET` configurado) o job recusa e nem consulta o banco de publicações; falha do agendado deixa `falhou` com o motivo e não é tentada de novo; passou de 6 horas da hora, falha em vez de publicar fora de hora; limite diário esgotado adia para a rodada seguinte; cada empresa usa a própria conta e uma falha não impede a outra; cancelar impede a publicação; publicar agora é recusado com um agendamento ativo; presas são fechadas (contêiner pronto publica, já publicado fecha, com erro falha, ainda processando espera até 1 hora); o proxy só abre `/api/public/media/` e `/api/jobs/`.
- **Verificação:** 244 testes passam (201 antes), `typecheck` 0, `lint` só com o aviso antigo, `next build` compila as rotas novas.
- **Não foi testado de verdade:** o agendamento no servidor, com o cron chamando o job e a Meta publicando. O núcleo de publicar é o mesmo da 2.1, que também ainda não foi provado com a Meta real.
- **Falta do dono:** ligar o `cron` no VPS e definir `JOBS_SECRET` (receita em `docs/agendador-instagram.md`); definir `PUBLIC_BASE_URL` e `TOKEN_ENCRYPTION_KEY`; aplicar as migrações; publicar um post de teste (2.1) e agendar outro (2.2). Cada teste cria um post real em `@intercertsolucoes`, que o dono apaga depois.

### Insights detalhados (2026-12-15, branch `feat/insights-detalhado`)

- **Verificado na documentação oficial da Meta** (página de insights de mídia, lida hoje): para post de feed existem `reach` (estimado), `saved`, `shares`, `likes`, `comments`, `total_interactions` e `views`; `impressions` está depreciada para posts criados depois de 2/7/2024; `views` e `total_interactions` estão "em desenvolvimento"; os dados podem atrasar até 48 horas e ficam guardados por 2 anos; sem dado, a API devolve lista vazia (não zero); permissão com token de usuário de sistema: `instagram_manage_insights`.
- **Ainda não verificado:** limites de taxa, código de erro para métrica incompatível, o relato de fórum (uma fonte) de erro 400 com `reach,saved,shares` desde maio de 2026, e se o token do dono tem a permissão de insights. O desenho tolera os três: tenta em lote, cai para métrica por métrica, e grava o motivo da falha à vista do dono.
- **Épico 3 refinado:** 13 requisitos (`E03-REQ-01..13`), duas histórias. **3.1** coleta e guarda os números por job (`coletar-insights`, tabela `PostInsight` com uma linha por coleta, migração `insights`, a cada 6 h na primeira semana e a cada 24 h até o 30º dia). **3.2** tela `/insights` com ordenação por coluna, botão "Atualizar insights" e aviso de números provisórios nas primeiras 48 h. Sem tela de gráficos, sem views, sem posts de fora do painel.
- **Ponto de atenção:** posts fechados pelo job de presas (história 2.2) podem ficar sem `mediaId`; a 3.1 os mostra como "sem ID" em vez de tentar.
- **Perguntas ao dono:** a janela de 30 dias e o intervalo de 6 h servem? O `cron` do VPS ganha a linha de `coletar-insights`?

### História 3.1 construída (2026-12-15, branch `feat/coletar-insights`)

- **O que existe agora:** tabela `PostInsight` (migração `20261215120000_insights`, gerada sem banco; só cria a tabela e as chaves) e o job `POST /api/jobs/coletar-insights`, protegido por `JOBS_SECRET` como o de publicar. A cada rodada lê na Meta `reach`, `saved`, `shares`, `likes`, `comments` e `total_interactions` de cada post publicado nos últimos 30 dias, de 6 em 6 horas na primeira semana e a cada 24 horas depois, e grava uma linha nova por coleta (com sucesso ou falha, e o motivo). Número ausente é nulo, nunca zero; se a Meta não devolve nenhum, a linha vira falha explicando que pode levar até 48 horas. Sem tela ainda (3.2).
- **Tolerância da Meta:** o pedido é em lote; se a Meta o recusa por causa das métricas (não por token), o painel tenta uma a uma e grava o que veio, com aviso do que faltou. Token inválido, sem permissão ou rede fora do ar falham logo, sem repetir o pedido seis vezes.
- **Garantias provadas por teste (Meta e banco simulados):** o job recusa sem o segredo e nem consulta o banco; cada empresa usa a própria conta e a falha de uma não impede as outras; conta vencida, revogada ou de outro ID falha sem chamar a Meta; post sem ID do post registra uma falha só; a rodada coleta no máximo 40 posts; token e segredo não aparecem em linha, resposta nem log.
- **Verificação:** 278 testes passam (244 antes), `typecheck` 0, `lint` só com o aviso antigo, `next build` compila a rota nova, `prisma validate` válido, varredura de tokens limpa.
- **Não foi testado de verdade:** a leitura de insights na Meta (nomes das métricas, `period` omitido, o erro 400 relatado em fórum, a permissão do token do dono). Esse teste depende de um post publicado de verdade (história 2.1).
- **Falta do dono:** aplicar a migração `insights` (`npm run db:migrate`), acrescentar a linha de `coletar-insights` ao `cron` (receita em `docs/agendador-instagram.md`) e conferir os números de um post contra o aplicativo do Instagram. Se o token não tem `instagram_manage_insights`, a linha de insight traz esse motivo.

### História 3.2 construída (2026-12-15, branch `feat/tela-insights`)

- **O que existe agora:** tela `/insights` (link "Insights" no menu) com os posts publicados da empresa, os últimos números de cada um (alcance, salvamentos, compartilhamentos, curtidas, comentários, interações e taxa de interação), a data da coleta e, quando a última tentativa falhou, o motivo logo abaixo da linha. Cada coluna ordena (posts sem o número ficam sempre no fim); posts com menos de 48 horas levam a marca "provisório". O botão "Atualizar insights" (`POST /api/insights/atualizar`) coleta agora os posts da empresa, ignorando a espera de 6 horas, no máximo 20 por clique e pulando quem foi tentado há menos de 1 minuto; mostra o resumo e recarrega a lista. A lista vem de `GET /api/insights` (no máximo 100 posts, sem token, sem ID da mídia, sem imagem). Sem migração nova.
- **Como foi feito:** o botão reaproveita o `runInsightsJob` da 3.1 com três opções (`workspaceId`, `force`, `max`); nada da coleta foi duplicado. As regras de mostrar (ordenar, taxa, provisório, "—" para vazio) ficam em `lib/publishing/insights-view.ts`, sem imports de servidor.
- **Verificação:** 314 testes passam (278 antes), `typecheck` 0, `lint` só com o aviso antigo, `next build` lista `/insights`, `/api/insights` e `/api/insights/atualizar`, varredura de tokens limpa.
- **Não foi visto na tela:** a tela exige login e dados do banco do dono, que não uso; o desenho visual e o comportamento do navegador (ordenar clicando, botão) ficam para o dono conferir. A lógica por trás está coberta por testes.
- **Falta do dono:** aplicar a migração `insights`, ligar o `cron` do `coletar-insights`, abrir Insights com um post publicado de verdade e clicar em "Atualizar insights". Se o token não tem `instagram_manage_insights`, a linha mostra esse motivo.

### Histórias avulsas detalhadas: R-22 e R-42 (2026-12-15, branch `feat/backlog-detalhado`)

- **R-22, erro em vez da foto padrão do Unsplash** (`_bmad-output/backlog/story-mostrar-erro-em-vez-da-foto-padrao.md`). Hoje, quando as IAs de imagem falham, o painel põe uma foto fixa do Unsplash e deixa salvar e publicar. O desenho: sem imagem não existe arte; a rota responde `{ error, imageError: true, texto }`, **levando junto o texto que a IA já escreveu** para a legenda não se perder; a tela mostra o motivo, o texto e "Tentar de novo"; nada é salvo nem muda o status do dia. O JSON de sucesso de `/api/generate` não muda. Acrescentei um requisito que o dono não pediu (REQ-06): a publicação recusa posts já salvos com a foto padrão, porque a história 2.1 tornou real o risco de publicá-los. Os snapshots dos avisos de 402 e 429 mudam de propósito.
- **R-42, testes automáticos no GitHub** (`_bmad-output/backlog/story-testes-rodam-sozinhos-a-cada-mudanca.md`). Um arquivo de fluxo (`.github/workflows/ci.yml`) que roda `npm ci`, `npm test`, `npm run typecheck` e `npm run lint` a cada envio, sem segredos e com permissão só de leitura. **Verificado de verdade:** com o ambiente vazio os três comandos passam (314 testes) e o `prisma generate` do `postinstall` não precisa de banco. O repositório já tem remoto no GitHub. A versão das ações (`checkout`, `setup-node`) vem de uma busca web que apontou a 7, não confirmada na página de releases; a primeira rodada confirma. Monitoramento em produção, a outra metade do R-42, fica de fora.
- **Aguardam aprovação do dono** ("Aprovar R-22" e "Aprovar R-42"). Perguntas: REQ-06 pode ficar? "Tentar de novo" refazer o texto também serve? Node 24 e só `push` servem no CI? Quer `next build` no fluxo?

### R-22 construída: erro no lugar da foto padrão (2026-12-15, branch `feat/erro-sem-foto-padrao`)

- Aprovada pelo dono ("Aprovar R-22"), com REQ-06 e "tentar de novo refaz tudo".
- `generateImage` não devolve mais a foto do Unsplash: lança `ImageFailure`. A rota responde `{ error, imageError: true, texto }` com o texto já escrito (sem a marca). A tela mostra o motivo, o texto, "Copiar legenda" e "Tentar de novo" (`ImageFailureBlock`), e não salva nada nem muda o status do dia.
- A publicação recusa posts já salvos com a foto padrão antiga (aprovar, publicar, agendar e o job das agendadas).
- Defeito herdado corrigido na revisão: "Nenhuma IA configurada" aparecia também quando as IAs respondiam sem imagem.
- Verificado: `npm test` 321 passam (eram 314), `tsc` 0, lint 0 erros (só o aviso antigo), `next build` compila, nenhum `unsplash` em `lib/` nem `app/` fora de testes. Snapshots de 402 e 429 mudaram de propósito.
- **Não verificado:** a tela do erro não foi vista renderizada (exige login, banco e uma falha real de imagem). O dono confere desligando as chaves de imagem.
- `imageWarning` segue na resposta de sucesso (sempre vazio) e no banco; posts antigos ainda mostram o aviso de placeholder no calendário.

### R-42 construída: testes automáticos no GitHub (2026-12-15, branch `feat/ci-github-actions`)

- Aprovada pelo dono ("Aprovar R-42") com os padrões da história: Node 24, só `push` (mais o botão manual), sem `next build`.
- `.github/workflows/ci.yml`: `npm ci`, `npm test`, `npm run typecheck`, `npm run lint`; `permissions: contents: read`; sem `env` nem `secrets`; uma rodada nova da mesma branch cancela a anterior; limite de 15 minutos. `lib/ci-workflow.test.ts` lê o arquivo (sem rede) e confere comandos, ordem, falta de segredos, permissão e Node dentro do `engines`; mutando o arquivo de propósito 3 dos 6 testes falham.
- Verificado: as versões `actions/checkout@v7` e `actions/setup-node@v7` existem nas tags públicas do GitHub; o YAML é válido; os três comandos passam com o ambiente vazio (327 testes, `tsc` 0, lint 0 erros).
- **Não verificado:** o fluxo nunca rodou no GitHub. A primeira rodada acontece quando o dono enviar a branch; o token usado no envio precisa de permissão de workflow, senão o GitHub recusa o arquivo.
- Fora desta história: monitoramento em produção (erros, disponibilidade, alertas), `next build` no CI, proteção de branch.

### História 1.2 detalhada e renovação separada (2026-12-15, branch `feat/historia-1-2-detalhada`)

- **Achado no código:** `estado` (`vencida`, `revogada`) e `venceEm` existem no banco e publicar, agendar e coletar já recusam conta nesses estados, mas **nada grava** esses valores. Hoje uma recusa da Meta vira só um erro solto e a conta continua `conectada` na tela.
- **Verificado na doc oficial da Meta** (páginas lidas por um subagente web-fetch; o relatório é dado): o token de usuário de sistema tem dois tipos, "nunca expira" e "válido por 60 dias"; o de 60 dias se renova com `GET /oauth/access_token` (`fb_exchange_token`, **ID e segredo do app**, `set_token_expires_in_60_days=true`) e o token antigo funciona até vencer; não consta janela mínima. **Não consta:** o valor de `expires_at` para "nunca expira", o formato do token do `debug_token`, e o que acontece ao renovar um token "nunca expira".
- **Decisão de fatiamento (Sofia):** a 1.2 passa a ser "o painel avisa quando o token vence ou é revogado" (E01-REQ-07, 10..13): marca `vencida`/`revogada` quando a Meta recusa o token (código 190) em publicar, agendar ou coletar, botão "Conferir agora", aviso na tela. Não exige variável nova, migração nem pacote. A renovação (E01-REQ-08) vira a **história 1.3**, que só faz sentido se o token do dono expira e exige o segredo do app no servidor; o painel só renovará quando o vencimento for conhecido, para não transformar um token sem vencimento em um de 60 dias.
- **Aguardam o dono:** "Aprovar 1.2" para construir; e a resposta de qual tipo de token ele gerou (nunca expira ou 60 dias), que decide a 1.3.
- Não verificado: o código 190 e a separação entre vencido e revogado (a regra usa o texto "expired" da Meta, suposição marcada na história).

### História 1.2 construída: token recusado avisa (2026-12-15, branch `feat/token-recusado-avisa`)

- Aprovada pelo dono ("Aprovar 1.2"). Quando a Meta recusa o token (código 190) ao publicar, agendar (inclusive fechar presas) ou coletar números, a conta vira `vencida` ou `revogada` com o motivo; a tela do Instagram mostra o aviso e ganhou "Conferir agora" (`POST /api/instagram/account/verificar`, atrás do login). Recusa de permissão, limite ou rede não mudam o estado. A marca só vale para o mesmo token gravado.
- Defeito pego na revisão: no job de insights a conta ficava em cache e até 40 posts chamavam a Meta com o token já recusado; agora o cache é esquecido após a recusa.
- Mutação: sem o guarda em publicar 2 testes falham; com qualquer recusa marcando, 8.
- Verificado: `npm test` 360 passam (eram 327), `tsc` 0, lint 0 erros, `next build` compila, nenhum token real no diff.
- **Não verificado:** a tela do aviso renderizada; o código 190 e a separação vencida/revogada na Meta de verdade (regra pelo texto "expired"). Sem migração, sem variável nova.
- Continua pendente: história 1.3 (renovar o token), que espera o tipo de token do dono e o segredo do app.

### Token que nunca expira: história 1.3 descartada (2026-12-15, branch `docs/token-nunca-expira`)

- O dono respondeu que o token que gerou **nunca expira**. A história 1.3 (renovar o token, E01-REQ-08) fica `dropped` no BMAD e R-03 passa a "descartada por ora". O painel não precisa do ID nem do segredo do app, e a pergunta aberta sobre `debug_token` e renovação deixa de importar.
- Um token sem vencimento ainda pode ser revogado ou invalidado; a história 1.2 (avisar e "Conferir agora") já cobre isso. Reabrir a 1.3 só se o dono passar a um token de 60 dias.
- Arrumei o quadro do BMAD: o campo `ticket` dos planos das histórias construídas (2.1, 2.2, 3.1, 3.2, 1.2 e R-22) usava um formato que a ferramenta não reconhecia, então o `status` ignorava esses planos e listava problemas. Agora o `status` não tem problemas e mostra todas como `built`/em revisão, a 1.3 como `dropped` e o R-42 como construído.
- Só documentação foi alterada.

### CI corrigido: tipos do Next num clone limpo (2026-12-16, branch `fix/ci-typegen`)

- **O que houve:** o dono enviou a `main` ao GitHub em 15/12 às 17:25 e o CI rodou e **falhou** no passo "Tipos": `Cannot find name 'LayoutProps'` em `app/layout.tsx`. Testes passaram; o lint nem rodou. `LayoutProps` é gerado pelo Next em `.next/types/` (fora do git), e na minha máquina a pasta já existia.
- **Meu erro:** na história R-42 escrevi que os três comandos passavam "com o ambiente vazio", mas não apaguei o `.next`, então a verificação não simulava o GitHub. Corrigi o método: agora a prova é num diretório sem `.next` e sem `next-env.d.ts`.
- **Correção:** `"typecheck": "next typegen && tsc --noEmit"` em `package.json`. O fluxo do CI não mudou (ainda roda `npm run typecheck`). Teste de regressão em `lib/ci-workflow.test.ts`.
- **Verificado:** sem `.next`, o script antigo reproduz o erro exato do GitHub; o novo passa, e com ambiente vazio `npm test` (360), `typecheck` e `lint` terminam com código 0.
- **Não verificado:** a rodada verde no GitHub. Só aparece quando o dono enviar esta correção.

### Instagram completo: nove épicos e histórias, sem código (2026-12-16, branch `docs/instagram-completo`)

- **Pedido do dono:** ver "todas as informações e funcionalidades" que a API do Instagram der, com "mudanças drásticas e gigantescas no front-end". A conta `@intercertsolucoes` tem mais de 4.500 seguidores (dono, 2026-12-16), então os mínimos de 100 seguidores da Meta não limitam.
- **Levantamento na doc oficial da Meta (lida em 2026-12-16):** métricas de conta por dia, público (idade, cidade, país, gênero; os 45 maiores), melhores horários (30 dias), números por post e por reel, stories (24 horas de vida), menções e marcações, busca por hashtag e business discovery. Fontes: páginas de insights de conta e de mídia (lidas inteiras) e resultados de busca sobre publicação, `IG User` e `IG User Media`.
- **Contradições da doc, registradas e não resolvidas:** `follower_count` ("novos" numa página, "total" noutra); `reach` contra `viewers`; período de insights de mídia (`lifetime` fixo ou vários); carrossel de 10 ou 20 itens; limite de 50 ou 100 publicações por 24 horas.
- **Não verificado:** permissão `pages_read_engagement` no token do dono; responder e moderar comentários; limites e dados de hashtag e business discovery; webhook `story_insights`; reels e stories (URL e formato do vídeo).
- **Plano:** sete épicos novos na iniciativa, ids 9 a 15 (pulam E04 a E08 do PRD): E09 visão geral da conta, E10 todos os posts, reels e stories, E15 nova interface, E14 relatórios, E11 interações, E12 descoberta, E13 publicar mais formatos. E09 e E10 estão refinados e fatiados em seis histórias (9.1 a 9.3 e 10.1 a 10.3); os outros cinco ficam finos, porque dependem de doc ainda não lida ou de decisão do dono.
- **Regra de ordem:** as histórias de coleta (9.1, 9.2, 10.1, 10.2) não esperam o novo visual; as de tela (9.3, 10.3) esperam uma pergunta pendente: o sistema visual da Sally aprovado.
- **Verificado:** `tickets.py status` sem problemas, `undeclared_after` e `order_conflict` vazios; `trace` sem lacunas; `spec_lint` com zero achados em todos os épicos e na iniciativa. Nenhum código do app foi tocado.
- **Registro:** CAP-6 a CAP-8 na iniciativa; R-43 a R-52 em `funcionalidades.md`; R-14 a R-16 reapontados ao E13.

### Sistema visual do painel em rascunho (2026-12-16, branch `docs/instagram-completo`)

- **O que houve:** a Sally conduziu o `ux-system` do épico E15 (nova interface) nesta mesma conversa. O dono viu três direções para a visão geral da conta (centro de comando, relatório editorial, feed em primeiro lugar), perguntou qual era a mais indicada e escolheu a mistura recomendada: centro de comando como base, frase de relatório no topo de cada tela, grade de posts nas telas de conteúdo, fundo claro.
- **Entregue (rascunho, status `draft`):** `ux-system-painel/` dentro do épico, com `DESIGN.md` (27 cores, 7 estilos de texto, componentes), `EXPERIENCE.md` (menu com três grupos, vozes, estados, três fluxos) e quatro mockups HTML (visão geral, posts, público, criar post). Nenhum código do app foi alterado.
- **Verificado:** os 39 tokens referenciados no `DESIGN.md` resolvem; os pares de cor foram medidos (texto sobre fundo de 4,6 a 18,04; texto branco sobre o verde da marca dá 2,33, por isso o verde leva texto escuro); os mockups foram vistos renderizados no navegador interno, e a correção de empilhamento abaixo de 1180 px saiu de um defeito visto ali. `tickets.py status` sem problemas.
- **Não verificado:** a aprovação do `DESIGN.md` pelo dono; os mockups de Stories, Relatórios, Calendário, Identidade e conexão do Instagram não existem; a fonte Schibsted vem da rede nos mockups.
- **Próximo:** o dono aprova o `DESIGN.md`; a Sofia remove a pergunta pendente das entradas 9.3 e 10.3.

### Sistema visual versão 2, gerado no Stitch (2026-12-16, branch `docs/instagram-completo`)

- **O que houve:** o dono achou a versão 1 genérica ("tudo que as IAs fazem sai igual") e pediu algo moderno. A Sally escreveu um pedido novo para o Google Stitch (`stitch-prompt.md`): escuro como tema principal, sem menu lateral, barra superior, campo de comando ⌘K e dock flutuante de vidro. O dono gerou as telas e mandou os arquivos.
- **Entregue (rascunho):** exportações do Stitch em `ux-system-painel/imports/` (sete telas em HTML e cinco capturas), `DESIGN.md` e `EXPERIENCE.md` na versão 2 e índice atualizado. Os mockups da versão 1 foram para `mockups-v1/`.
- **Medido:** contraste dos pares de cor do Stitch. Três falhas corrigidas no `DESIGN.md`: azul de marca como texto no escuro (4,26 a 4,47, troca por `dark-accent` 5,95), lima nas barras do tema claro (1,18, troca por verde escuro 5,10) e borda de campo no escuro (2,31, sobe para 3,70). As três fontes existem em `next/font/google` (conferido no Next 16.4.6 do repositório).
- **Defeitos do desenho achados nas capturas:** o dock cobre o título da faixa de posts (faltam 112 px de folga); a gaveta de detalhe cobre a pílula de conexão e o avatar; a tela de Posts tem dois botões fortes; o menu de hoje tinha resumo do mês e "próximo post", que o desenho tirou (voltam ao Calendário).
- **Funções que o Stitch inventou e não existem em requisito:** paleta que executa pedidos em linguagem livre, "Criar variação deste reel", dica de IA nos cartões, mapa de calor por dia e hora, seletor de espaço de trabalho, tom do texto. Ficaram marcadas como perguntas abertas no `EXPERIENCE.md`; nenhuma entra na primeira construção sem decisão do John e do Winston. O mapa de calor por dia e hora **não foi verificado** na documentação da Meta.
- **Não verificado / falta:** aprovação do `DESIGN.md` pelo dono; o Stitch não entregou o celular; Stories, Relatórios, Calendário, Identidade e conexão sem tela nova; fonte de ícones (Material Symbols por CDN) e porte para Tailwind 4 ficam para a história de construção.
- **Aprovado em 2026-12-16:** o dono aprovou o `DESIGN.md` versão 2, com todos os nomes do dock aparecendo quando o mouse passa sobre ele. O `EXPERIENCE.md` continua em rascunho por causa das perguntas abertas (funções fora dos requisitos, celular, telas que faltam).
- **Quadro:** a Sofia tirou a pergunta "o visual já está aprovado?" das entradas 9.3 e 10.3 e citou o `DESIGN.md` na descrição. A 10.3 ganhou uma pergunta menor: a tela de Stories ainda não tem desenho. O quadro ficou sem problemas e nada está pronto para começar, porque as histórias dos épicos 1 a 3 ainda esperam o teste real do dono (a 9.1 é a primeira a liberar).

### Nova interface, primeira fatia construída (2026-12-16, branch `feat/nova-interface`)

- **O que houve:** o dono pediu o front novo pronto no mesmo dia, sem perguntas. A Sofia fatiou o épico E15 em quatro histórias (15.1 a 15.4, 22 requisitos `E15-REQ`) e eu construí as quatro na branch `feat/nova-interface`, sem push. Fora da fatia, por dependerem de dados da Meta ou de desenho: Visão geral, Público, Stories, Relatórios, celular, paleta com IA, mapa de calor, dicas de IA.
- **Construído:** tokens do `DESIGN.md` versão 2 como tema (escuro padrão, claro como variante, escolha guardada, cores da marca vindas da identidade salva); fontes Bricolage Grotesque, Instrument Sans e Geist Mono; barra superior (empresa, campo ⌘K, pílula de conexão com o estado do token, tema, avatar com Sair); dock flutuante com os nomes ao passar o mouse e ponto de pendência no Calendário; paleta ⌘K só de telas e atalhos; resumo do mês no topo do Calendário; tela Posts (grade com miniatura, filtros pela situação dos números, ordenação, gaveta de detalhe, "sem dado" nunca como zero) no lugar de Insights, com `/insights` redirecionando. O menu lateral (`components/Sidebar.tsx`) saiu.
- **Decisões minhas, para o dono corrigir:** a grade filtra pela situação dos números e não por tipo (hoje só há posts de feed); sem gráfico de evolução (só existe a última coleta); o Login manteve o visual espacial e só ganhou as fontes; ícones em SVG próprio, nada instalado.
- **Verificado:** `npm test` (33 arquivos, 385 testes), `npm run typecheck` e `npm run lint` com código 0; `tickets.py status` sem problemas.
- **Conferido no navegador (2026-12-16, depois que o dono entrou no painel):** Criar post, Calendário (com o resumo do mês) e Posts (grade, gaveta, paleta ⌘K, tema escuro e claro, pílula verde com a conta) abrem e leem bem. Como o banco não responde daqui, as telas de dados foram vistas com dados simulados no navegador. Dois defeitos achados e corrigidos: a classe `.palette` da paleta ⌘K colidia com a lista de cores da Identidade, e um erro antigo de carga ficava sobre a lista de Posts depois de voltar à tela.
- **Segunda passada (2026-12-16, a pedido do dono: "as telas não estão iguais"):** a primeira fatia trocou tema, barra e dock, mas mantinha a composição antiga das telas. Criar post passou a ter dois cartões (formulário e prévia) com a legenda "Estúdio com IA"; Posts ganhou chips de tipo e origem sobre a miniatura, filtros em pílulas e números em cartões na gaveta; a barra superior mostra "Painel de marketing" e a pílula diz "Conectada". Ficam de fora, por dependerem de dados ou decisão: Reels/Carrossel, gráfico de evolução, "Criar variação", tempo médio e retenção.
- **Calendário (2026-12-16):** o Stitch não desenhou esta tela (o `EXPERIENCE.md` diz só "segue o padrão"), então foi composta na mesma linguagem: cabeçalho com as ações (Importar, Adicionar post), cartão do mês com a grade em ladrilhos, coluna lateral com "Próximo post" (cartão azul) e o resumo do mês, e a lista "Posts de ..." em cartões. Vista no escuro e no claro, com dados simulados.
- **Identidade (2026-12-16):** também sem desenho do Stitch. A faixa da marca continua com a cor da empresa; Cores, Layouts, Estilo, "Como um post fica" e o envio de posts viraram cartões, com os rótulos em fonte mono. Vista no escuro e no claro, com uma marca simulada.
- **Conexão do Instagram (2026-12-16):** a conta conectada virou um cartão com o nome, o estado em chip colorido (verde, âmbar ou vermelho) e as ações; "Trocar a conta" é outro cartão ao lado em tela larga. Vista conectada e com token vencido, no escuro e no claro, com a resposta da conta simulada. O fluxo de conectar com token real continua sendo passo manual do dono.
- **Todas as telas do front com dados de exemplo (2026-12-16, a pedido do dono: "todas as telas do front primeiro mockadas"):** Visão geral (`/visao-geral`), Posts no desenho (grade, filtros por tipo, ordenação, gaveta com métricas e gráfico), Público (idade e gênero, cidades, mapa de calor), Stories e Relatórios (estes dois sem desenho do Stitch, compostos na mesma linguagem) passaram a existir com números de exemplo determinísticos em `lib/mock/painel.ts`. O modo "dados de exemplo" (`lib/demo.ts`, `lib/use-demo.ts`) vem ligado por padrão: ligado mostra o exemplo com a faixa "Dados de exemplo"; desligado mostra o estado vazio do desenho (e, em Posts, a lista real dos publicados). Também no shell: dock com as oito telas na ordem do desenho, atalho "G depois uma letra" (G P abre Posts), comando da paleta para ligar ou desligar o exemplo, campo "Pedir ou buscar…" com o brilho de IA (só navegação, sem IA que executa pedidos), marca com quatro quadradinhos e banner vermelho quando a Meta recusa o token (`ConnectionBanner`, mesma leitura da conta que a pílula). Nada disso lê o banco nem a Meta ainda: ligar cada tela aos dados reais é o passo seguinte, tela por tela. Em Relatórios o "Baixar CSV" funciona com o exemplo; PDF é "em breve". Conferido no navegador em escuro e claro (Visão geral, Posts, Público, Stories, Relatórios, paleta, estado vazio). Testes: 37 arquivos, 411 verdes; `typecheck` e `lint` com código 0.
- **Calendário e Identidade no desenho do dono (2026-12-16, o dono mandou as duas telas desenhadas):** Calendário: legenda na linha do mês com bolinhas azul, lima, violeta e cinza; setas redondas; dias baixos com os fins de semana mais escuros; "Hoje" no dia atual; post gerado vira pílula lima com ✓ (sem miniatura na grade); cartão azul do próximo post com pílula preta da data e botão preto; barra do mês em lima. Identidade: os três botões subiram para o cabeçalho (Analisar novos posts, Restaurar padrão, Editar identidade); faixa da marca em azul escuro; Cores ao lado de "Como um post fica" e Layouts ao lado de Estilo, com os rótulos em mono. Dock: o botão "+" já não corta o nome "Criar post" ao expandir, e o ponto de pendência saiu de cima do nome do Calendário. Conferido no navegador; 411 testes e `lint` verdes.
- **Posts com dados reais da Meta (2026-12-16, a pedido do dono: trocar os mocks por dados reais; histórias 10.1 e a parte de posts da 10.3):** a tela Posts, com o modo de exemplo desligado, lista os posts, reels e carrosséis da conta, inclusive os publicados fora do painel, com os números mais recentes e o gráfico de como o alcance evoluiu a cada coleta; o que a Meta não devolve aparece como "sem números", nunca zero. Duas tabelas novas (`InstagramMedia` e `MediaInsight`, migração `20261216150000_posts_reais`, gerada sem banco; **o dono precisa aplicá-la**), cliente da Meta em `lib/publishing/instagram-media.ts` (lista paginada pelo cursor, métricas por tipo, uma a uma quando a Meta recusa), núcleo da coleta em `lib/publishing/media-insights.ts` (mesma cadência de insights, limite de 40 por rodada, token recusado marca a conta e para a coleta dela), job `POST /api/jobs/coletar-posts`, botão `POST /api/midia/atualizar` e leitura `GET /api/midia`. A tela foi separada em `PostsPanel` (visual, recebe a lista) com `DemoPosts` (exemplo) e `RealPosts` (Meta); `PostsGrid` saiu, porque não era mais usado (as rotas `/api/insights` e o job de insights das publicações do painel continuam). Testes novos sem banco, rede nem chave (Meta e repositório simulados); `npm test`, `typecheck` e `lint` com código 0. **Não verificado contra a Meta real:** nada. Dependem da conta do dono: se o carrossel tem números, se `views`, `reels_skip_rate` e `ig_reels_video_view_total_time` (marcadas "em desenvolvimento") voltam, a unidade da taxa de pulos (o painel mostra o número como a Meta devolve, com "%") e se reels pedem `profile_visits`/`follows`.
- **Visão geral e Público com dados reais da Meta (2026-12-16, histórias 9.1, 9.2 e 9.3, branch `claude/conta-publico-696059`):** duas tabelas novas (`AccountInsightDaily`, um dia por linha, e `AudienceSnapshot`, a leitura semanal), com a migração `20261216120000_conta_publico` gerada sem banco (quem aplica é o dono). `lib/publishing/instagram-account-insights.ts` lê na Meta o total de seguidores, as métricas do dia (alcance, visualizações, visitas e toques no perfil, contas engajadas, interações), os seguidores novos, a demografia e os seguidores online; `lib/publishing/account-insights.ts` é o núcleo testável da coleta (30 dias para trás na primeira vez, dia provisório refeito, métrica recusada vira aviso, token recusado marca a conta pelo `guardProvider`). Jobs `POST /api/jobs/coletar-conta` (diário) e `coletar-publico` (semanal) e o botão `POST /api/conta/atualizar`. Leitura em `GET /api/conta/visao-geral?periodo=7d|30d|90d` e `GET /api/conta/publico`, com os cálculos (período contra anterior, pico, mapa de calor 7x8) em `lib/account-view.ts`. As telas Visão geral e Público mostram o exemplo com o modo ligado e os números reais com ele desligado (carregando, vazio, erro, "sem dado" no lugar de zero); o bloco "O que mais alcançou" fica escondido até a lista de posts existir. Testes novos sem banco nem rede. **Não conferido contra a Meta real:** o fuso do "dia" da Meta, se `profile_views`, `follower_count` e `online_followers` ainda existem (a doc atual não os lista), `timeframe=this_month` na demografia e o que `follows_and_unfollows` entrega (por isso "deixaram de seguir" ainda não é gravado).
- **Stories com dados reais (2026-12-16, histórias 10.2 e a parte de stories da 10.3):** duas tabelas novas (`InstagramStory`, uma linha por story, e `StoryInsight`, uma linha nova por coleta, números nulos quando a Meta não os devolve) com a migração `20261216150000_stories_reais`, gerada sem banco e **ainda não aplicada**. `lib/publishing/instagram-stories.ts` lista `/{conta}/stories` e lê `/{story}/insights` (alcance, visualizações, respostas, compartilhamentos, seguidores ganhos, visitas ao perfil, interações e a navegação com `story_navigation_action_type`); recusa `(#10) Not enough viewers` vira o registro "poucos espectadores"; métrica recusada é tentada uma a uma e o que faltou vira nulo com aviso. O núcleo `lib/publishing/story-insights.ts` roda de 3 em 3 horas (job `POST /api/jobs/coletar-stories`, linha de cron em `docs/agendador-instagram.md`) e pelo botão "Atualizar agora" (`POST /api/stories/atualizar`), marca como expirado o que sumiu da lista e, com token recusado (190), marca a conta e para. `GET /api/stories` devolve os últimos 30 dias com a série de coletas, sem token nem ID da Meta. A tela Stories, com o exemplo desligado, mostra carregando, vazio, erro, "sem dado" e "poucos espectadores" no lugar de zero; o exemplo ligado continua igual. A Meta não dá retenção por quadro (cada story é um quadro só), então a tela mostra os números de navegação (avançar, voltar, sair, próximo story) quando vêm. Testes: 40 arquivos, 461 verdes; `typecheck` e `lint` com código 0. **Não visto contra a Meta real:** os nomes das métricas de story (algumas "em desenvolvimento"), o formato da navegação e a frase do erro de poucos espectadores vêm só da documentação; falta conferir com um story de verdade e a tela no navegador.
- **Três frentes de dados reais juntas na `main` (2026-12-16):** Posts, Visão geral/Público e Stories foram construídos em três sessões paralelas (cada uma na sua branch) e juntadas aqui. O esquema do Prisma foi recomposto à mão na junção (as três acrescentavam modelos no fim do arquivo): `InstagramMedia`/`MediaInsight`, `AccountInsightDaily`/`AudienceSnapshot` e `InstagramStory`/`StoryInsight` (+ enum `StoryTipo`); as migrações ficaram `20261216120000_conta_publico`, `20261216150000_posts_reais` e `20261216150100_stories_reais` (a de stories foi renomeada para não repetir o horário da de posts). A faixa "O que mais alcançou" da Visão geral passou a vir dos posts coletados (`lib/top-posts.ts`). O ESLint ignora `.claude/**` (as worktrees têm `.next` próprio). Com o exemplo desligado e sem a migração aplicada, as telas mostram o estado de erro, não zero. Falta o dono: aplicar as três migrações (`npm run db:migrate`), agendar os quatro jobs (`coletar-posts`, `coletar-conta`, `coletar-publico`, `coletar-stories`; veja `docs/agendador-instagram.md`), conferir as permissões do token e olhar os números reais contra o app do Instagram. 597 testes verdes; `typecheck` e `lint` com código 0.
- **Criar post igual ao desenho do Stitch (2026-12-16, branch `claude/criar-post-desenho-645350`):** a tela por dentro segue o `criar-post.html`: à esquerda o cartão "Estúdio com IA / Criar novo post" com Tema (campo grande; ⌘ ou Ctrl + Enter gera), Formato e IA do texto em controles segmentados em pílula e "Gerar post" largo; as datas comemorativas viraram sugestões discretas abaixo do Tema; objetivo, rede social e modo da arte ficaram em "Mais opções" (abre na própria tela). À direita, a arte ao lado da "Legenda gerada" (um toque abre a edição; contador "186 de 2.200 caracteres", hashtags em destaque, "Escrita com <IA> · <tom da marca>", copiar e baixar), o cartão "Publicar em @conta" com os dois caminhos (publicar agora e agendar para data e hora; mesmas regras e mensagens de antes, mais a pílula de estado) e, recolhido, o bloco de prompts e JSON para outra IA. Estados vazio, gerando, erro de imagem e formato desatualizado ficaram no visual novo. Sem dia do calendário o post não é salvo, e o cartão de publicar diz isso em vez de sumir. O "melhor horário sugerido" lê o mesmo pico do mapa de calor do Público (exemplo no modo de exemplo, leitura real fora dele). CSS novo em `app/criar-post.css` (só variáveis do tema); regras de mostrar em `app/_home/caption-view.ts`, com teste. Nenhum contrato de API nem regra de geração mudou. Visto no navegador (servidor próprio, IA simulada só no navegador): escuro em 1360 px (vazio, gerando, resultado, edição, erro de imagem, post salvo com o cartão de publicar), claro em 1360 px e claro em 390 px. O CSS antigo de Criar post em `globals.css` (`.workbench`, `.controls`, `.stage-col`, `.actionbar`, `.desk`, `.plate` etc.) ficou sem uso e pode sair numa limpeza.
- **Ainda não visto:** Criar post com o formato Story (arte alta) e no escuro em 390 px (a sessão do navegador expirou durante a conferência); Identidade e a tela de conexão do Instagram com dados (herdam o tema pelas variáveis); celular das telas novas e a conferência dos números de exemplo contra a Meta real; miniaturas dos posts (a rota de imagem também depende do banco); celular (abaixo de 900 px).
- **Épicos 11, 12 e 13 refinados e fatiados (2026-12-16, Sofia, sem perguntas ao dono):** `epic-interacoes` (4 histórias, 27 requisitos), `epic-descoberta` (4 histórias, 25) e `epic-publicar-mais-formatos` (4 histórias, 28), todos `refined: true`. Documentação da Meta lida hoje: comentários e marcações têm lista (menções só chegam por webhook); hashtag tem cota de 30 por semana e pode exigir revisão do app; business discovery só entrega dados públicos; story, carrossel (2 a 20 itens) e reels (MP4/MOV, até 300 MB) têm requisitos próprios. Mensagens diretas e a revisão da Meta ficaram como Unknown. Primeiras construíveis: 11.1, 12.1 e 13.1. Nada de código foi tocado.
- **Ainda não visto:** Identidade e a tela de conexão do Instagram com dados (herdam o tema pelas variáveis); celular das telas novas e a conferência dos números de exemplo contra a Meta real; miniaturas dos posts (a rota de imagem também depende do banco); celular (abaixo de 900 px).

### Pendente com o dono

1. ~~Onde o app roda em produção?~~ Respondido: VPS com HTTPS público. Falta o dono dizer como o VPS faz o deploy (de qual branch) e se há `cron` disponível para o agendador.
2. ~~App na Meta e conta profissional?~~ Respondido: app criado e conta @intercertsolucoes conectada pelo teste.
3. Aprova a ordem das fases e subir o custo de IA (R-20) para "Vai ter"? (sem resposta ainda; segue o plano como proposto)
4. Carrossel e reels: reels significa publicar um vídeo que o dono envia pronto?
5. Sobre o `sharp` (conversão de PNG para JPEG): pode entrar no `package.json`?
