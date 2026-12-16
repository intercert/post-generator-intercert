---
name: Painel de marketing Intercert
version: 2
status: draft
sources:
  - ../../../initiative-painel-marketing.md
  - ../epic-nova-interface.md
  - ../../epic-visao-geral-da-conta/epic-visao-geral-da-conta.md
  - ../../epic-todos-os-posts-e-stories/epic-todos-os-posts-e-stories.md
  - DESIGN.md
  - stitch-prompt.md
  - imports/
updated: 2026-12-16
---

# Painel de marketing Intercert — Experience Spine (versão 2)

## Foundation

Aplicação web em Next.js 16 com Tailwind 4, uso principal em computador, com leitura confortável no celular. Uma pessoa por vez por empresa; o login é único hoje e vira sessão com empresa no E06 do PRD. O visual está em [DESIGN.md](DESIGN.md).

Esta versão 2 nasceu de uma exigência do dono em 2026-12-16: visual atual, sem cara de template. O desenho foi gerado no Google Stitch a partir de [stitch-prompt.md](stitch-prompt.md) e conferido pela Sally (contraste, estados que faltavam, itens fora dos requisitos). As exportações estão em [imports/](imports/). A versão 1 (menu lateral escuro, fundo claro) está em [mockups-v1](mockups-v1/) e foi substituída.

Postura: as telas atuais (`app/page.tsx`, `calendario`, `marca`, `insights`, `instagram`) migram para este sistema. Cores vêm da identidade da empresa, o que prepara o white label (E07) sem entregá-lo. As exportações usam Tailwind por CDN com configuração da versão 3; no app, os tokens do `DESIGN.md` entram como tema do Tailwind 4 (decisão de construção, veja Open questions).

## Information Architecture

Sem menu lateral. A navegação tem três peças: o **dock** flutuante embaixo, a **barra superior** e o **campo de comando (⌘K)**.

| Peça | O que faz |
|---|---|
| Dock | Vai para as telas principais. Ordem: Visão geral, Posts, Stories, Público, Relatórios, divisor, **Criar post** (azul), Calendário, Identidade |
| Barra superior | Espaço de trabalho (nome da empresa), campo de comando, pílula de conexão com `@conta` e estado, avatar |
| Pílula de conexão | Abre a tela de conexão do Instagram (conectar, conferir, desconectar, estado do token) |
| Campo de comando (⌘K) | Vai a qualquer tela, aciona ações rápidas e busca |

| Tela | De onde se chega | Para que serve | Épico e requisitos |
|---|---|---|---|
| Visão geral | Dock | Números da conta no período contra o anterior, melhor horário e posts que mais alcançaram | E09-REQ-14, E09-REQ-16 |
| Posts | Dock, "Ver todos os posts" | Todos os posts e reels em grade, filtros, ordenar, detalhe em gaveta e evolução | E10-REQ-12, 13, 15, 16 |
| Stories | Dock | Stories coletados, com números e data da coleta | E10-REQ-14 |
| Público | Dock | Idade, gênero, cidade, país e horários dos seguidores | E09-REQ-15 |
| Relatórios | Dock | Comparar posts, formatos e períodos; melhores horários para publicar | E14 (épico fino) |
| Criar post | Dock (botão azul), dia do calendário | Gerar, revisar, aprovar e publicar ou agendar | E02 (existente), E13 |
| Calendário | Dock | Datas, posts do mês, o que falta fazer, resumo do mês | existente |
| Identidade | Dock | Marca aprendida de posts de exemplo; define as cores do painel | existente |
| Conexão do Instagram | Pílula de conexão | Conectar a conta e ver o estado | E01 (existente) |

**O que o desenho do Stitch tirou do menu de hoje e a Sally devolveu:**

- O resumo do mês ("9 de 20 postados") e o "próximo post" ficam no topo da tela **Calendário**. O ícone do Calendário no dock leva um ponto quando há posts pendentes (o menu de hoje já avisa isso).
- O item "Insights" de hoje é absorvido por **Posts**. Nada do que ele faz se perde.

**Crescimento do dock:** Interações (E11) e Descoberta (E12) entram no grupo Instagram quando existirem. Com mais de dez itens, o fim do dock ganha um item "Mais" com os menos usados.

Janela por cima: uma por vez (gaveta de detalhe, paleta de comandos ou seletor de datas). A gaveta nunca cobre a barra superior.

→ Referências do Stitch: [visão geral escuro](imports/visao-geral-escuro.html), [claro](imports/visao-geral-claro.html), [posts](imports/posts.html), [público](imports/publico.html), [criar post](imports/criar-post.html), [paleta](imports/paleta-de-comandos.html), [estados](imports/estados-do-sistema.html). Os links entre telas dentro dessas exportações não funcionam fora do Stitch. Este arquivo vence em caso de conflito.

## Voice and Tone

Português do Brasil, com acentos, direto e caloroso. Fala com a pessoa por "você" e fala em nome do painel, nunca em primeira pessoa.

- **Frase de abertura de cada tela de dados:** uma frase completa, no máximo duas linhas, com o fato mais importante em destaque. Só afirma o que os números mostram. Se não há dado suficiente, diz isso.
- **Botões:** verbo primeiro, até quatro palavras, sem ponto: "Aprovar e agendar", "Coletar agora", "Reconectar agora".
- **Campo de comando:** "Pedir ou buscar…"; dentro da paleta, "Pedir à IA ou ir para uma tela…". Sugestões em verbo: "Criar post sobre Natal", "Abrir Calendário".
- **Erros:** dizem o que aconteceu e o que fazer, sem "Erro:" e sem texto técnico da Meta cru. O texto da Meta aparece em um detalhe que se abre, nunca o token.
- **Vazios:** convite, não desculpa. Título diz o que a tela vai mostrar, uma frase diz quando aparece, o botão faz acontecer.
- **Evitar:** "com sucesso", "por favor", exclamação em texto do sistema, "simplesmente", "clique aqui".
- **Números e datas:** `48,2 mil`, `4.612`, `+12%`, `16/12/2026`, `19h`. Variação sempre com o período de comparação.

## Component Patterns

- **Frase de abertura:** ideia principal em cor de destaque, segunda ideia com sublinhado. Atualiza quando o período muda.
- **Cartão de número (KPI):** rótulo, valor, variação com seta e linha de tendência. Métrica que a Meta devolveu vazia mostra "sem dado" em cinza e não entra na variação.
- **Cartão principal com gráfico:** número grande, variação, gráfico do período contra o anterior (tracejado) e uma dica de uma linha com o que se destaca (veja Open questions sobre a origem dessa dica).
- **Seletor de período:** 7, 30 e 90 dias e "Escolher datas", mais a linha "Comparando com os 30 dias antes (17/10 a 15/11/2026)". Persiste entre Visão geral, Público e Posts.
- **Grade de posts:** miniaturas com tipo, origem (ou estado), alcance e interações. Filtros por tipo e origem, ordenação por alcance, interações ou data, sobre o que já foi coletado, sem chamar a Meta. Selecionar abre a gaveta de detalhe e marca a miniatura.
- **Gaveta de detalhe:** números completos (alcance, visualizações, curtidas, salvamentos; em reels, tempo médio e "pulam no início"), gráfico "Como os números evoluíram" com a data de cada coleta. Carrossel sem números próprios mostra "A Meta não entrega números deste carrossel". Post agendado mostra a data de publicação em vez de números.
- **Barras horizontais e mapa de calor (Público):** barras de idade e gênero, cidades e país, ordenadas do maior para o menor. O mapa de calor mostra dia da semana por faixa de hora, com legenda "Menos, Mais".
- **Bloco de publicar (Criar post):** "Aprovar e publicar agora" é a ação principal; ao lado, data e hora com "Aprovar e agendar". Depois da ação, mostra Agendado, Publicado ou Falhou. O texto "Melhor horário sugerido" sai da mesma regra do melhor horário da Visão geral.
- **Paleta de comandos:** sugestões em lista, a ativa realçada, a dica da tecla à direita, rodapé com "↑↓ navegar" e "↵ selecionar".

## State Patterns

| Estado | Como aparece |
|---|---|
| Carregando | Esqueleto no formato exato de cada bloco, com pulso lento. Depois de 10 s, "Ainda buscando. A Meta às vezes demora." |
| Vazio, conta conectada sem coleta | Ícone, título "Ainda não temos os números desta conta", frase "Faça a primeira leitura do Instagram para liberar os gráficos e recomendações de horário." e botão "Coletar agora" |
| Vazio, conta não conectada | Título "Conecte o Instagram para ver os números", botão "Conectar conta" que leva à conexão |
| Sem dado numa métrica | "sem dado" em cinza, com dica que explica ("A Meta não devolveu este número") |
| Dado provisório | Rótulo **provisório** (neutro, borda tracejada) nos últimos 2 dias; some depois de 48 horas |
| Story com poucos espectadores | "Poucos espectadores para a Meta mostrar números" |
| Coleta falhou | Faixa no topo com o motivo e "Tentar de novo". Os dados antigos continuam à vista, com a data da última coleta |
| Conta vencida ou revogada | Banner vermelho em toda tela do grupo Instagram: "O Instagram recusou o acesso. Reconecte a conta para voltar a ver os números." com o botão "Reconectar agora". A pílula de conexão troca o ponto verde por vermelho. Dados guardados continuam visíveis |
| Sem internet | Faixa "Sem conexão. Mostrando os últimos dados guardados." |
| Falta permissão no token | O bloco mostra "Falta permissão no token" e o detalhe diz qual |
| Posts sem seleção | Gaveta fechada; a grade ocupa a largura toda |
| Publicação | Chips **Agendado** (violeta), **Publicado** (lima), **Falhou** (vermelho, com motivo e "Tentar de novo"). Falhou nunca marca o post como postado (INV-4) |
| Imagem da IA falhou | Bloco "A imagem do post não foi gerada", motivo, texto já escrito e "Tentar de novo", sem foto padrão (R-22) |

## Interaction Primitives

- **⌘K** (ou Ctrl K) abre a paleta de qualquer tela; **Esc** fecha a paleta, a gaveta e o seletor de datas, uma camada por vez; **↑↓** e **↵** escolhem na paleta.
- **Atalhos de ida**: G e depois uma letra vai para a tela (P Posts, C Calendário, V Visão geral). A dica aparece na tela, como no botão "G depois P" da Visão geral.
- **Dock:** cada item tem dica de texto ao passar o mouse e ao receber foco. O item ativo mostra o nome. Tab percorre os itens na ordem visual.
- **Foco visível:** anel de 3 px na cor `dark-accent` em tudo que se alcança.
- **Atualizar:** "Coletar agora" troca para "Coletando…" e volta ao fim, sem bloquear a tela.
- **Aprovar:** publicar e agendar nunca acontecem sem clique do dono no botão (INV-1). Depois de agendar existe "Cancelar agendamento" até a hora marcada.
- **Seleção na grade:** clicar seleciona e abre a gaveta; clicar de novo desmarca; setas movem a seleção.
- **Tema:** abre em escuro e guarda a escolha da pessoa. O botão de tema fica na barra superior, junto do avatar.
- **Movimento:** só os três tempos do `DESIGN.md`. Com `prefers-reduced-motion`, nada se move.

## Accessibility Floor

Nenhum padrão formal (WCAG) foi pedido. O piso é legibilidade humana básica, medido nos pares de [DESIGN.md](DESIGN.md#colors):

- Texto sobre fundo com no mínimo 4,5 nos dois temas, depois das três correções listadas lá. Gráficos e bordas de campo com no mínimo 3.
- Nada abaixo de 12 px, rótulos em caixa alta incluídos.
- Estado nunca só por cor: seta e texto na variação, ícone e texto nos chips.
- Gráficos têm texto alternativo com a conclusão e a tabela de números em um detalhe que se abre.
- O dock tem rótulo acessível em todos os itens, mesmo sem nome visível.

## Responsive & Platform

- **1280 px ou mais:** barra superior completa, dock embaixo, grade bento de 12 colunas, gaveta de 384 px ao lado da grade de posts.
- **De 900 a 1279 px:** campo de comando vira ícone, grade em duas colunas, a gaveta cobre a grade (começa abaixo da barra superior).
- **Abaixo de 900 px:** uma coluna, frase em 28 px, dock vira a barra de abas embaixo (cinco itens e "Mais"), gaveta em tela cheia com "Voltar". O Stitch não entregou nenhuma tela de celular: esta regra vem do `DESIGN.md` e ainda não tem desenho.
- Só navegador; não há app instalável.

## Inspiration & Anti-patterns

Inspirações (gabarito do pedido): Linear, Raycast, Arc, Vercel, Attio e Granola, em nível de acabamento, nunca em cópia.

Anti-patterns: degradê roxo e azul, menu lateral cheio de ícones, cartão branco com sombra macia, ilustração de banco de imagens, mais de duas séries num gráfico, zero onde a Meta não deu dado, variação sem dizer com o que compara, lima sobre fundo claro, função em tela que não existe nos requisitos sem marca.

## Key Flows

Protagonista: **Marina**, dona do marketing de uma empresa pequena, que cuida do Instagram da empresa e não é analista.

### Flow 1 — Segunda de manhã (Marina, 8h45)

1. Marina abre o painel e cai na **Visão geral**. A frase diz "A conta cresceu 96 seguidores nos últimos 30 dias, e os reels foram o que mais alcançou."
2. Ela troca para "7 dias" e a frase e os cartões se atualizam, com a variação contra os 7 dias antes.
3. Clica no reel de maior alcance em "O que mais alcançou" e cai em **Posts** com aquele reel marcado e a gaveta aberta.
4. Na gaveta vê que 38% pulam no início e decide fazer o próximo vídeo com abertura mais forte. Clímax: ela entendeu o que funcionou sem ler gráfico.
5. Falha: conta vencida → banner vermelho, dados guardados à vista e "Reconectar agora" leva à conexão.

### Flow 2 — Publicar o post do dia (Marina, 14h, véspera de Natal)

1. No **Calendário**, o dia 24 aparece com "Natal" e o aviso de pendente. Marina clica nele e cai em **Criar post**, com dia e tema já preenchidos.
2. Escolhe formato quadrado e clica "Gerar post".
3. Revisa a arte e a legenda, edita uma frase e confere "186 de 2.200 caracteres".
4. Escolhe 19h e clica "Aprovar e agendar". O bloco muda para "Agendado, 24/12 às 19:00. Cancelar".
5. Clímax: o dia do calendário vira "agendado" e ela volta ao calendário sem medo de esquecer.
6. Falhas: IA de imagem sem resposta → bloco com motivo e "Tentar de novo", sem foto padrão (R-22); a Meta recusa → chip "Falhou" com o motivo e o post segue não postado (INV-4).

### Flow 3 — Planejar o mês pelo público (Marina, sexta, 16h)

1. Em **Público**, a frase diz "Seu público tem entre 25 e 44 anos em São Paulo, e fica mais ativo às quintas entre 19h e 21h."
2. No mapa de calor vê que quinta às 19h é o pico.
3. Aperta ⌘K, escreve "Abrir Calendário" e agenda os próximos posts nesses horários.
4. Falha: sem a primeira coleta da semana, a tela mostra o vazio com "Coletar agora" e a frase "Ainda não temos os números desta conta".

## Open questions

**Funções que o Stitch pôs na tela e que não existem em nenhum requisito.** Cada uma precisa de decisão antes de ir para uma história. Até lá, entram na construção só como marcado abaixo.

- **Paleta que executa pedidos em linguagem livre** ("Criar post sobre Natal", "Agendar para quinta às 19h"). É uma capacidade nova de IA, ligada a E04 (IA por tarefa) e E05 (agentes). **Primeira versão da paleta: só ir para telas, buscar e atalhos.** Dono: John e Winston, com o dono.
- **"Criar variação deste reel"** na gaveta de Posts. Gerar reels não está decidido (origem do vídeo é pergunta aberta no E13). **Fica fora da primeira construção.** Dono: John.
- **Dica de uma linha nos cartões** ("Picos às terças e quintas às 19h") e **"Melhor horário sugerido"**: cabem como regra sobre o histórico (E09, melhores horários), não como IA. Confirmar com o Winston.
- **Mapa de calor de dia da semana por faixa de hora e "1.420 pessoas".** A documentação da Meta só cita `online_followers`, com 30 dias de histórico; o formato exato que ela devolve **não foi verificado**. Verificar na história 9.2 antes de prometer a tela. Mesmo aviso para "Média de 1.240 seguidores ativos".
- **"Escrita com Claude · Tom direto para donos de negócio"** na tela de criar: o tom não é uma opção hoje. Mostrar só qual IA escreveu. Dono: John.
- **Seletor de espaço de trabalho** na barra superior: multi-tenant é o E06 (futuro). Até lá, só o nome da empresa, sem seletor.

**Decisões de desenho para o dono confirmar:**

- **Nomes no dock.** Só o item ativo mostra o nome; os outros têm dica ao passar o mouse. Para quem não é técnico, nove ícones sem nome podem atrapalhar. A Sally recomenda mostrar todos os nomes quando o dock está com o mouse sobre ele, ou sempre em telas largas. O dono escolhe.
- "Insights" absorvido por "Posts" e conexão do Instagram na pílula de conexão (veja Information Architecture).
- Resumo do mês e "próximo post" movidos para o Calendário.

**Do que falta desenhar:**

- Stories, Relatórios, Calendário, Identidade e a tela de conexão (a tela de hoje foi vista em captura: formulário simples, sem o visual novo). Seguem o padrão. A Sally faz um `ux-epic` antes da história 10.3 e do refinamento do E14.
- **Celular.** O pedido pediu a visão geral em 390 px e o Stitch não entregou. Pedir de novo ou desenhar aqui.

**Decisões de construção (para a história de implementação):**

- **Ícones:** as exportações usam a fonte Material Symbols por CDN. No app, escolher entre essa fonte hospedada junto do app e ícones SVG próprios. Nada é instalado sem confirmar.
- **Tailwind:** as exportações têm configuração da versão 3; o app é Tailwind 4, então os tokens entram no tema por CSS. Fontes Bricolage Grotesque, Instrument Sans e Geist Mono existem em `next/font/google` (conferido).
- **Frase de abertura:** por regra ou por IA? Hoje o desenho assume regras com modelos de frase.
- **Tema:** abrir em escuro sempre, ou seguir o sistema na primeira visita?
