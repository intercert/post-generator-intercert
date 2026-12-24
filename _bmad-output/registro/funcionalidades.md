# Funcionalidades: decisão, fase e estado

Fonte da verdade do que será feito. Decisões do dono em 2026-12-14 ([decisoes](../decisoes-funcionalidades.md)). A coluna **Fase** é uma proposta minha, ainda sem aprovação do dono. A coluna **Estado** é atualizada a cada etapa; cada mudança também entra no [diário](diario.md).

| ID | Funcionalidade | Decisão do dono | Fase proposta | Épico | Estado |
|---|---|---|---|---|---|
| R-01 | Conectar a conta colando o token gerado no painel da Meta | Não vai ter (decisão do dono em 2026-12-14: só o login do Instagram) | - | E01 | descartado |
| R-02 | Mostrar o estado da conta (conectada, perto de vencer, vencida, revogada) | Vai ter | 1 | E01 | construída na história 1.1 (mostra o estado); a história 1.2 (construída) marca vencida/revogada quando a Meta recusa o token e avisa na tela, com "Conferir agora"; falta ver na Meta de verdade; falta testar com o banco real |
| R-03 | Renovar o token sozinho antes de vencer | Vai ter | 1 | E01 | descartada por ora (2026-12-15): o token do dono nunca expira; a revogação é coberta pela história 1.2 |
| R-04 | Desconectar a conta | Vai ter | 1 | E01 | construída na história 1.1; falta testar com o banco real |
| R-05 | Botão "Aprovar e publicar" na tela do post | Vai ter | 1 | E02 | construída na história 2.1; falta publicar de verdade (teste do dono no servidor) |
| R-06 | Publicar uma imagem com legenda no feed | Vai ter | 1 | E02 | construída na história 2.1; falta publicar de verdade (teste do dono no servidor) |
| R-07 | Marcar o item do calendário como "postado" sozinho | Vai ter | 1 | E02 | construída na história 2.1; falta publicar de verdade (teste do dono no servidor) |
| R-08 | Se a publicação falhar, mostrar o motivo e não marcar como postado | Vai ter | 1 | E02 | construída na história 2.1; falta publicar de verdade (teste do dono no servidor) |
| R-09 | Respeitar o limite diário de publicações da Meta | Vai ter | 1 | E02 | construída na história 2.1; falta publicar de verdade (teste do dono no servidor) |
| R-10 | Coletar os números de cada post publicado | Vai ter | 1 | E03 | construída na história 3.1; falta aplicar a migração, ligar o cron e testar com a Meta |
| R-11 | Tela com os números de cada post | Vai ter | 1 | E03 | construída na história 3.2; falta o dono ver com dados reais |
| R-12 | Botão "Atualizar insights" | Vai ter | 1 | E03 | construída na história 3.2; falta o dono ver com dados reais |
| R-13 | Comparar posts e ordenar por desempenho | Vai ter | 1 | E03 | construída na história 3.2 (ordenar por coluna e taxa de interação); falta o dono ver com dados reais |
| R-14 | Publicar stories | Vai ter | 2 | E13 | fatiado em 2026-12-16 (épico fino, falta ler a doc e decidir a origem do conteúdo); não iniciado |
| R-15 | Publicar carrossel | Vai ter | 2 | E13 | fatiado em 2026-12-16 (épico fino; limite de itens 10 ou 20 a confirmar); não iniciado |
| R-16 | Publicar reels e vídeo | Vai ter | 2 | E13 | fatiado em 2026-12-16 (épico fino; o painel não gera vídeo, falta decidir a origem); não iniciado |
| R-17 | Agendar a publicação para um dia e hora | Vai ter, **prioridade máxima do dono** | 1 (último passo, depois de publicar) | E02+ | construída na história 2.2; falta ligar o cron e testar no servidor |
| R-18 | Publicar em outras redes (Facebook, LinkedIn) | Depois | - | novo | decidido, não iniciado |
| R-19 | Escolher Claude, OpenAI ou Gemini por tarefa | Vai ter | 2 | E04 | decidido, não iniciado |
| R-20 | Registrar provedor, modelo e custo de cada chamada de IA | Depois (proposta: subir para Vai ter, pois R-21 depende) | 2 | E04 | decidido, não iniciado |
| R-21 | Teto de gasto de IA com aviso | Vai ter | 2 | E04 | decidido, não iniciado |
| R-22 | Mostrar erro em vez da foto padrão do Unsplash quando as IAs de imagem falham | Vai ter | 1 (fatia rápida) | E04 | construída em `feat/erro-sem-foto-padrao` (falta o dono ver na tela) |
| R-23 | Agente de pauta | Vai ter | 3 | E05 | decidido, não iniciado |
| R-24 | Agente de texto | Vai ter | 3 | E05 | decidido, não iniciado |
| R-25 | Agente de arte | Vai ter | 3 | E05 | decidido, não iniciado |
| R-26 | Agente revisor | Vai ter | 3 | E05 | decidido, não iniciado |
| R-27 | Agente analista | Vai ter | 3 | E05 | decidido, não iniciado |
| R-28 | Login por usuário | Vai ter | 4 | E06 | decidido, não iniciado |
| R-29 | Várias empresas no mesmo painel, isoladas | Vai ter | 4 | E06 | decidido, não iniciado |
| R-30 | Convidar pessoas e definir papéis | Vai ter | 4 | E06 | decidido, não iniciado |
| R-31 | Conectar o Instagram do cliente por login (login do Instagram, OAuth) | Vai ter | 1 (conta do dono) e 4 (clientes) | E01 e E06 | decidido, não iniciado |
| R-32 | White label: domínio, nome e identidade visual por cliente | Depois | 5 | E07 | decidido, não iniciado |
| R-33 | Planos, limites de uso e cobrança | Depois | 5 | E08 | decidido, não iniciado |
| R-34 | Fila de tarefas com nova tentativa | Vai ter | 2 | transversal | decidido, não iniciado |
| R-35 | Aprovação com comentários e histórico | Vai ter | 4 | E02+ | decidido, não iniciado |
| R-36 | Sugestão do melhor horário para postar | Vai ter | 3 | E03+ | decidido, não iniciado |
| R-37 | Relatório mensal automático | Vai ter | 3 | E03+ | decidido, não iniciado |
| R-38 | Banco de mídia e versões da marca | Vai ter | 4 | novo | decidido, não iniciado |
| R-39 | Registro de auditoria | Vai ter | 4 | E06 | decidido, não iniciado |
| R-40 | Alertas (token, falha ao publicar, custo) | Vai ter | 2 | transversal | decidido, não iniciado |
| R-41 | Sugestão de resposta a comentários pela IA, com aprovação | Vai ter | 3 | E05+ | decidido, não iniciado |
| R-42 | Monitoramento e testes automáticos a cada mudança (CI) | Vai ter | 1 (fatia rápida) | transversal | construída em `feat/ci-github-actions` (só a parte de testes; monitoramento em produção fica de fora; falta a primeira rodada no GitHub) |
| R-43 | Números da conta por dia: alcance, visualizações, interações, curtidas, comentários, salvamentos, compartilhamentos, reposts, contas engajadas e toques no perfil | Vai ter (pedido do dono em 2026-12-16: todas as informações que a API der) | 2 | E09 | parcial em `claude/conta-publico-696059`: coleta e tela de alcance, visualizações, visitas e toques no perfil, contas engajadas e interações; faltam curtidas, comentários, salvamentos, compartilhamentos, reposts e as divisões por tipo; falta aplicar a migração e conferir contra a conta real |
| R-44 | Seguidores por dia e quem seguiu e deixou de seguir | Vai ter | 2 | E09 | construída em `claude/conta-publico-696059` (história 9.1): coleta diária da conta, sem "deixaram de seguir" ainda; falta aplicar a migração e conferir contra a conta real |
| R-45 | Público por idade, cidade, país e gênero, e melhores horários dos seguidores | Vai ter | 2 | E09 | construída em `claude/conta-publico-696059` (histórias 9.2 e 9.3): coleta semanal e telas Visão geral e Público com dados reais (modo de exemplo desligado); falta aplicar a migração e conferir contra a conta real |
| R-46 | Todos os posts e reels da conta, inclusive os publicados fora do painel, com números | Vai ter | 2 | E10 | fatiado (histórias 10.1 e 10.3); a coleta (lista da conta, números por tipo, job, botão) e a tela Posts com dados reais foram construídas em 2026-12-16 na branch `claude/posts-reais-8ef12b`; falta o dono aplicar a migração `20261216150000_posts_reais`, agendar `coletar-posts` e conferir os números com o app do Instagram |
| R-47 | Números dos stories (só ficam 24 horas na Meta) | Vai ter | 2 | E10 | coleta de 3 em 3 horas e tela Stories com dados reais construídas em 2026-12-16 (história 10.2 e a parte de stories da 10.3); falta aplicar a migração `stories_reais`, ligar o cron e conferir com um story real |
| R-48 | Menções, marcações e comentários da conta | Vai ter | 3 | E11 | épico fino; falta ler a doc da Meta |
| R-49 | Responder e esconder comentários pelo painel | Vai ter, se a Meta permitir | 3 | E11 | épico fino; não verificado se a API permite |
| R-50 | Pesquisar hashtags e acompanhar contas de concorrentes | Vai ter | 3 | E12 | épico fino; limites e permissões não verificados |
| R-51 | Relatórios: comparar posts, formatos e períodos, melhores horários para publicar | Vai ter | 3 | E14 | construída em `claude/relatorios-reais-b90fc6` (história 14.1): relatórios mensal, semanal e de campanha calculados na hora dos números coletados, página para imprimir/salvar em PDF e CSV; falta o dono ver com dados reais. Fica para depois: melhor dia/hora pelos posts, comparar formatos por média e o relatório por e-mail (R-37) |
| R-52 | Nova interface do painel (sistema visual e telas redesenhadas) | Vai ter (o dono pediu mudanças "drásticas e gigantescas") | 2 | E15 | primeira fatia construída em 2026-12-16 na branch `feat/nova-interface` (histórias 15.1 a 15.4: tema escuro e claro, barra superior, dock, paleta ⌘K, resumo do mês no Calendário, tela Posts no lugar de Insights); falta conferir no navegador. Visão geral, Público, Stories e Relatórios já existem como telas **com dados de exemplo** (modo ligado por padrão, `lib/mock/painel.ts`); ligá-las à coleta real fica para os épicos 9, 10 e 14, e o celular também |
| R-53 | Fazedor de funil com IA (Arquiteto de funil): o dono descreve objetivo e oferta e a agência monta as 4 etapas, as peças e o que medir; só planeja, o dono aprova | Vai ter (pedido do dono em 2026-12-17) | 3 | E05 | núcleo construído em 2026-12-17 na branch `claude/funil-nucleo-5f0cf5`: modelo por objetivo, IA validada (tarefa `funil-marketing`), rotas `/api/agentes/funil`, decisão na caixa de Aprovações e agente ativo; as telas e o envio das peças à agência vêm em outras frentes; falta o dono aplicar a migração `20261217170000_funil` e ver com IA e banco reais |
| R-54 | Fazedor de funil com IA: o Arquiteto de funil monta a jornada em quatro etapas (atração, interesse, decisão, relacionamento) com peças por etapa; o dono aprova, edita e envia as peças à agência | Vai ter (pedido do dono em 2026-12-17) | 2 | agência | contrato em `9abbf3f`; frente da tela construída em `claude/funil-tela-3119f6` (`/funil`, núcleo `funnel-view.ts` testado; só visto no navegador com respostas simuladas); as rotas e a IA vêm das frentes do núcleo e do envio, e falta a junção, aplicar a migração e ver com dados reais |
| R-55 | Fazedor de funil: enviar as peças do funil à agência e escrever o texto das peças de apoio | Vai ter (o dono pediu um "fazedor de funil com IA") | 2 | E05 | frente de envio construída em 2026-12-17 na branch `claude/funil-envio-93a5f6`: `POST /api/agentes/funil/[id]/enviar` (um pedido `planejado` com post e revisão por peça do Instagram) e `POST …/pecas/[pecaId]/texto` (isca, mensagem e página); tudo testado só com repositórios em memória e IA simulada, falta testar com o banco e a IA reais |
| R-56 | Leads (CRM leve): ficha de quem entrou em contato, com estágio, valor e próxima ação, num quadro; sem integração com a Meta nem mensagem automática | Vai ter (decisão do dono em 2026-12-17: só um CRM leve) | 2 | agência | frente dos leads construída em 2026-12-18 na branch `claude/leads-cd6da3`: `GET/POST /api/leads`, `PATCH/DELETE /api/leads/[id]`, tela `/leads` (quadro por estágio, painel lateral, resumo, filtros) e regras em `lib/leads/lead.ts`; só o dono cadastra e move (AD-8); testes com repositório simulado; falta ver com o banco real e logado |
| R-58 | Funil no Calendário: as peças dos funis aprovados caem nos dias do calendário (início do funil + dia da peça − 1), com atraso destacado e a lista de funis sem dia de início | Vai ter (o dono quer a agenda como plano de trabalho) | 2 | E05 | construída em 2026-12-17 na branch `claude/funil-agenda-e70d6f`: bloco "Funis no mês" no Calendário, `GET /api/agentes/funil/agenda` e `PUT /api/agentes/funil/[id]/inicio`; só mostra o plano (nada é publicado nem agendado, AD-8) e testada só com repositório em memória; falta ver a tela no navegador com dados reais e a tela `/funil` abrir o funil pelo `?id=` |
| R-57 | Fazedor de funil: medir o resultado do funil por etapa (ligar cada peça do Instagram ao post do calendário e somar os números do post, mais os leads do funil) | Vai ter (o dono pediu um "fazedor de funil com IA") | 3 | E05 | construída em 2026-12-18 na branch `claude/funil-medicao-4e59e9`: `POST …/vinculo` e `GET …/resultados`, painel "Resultados" e "Ligar ao post publicado" em `/funil`; números ausentes aparecem como "Sem dado" e a tela explica a falta da permissão `instagram_manage_insights`; testado só com repositórios em memória e respostas simuladas, falta ver com o banco e a Meta reais. Fica para depois: abrir o Criar post com `?funil=&peca=` e ligar sozinho ao salvar |

Já existem e funcionam (R-00a a R-00d): gerar post com texto e arte e a marca; calendário de datas; marca aprendida de posts de exemplo; texto com Claude, OpenAI ou Gemini, com troca automática.

Contagem: 37 Vai ter, 4 Depois, 1 Não vai ter (R-01, descartado depois da lista inicial de 37, 5 e 0). Em 2026-12-16 entraram mais 10 Vai ter (R-43 a R-52), pedidos pelo dono. Em 2026-12-17 entrou R-53 (fazedor de funil), também pedido pelo dono.
