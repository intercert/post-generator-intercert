---
name: Painel de marketing Intercert
description: Painel web de marketing com o Instagram no centro. Menu lateral escuro, telas claras, uma frase que resume cada tela, cartões de números e grades de posts. As cores da marca vêm da identidade da empresa.
colors:
  # Marca: vêm da identidade salva da empresa (white label). Os valores abaixo são os de hoje (azul e verde Intercert).
  brand: '#0052FF'
  on-brand: '#FFFFFF'
  brand-wash: '#E6EEFF'
  brand-soft: '#9FBCFF'
  pop: '#00C27A'
  on-pop: '#10152B'
  # Neutros
  ink: '#10152B'
  ink-soft: '#4B5469'
  canvas: '#F3F5F9'
  surface: '#FFFFFF'
  line: '#D3D8E4'
  line-strong: '#8F98AD'
  # Menu lateral: derivado da marca, bem escuro
  nav-bg: '#0F1630'
  nav-ink: '#A9B3D6'
  nav-ink-on: '#FFFFFF'
  nav-group: '#7480AB'
  nav-line: '#232C52'
  # Estados
  ok: '#00724A'
  ok-wash: '#D7EFE5'
  danger: '#B3261E'
  danger-wash: '#FBE3E1'
  sched: '#5A3FB0'
  sched-wash: '#ECE6FB'
  warn: '#7A4F00'
  warn-wash: '#FFF1D6'
  # Gráficos
  chart-now: '#0052FF'
  chart-before: '#B8C2D8'
typography:
  summary:
    fontFamily: 'Schibsted Grotesk'
    fontSize: 32px
    fontWeight: '600'
    lineHeight: '1.2'
    letterSpacing: -0.02em
  page-label:
    fontFamily: 'Schibsted Grotesk'
    fontSize: 13px
    fontWeight: '600'
    letterSpacing: 0.06em
  metric:
    fontFamily: 'Schibsted Grotesk'
    fontSize: 28px
    fontWeight: '700'
    lineHeight: '1.15'
    letterSpacing: -0.02em
  title:
    fontFamily: 'Schibsted Grotesk'
    fontSize: 20px
    fontWeight: '700'
    lineHeight: '1.25'
  body:
    fontFamily: 'Schibsted Grotesk'
    fontSize: 15px
    fontWeight: '400'
    lineHeight: '1.5'
  label:
    fontFamily: 'Schibsted Grotesk'
    fontSize: 13px
    fontWeight: '500'
    lineHeight: '1.4'
  caption:
    fontFamily: 'Schibsted Grotesk'
    fontSize: 12px
    fontWeight: '400'
    lineHeight: '1.4'
rounded:
  control: 10px
  card: 14px
  tile: 12px
  full: 9999px
spacing:
  '1': 4px
  '2': 8px
  '3': 12px
  '4': 16px
  '5': 24px
  '6': 32px
  '7': 48px
  nav-width: 232px
  page-gutter: 36px
components:
  nav:
    background: '{colors.nav-bg}'
    foreground: '{colors.nav-ink}'
    width: '{spacing.nav-width}'
  nav-item:
    foreground: '{colors.nav-ink}'
    radius: '{rounded.control}'
    padding: '{spacing.2} {spacing.3}'
  nav-item-active:
    background: '{colors.brand}'
    foreground: '{colors.on-brand}'
    radius: '{rounded.control}'
  page-summary:
    foreground: '{colors.ink}'
    typography: '{typography.summary}'
  page-label:
    foreground: '{colors.ink-soft}'
    typography: '{typography.page-label}'
  metric-card:
    background: '{colors.surface}'
    border: '1px solid {colors.line}'
    radius: '{rounded.card}'
    padding: '{spacing.4}'
    value: '{typography.metric}'
  panel:
    background: '{colors.surface}'
    border: '1px solid {colors.line}'
    radius: '{rounded.card}'
    padding: '{spacing.4}'
  button-primary:
    background: '{colors.brand}'
    foreground: '{colors.on-brand}'
    radius: '{rounded.control}'
  button-secondary:
    background: '{colors.surface}'
    foreground: '{colors.ink}'
    border: '1px solid {colors.line-strong}'
    radius: '{rounded.control}'
  button-schedule:
    background: '{colors.sched-wash}'
    foreground: '{colors.sched}'
    radius: '{rounded.control}'
  period-picker:
    background: '{colors.surface}'
    border: '1px solid {colors.line}'
    radius: '{rounded.control}'
  period-picker-selected:
    background: '{colors.brand-wash}'
    foreground: '{colors.brand}'
  chip:
    background: '{colors.brand-wash}'
    foreground: '{colors.brand}'
    radius: '{rounded.full}'
  chip-ok:
    background: '{colors.ok-wash}'
    foreground: '{colors.ok}'
  chip-scheduled:
    background: '{colors.sched-wash}'
    foreground: '{colors.sched}'
  chip-provisional:
    background: '{colors.warn-wash}'
    foreground: '{colors.warn}'
  chip-danger:
    background: '{colors.danger-wash}'
    foreground: '{colors.danger}'
  post-tile:
    radius: '{rounded.tile}'
    border-selected: '2px solid {colors.ink}'
  bar-row-track:
    background: '{colors.brand-wash}'
    fill: '{colors.brand}'
---

## Brand & Style

O painel é uma mesa de trabalho de marketing, não um site de venda. O visual é de uma ferramenta de análise séria, mas amigável: menu lateral escuro de um lado, tela clara do outro, e em cada tela uma frase curta que diz o que os números significam. Os números ficam grandes e os gráficos são simples. A direção escolhida pelo dono (2026-12-16) foi a mistura de três ideias: centro de comando como base, a frase de relatório no topo e a grade de posts nas telas de conteúdo.

A marca da empresa manda nas cores. O painel lê `brand` e `pop` da identidade salva, e tudo o mais deriva daí. Isso prepara o white label (E07 do PRD) sem entregá-lo agora.

## Colors

- **`{colors.brand}`** é a cor da empresa. Marca o item de menu ativo, a linha principal dos gráficos, o botão principal e os destaques dentro das frases. Não é usada para texto corrido.
- **`{colors.brand-wash}`** é a versão clara da marca. Fundo de seleção, de chips e das trilhas de barras.
- **`{colors.pop}`** é a cor de apoio da marca, usada em barras de progresso e no ponto de "conta conectada". Texto sobre ela é sempre `{colors.on-pop}` (escuro): branco sobre o verde dá contraste de só 2,33.
- **`{colors.ink}` e `{colors.ink-soft}`** são o texto. Contrastes medidos sobre `{colors.surface}`: 18,04 e 7,58.
- **`{colors.canvas}`** é o fundo da área de conteúdo. **`{colors.surface}`** é o fundo de cartões e painéis.
- **`{colors.nav-bg}`** é o menu lateral. É derivado da marca: a cor da marca escurecida até quase preto. Texto do menu `{colors.nav-ink}` (8,58 sobre o fundo), ativo `{colors.nav-ink-on}` (17,83) e rótulos de grupo `{colors.nav-group}` (4,60).
- **Estados** (`ok`, `danger`, `sched`, `warn`) sempre em par texto e fundo claro, todos com contraste de 4,95 ou mais: publicado, falhou, agendado, provisório. `sched` (violeta) existe para o agendado não se confundir com o azul da marca.
- **Gráficos:** o período atual usa `{colors.chart-now}` e o anterior `{colors.chart-before}` tracejado. Nunca mais de duas séries em um gráfico.
- **`{colors.line}`** (1,43) só desenha divisórias e cartões. Campos e botões secundários usam `{colors.line-strong}` (cerca de 2,9), e o foco visível compensa.

**White label:** `brand` vem da identidade. Se a cor da marca for clara demais para texto (contraste menor que 4,5 sobre `{colors.surface}`), o painel usa uma versão escurecida dela só para texto e linhas, e mantém a original em preenchimentos. `{colors.on-brand}` é branco ou `{colors.ink}`, o que der mais contraste.

## Typography

Uma família só, Schibsted Grotesk, que o painel já usa. A hierarquia vem do tamanho e do peso, não de outra fonte.

- **`summary` (32 px, 600):** a frase de cada tela, em linguagem simples, no máximo duas linhas. Palavras-chave em `{colors.brand}`, peso 700.
- **`page-label` (13 px, 600, caixa alta):** o nome da tela, pequeno, acima da frase.
- **`metric` (28 px, 700):** o número de um cartão.
- **`title` (20 px, 700)**, **`body` (15 px)**, **`label` (13 px, 500)** e **`caption` (12 px)** para o resto. Nada abaixo de 12 px.
- Números sempre em formato brasileiro: `48,2 mil`, `4.612`, `12%`. Datas `18/12/2026`, horas `19h` ou `19:00`.

## Layout & Spacing

- Base de 4 px, escala `{spacing.1}` a `{spacing.7}`.
- Duas colunas: menu fixo de `{spacing.nav-width}` e área de conteúdo com margem lateral `{spacing.page-gutter}`.
- Conteúdo em grade: quatro cartões de número por linha em tela larga, dois em tela média. A grade de posts tem 3 ou 4 colunas e os quadrados mantêm proporção 1:1.
- A ordem vertical de uma tela de dados é sempre: nome da tela, frase, barra de ferramentas (período, filtros), cartões de número, gráficos e listas.
- Abaixo de 900 px o menu vira uma faixa horizontal no topo, e as grades caem para duas colunas.

## Elevation & Depth

Sem sombras. A profundidade vem do contraste entre `{colors.canvas}`, `{colors.surface}` e a borda de `{colors.line}`. Um único elemento flutuante por vez (menu de contexto, calendário de datas). O painel de detalhe de um post é uma coluna ao lado, não uma janela por cima.

## Shapes

Cantos arredondados em três tamanhos: `{rounded.control}` para botões e campos, `{rounded.card}` para cartões e painéis, `{rounded.tile}` para as miniaturas de posts. Chips e o ponto de estado são totalmente redondos (`{rounded.full}`).

## Components

- **Menu lateral (`nav`):** logotipo e nome da empresa no topo, grupos **Instagram**, **Criar** e **Marca**, e no rodapé o resumo do mês e o estado da conta. O item ativo preenche com `{colors.brand}`. O menu atual (Criar post, Calendário, Identidade, Insights, Instagram) é reorganizado nesses grupos. O item **Instagram** (conectar conta) vira o estado da conta no rodapé e abre a tela de conexão.
- **Cartão de número (`metric-card`):** nome pequeno, número grande, variação com seta e cor (verde sobe, vermelho desce) e uma linha de tendência. A variação sempre diz contra o quê compara ("vs. 30 dias antes", no seletor de período).
- **Seletor de período (`period-picker`):** botões 7 dias, 30 dias, 90 dias e "Escolher datas". O selecionado usa `period-picker-selected`.
- **Chip (`chip`):** tipo do post (Feed, Reel, Carrossel), origem (Pelo painel) e estados (Publicado, Agendado, Falhou, Provisório).
- **Miniatura de post (`post-tile`):** a arte do post, tipo no canto superior esquerdo, números em chips brancos embaixo. Selecionada ganha borda de 2 px `{colors.ink}`.
- **Barras horizontais (`bar-row-track`):** para idade, cidade e país: nome, barra, percentual.
- **Gráfico de linha:** período atual cheio em `{colors.chart-now}`, anterior tracejado em `{colors.chart-before}`, legenda embaixo.
- **Botões:** `button-primary` para a ação principal da tela (no máximo um por vista), `button-secondary` para as demais, `button-schedule` só em "Aprovar e agendar".
- **Painel (`panel`):** cartão genérico com título, usado para gráficos, listas e o bloco de publicar.

Mockups de referência: [visão geral](mockups/visao-geral.html), [posts](mockups/posts.html), [público](mockups/publico.html) e [criar post](mockups/criar-post.html). Em caso de conflito, este arquivo vence.

## Do's and Don'ts

- Faça: abrir toda tela de dados com uma frase em português que diga o que os números significam.
- Faça: mostrar com que período cada variação compara, e marcar como provisório o que a Meta ainda pode ajustar (até 48 horas).
- Faça: usar `{colors.on-pop}` sobre o verde.
- Não use mais de um botão primário por tela.
- Não use a cor da marca em parágrafos nem em mais de duas séries de um gráfico.
- Não mostre zero quando a Meta não devolveu dado: mostre "sem dado".
- Não ponha sombra, gradiente ou animação decorativa.
- Não reintroduza a foto padrão do Unsplash: quando a IA de imagem falha, o painel mostra o erro e o texto (R-22).
