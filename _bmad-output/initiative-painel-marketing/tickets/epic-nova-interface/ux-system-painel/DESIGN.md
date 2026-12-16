---
name: Painel de marketing Intercert
version: 2
status: approved
approved: 2026-12-16
description: Painel de gestão de redes sociais com o Instagram no centro. Escuro como tema principal, sem menu lateral, com barra superior fina, campo de comando e um dock flutuante de vidro. Uma frase grande abre cada tela. Blocos de tamanhos diferentes, números em fonte monoespaçada e uma única cor de sinal.
colors:
  # Escuro (tema principal). Nomes iguais aos da exportação do Stitch, para o desenvolvimento mapear sem tradução.
  dark-surface: '#0A0A0B'
  dark-surface-container: '#111113'
  dark-surface-container-high: '#17171A'
  dark-surface-variant: '#1F1F23'
  dark-on-surface: '#F4F4F6'
  dark-on-surface-variant: '#A1A1AA'
  dark-outline: '#71717A'
  dark-outline-variant: '#27272A'
  dark-primary: '#2F5BFF'
  dark-on-primary: '#FFFFFF'
  dark-accent: '#6989FF'
  dark-positive: '#C8FF4D'
  dark-on-positive: '#141F00'
  dark-scheduled: '#A078FF'
  dark-on-scheduled: '#1E0052'
  dark-danger: '#FF5449'
  dark-on-danger: '#410002'
  # Claro (variante)
  light-surface: '#F7F7F8'
  light-surface-container: '#FFFFFF'
  light-surface-container-high: '#EFEFF2'
  light-surface-variant: '#E4E4E9'
  light-on-surface: '#0A0A0B'
  light-on-surface-variant: '#52525B'
  light-outline: '#71717A'
  light-outline-variant: '#E4E4E7'
  light-primary: '#2A57F0'
  light-on-primary: '#FFFFFF'
  light-accent: '#2A57F0'
  light-positive: '#384E00'
  light-on-positive: '#FFFFFF'
  light-chart-positive: '#4F7A00'
  light-scheduled: '#5516BE'
  light-on-scheduled: '#FFFFFF'
  light-danger: '#BA1A1A'
  light-on-danger: '#FFFFFF'
  # Marca (entrada do white label): o painel deriva primary e accent destas duas
  brand: '#3D6BFF'
  brand-pop: '#C8FF4D'
typography:
  display-lg:
    fontFamily: 'Bricolage Grotesque'
    fontSize: 40px
    fontWeight: '600'
    lineHeight: 48px
    letterSpacing: -0.8px
  display-lg-mobile:
    fontFamily: 'Bricolage Grotesque'
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: 'Bricolage Grotesque'
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 34px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: 'Bricolage Grotesque'
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.3px
  title-lg:
    fontFamily: 'Instrument Sans'
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  title-md:
    fontFamily: 'Instrument Sans'
    fontSize: 15px
    fontWeight: '600'
    lineHeight: 20px
  body-lg:
    fontFamily: 'Instrument Sans'
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 22px
  body-md:
    fontFamily: 'Instrument Sans'
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: 'Instrument Sans'
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-lg:
    fontFamily: 'Instrument Sans'
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
  label-md:
    fontFamily: 'Instrument Sans'
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 18px
  label-sm:
    fontFamily: 'Instrument Sans'
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-xl:
    fontFamily: 'Geist Mono'
    fontSize: 36px
    fontWeight: '500'
    lineHeight: 40px
    letterSpacing: -1px
  mono-lg:
    fontFamily: 'Geist Mono'
    fontSize: 24px
    fontWeight: '500'
    lineHeight: 28px
    letterSpacing: -0.5px
  mono-md:
    fontFamily: 'Geist Mono'
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
  mono-sm:
    fontFamily: 'Geist Mono'
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.6px
rounded:
  sm: 8px
  default: 12px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  2xl: 24px
  3xl: 32px
  4xl: 48px
  page: 32px
  page-mobile: 16px
  dock-clearance: 112px
components:
  top-bar:
    background: transparent
    padding: '{spacing.xl} {spacing.page} {spacing.lg}'
  command-field:
    background: '{colors.dark-surface-container-high}'
    border: '1px solid {colors.dark-outline-variant}'
    radius: '{rounded.full}'
    typography: '{typography.body-md}'
  connection-pill:
    background: '{colors.dark-surface-container}'
    border: '1px solid {colors.dark-outline-variant}'
    radius: '{rounded.full}'
  dock:
    background: 'rgba(23,23,26,0.72)'
    border: '1px solid {colors.dark-outline-variant}'
    radius: '{rounded.full}'
    blur: 24px
  dock-item:
    foreground: '{colors.dark-on-surface-variant}'
    radius: '{rounded.full}'
  dock-item-active:
    background: '{colors.dark-surface-variant}'
    foreground: '{colors.dark-on-surface}'
  dock-create:
    background: '{colors.dark-primary}'
    foreground: '{colors.dark-on-primary}'
    radius: '{rounded.full}'
  page-sentence:
    foreground: '{colors.dark-on-surface}'
    typography: '{typography.display-lg}'
  page-sentence-highlight:
    foreground: '{colors.dark-accent}'
  bento-card:
    background: '{colors.dark-surface-container}'
    border: '1px solid {colors.dark-outline-variant}'
    radius: '{rounded.lg}'
    padding: '{spacing.2xl}'
  kpi-value:
    foreground: '{colors.dark-on-surface}'
    typography: '{typography.mono-lg}'
  kpi-label:
    foreground: '{colors.dark-on-surface-variant}'
    typography: '{typography.mono-sm}'
  delta-up:
    foreground: '{colors.dark-positive}'
  delta-down:
    foreground: '{colors.dark-danger}'
  segmented:
    background: '{colors.dark-surface-container}'
    border: '1px solid {colors.dark-outline-variant}'
    radius: '{rounded.full}'
  segmented-selected:
    background: '{colors.dark-primary}'
    foreground: '{colors.dark-on-primary}'
  button-primary:
    background: '{colors.dark-primary}'
    foreground: '{colors.dark-on-primary}'
    radius: '{rounded.full}'
  button-secondary:
    background: '{colors.dark-surface-container-high}'
    foreground: '{colors.dark-on-surface}'
    border: '1px solid {colors.dark-outline}'
    radius: '{rounded.full}'
  button-schedule:
    background: '{colors.dark-scheduled}'
    foreground: '{colors.dark-on-scheduled}'
    radius: '{rounded.full}'
  chip-type:
    background: '{colors.dark-surface}'
    foreground: '{colors.dark-on-surface}'
    typography: '{typography.mono-sm}'
    radius: '{rounded.full}'
  chip-published:
    background: '{colors.dark-positive}'
    foreground: '{colors.dark-on-positive}'
  chip-scheduled:
    background: '{colors.dark-scheduled}'
    foreground: '{colors.dark-on-scheduled}'
  chip-failed:
    background: '{colors.dark-danger}'
    foreground: '{colors.dark-on-danger}'
  chip-provisional:
    background: transparent
    foreground: '{colors.dark-on-surface-variant}'
    border: '1px dashed {colors.dark-outline}'
  post-tile:
    background: '{colors.dark-surface-container}'
    border: '1px solid {colors.dark-outline-variant}'
    border-selected: '2px solid {colors.dark-accent}'
    radius: '{rounded.lg}'
  inspector-drawer:
    background: 'rgba(17,17,19,0.94)'
    border: '1px solid {colors.dark-outline-variant}'
    width: 384px
  command-palette:
    background: 'rgba(17,17,19,0.92)'
    border: '1px solid {colors.dark-outline-variant}'
    radius: '{rounded.xl}'
    width: 672px
  banner-error:
    background: '{colors.dark-danger}'
    foreground: '{colors.dark-on-danger}'
    radius: '{rounded.lg}'
---

## Brand & Style

O painel é uma ferramenta de gestão de redes sociais (SMM) com cara de produto de uma startup americana de design: escuro, calmo, preciso. A direção foi pedida pelo dono em 2026-12-16 ("algo moderno, tudo que as IAs fazem sai igual, muito genérico") e gerada no Google Stitch a partir do pedido em [stitch-prompt.md](stitch-prompt.md). Esta é a **versão 2** do sistema e substitui a versão 1 (menu lateral escuro com fundo claro), guardada em [mockups-v1](mockups-v1/).

Quatro ideias dão a identidade, e só elas:

1. **Uma frase grande abre cada tela**, em linguagem simples, com as palavras-chave em cor.
2. **Sem menu lateral.** Uma barra superior fina, um campo de comando (⌘K) e um **dock flutuante** de vidro embaixo.
3. **Blocos de tamanhos diferentes** (bento), com números grandes em fonte monoespaçada.
4. **Uma cor de sinal** (azul da marca) e um verde-limão que só marca o que subiu ou é o melhor.

As referências de gabarito do Stitch são [visão geral escuro](imports/visao-geral-escuro.html), [visão geral claro](imports/visao-geral-claro.html), [posts](imports/posts.html), [público](imports/publico.html), [criar post](imports/criar-post.html), [paleta de comandos](imports/paleta-de-comandos.html) e [estados do sistema](imports/estados-do-sistema.html). Em caso de conflito, este arquivo vence.

## Colors

Os nomes seguem a exportação do Stitch. Cada papel existe em par escuro e claro. O escuro é o padrão.

- **Superfícies (escuro):** fundo `{colors.dark-surface}`, cartões `{colors.dark-surface-container}`, campos e realces `{colors.dark-surface-container-high}`, itens ativos e trilhas `{colors.dark-surface-variant}`. Bordas de cartão `{colors.dark-outline-variant}` são só divisórias. Bordas de campo e de botão secundário usam `{colors.dark-outline}`.
- **Texto (escuro):** `{colors.dark-on-surface}` e `{colors.dark-on-surface-variant}`, com contraste de 17,17 e 7,36 sobre o cartão.
- **Azul da marca:** `{colors.dark-primary}` preenche botões, aba selecionada e o botão de criar, com texto `{colors.dark-on-primary}` (5,17). **Azul como texto no escuro usa `{colors.dark-accent}`** (5,95), nunca o azul de marca puro: `#3D6BFF` sobre o fundo dá só 4,26 a 4,47. Em gráficos o azul `#3D6BFF` pode ser usado, porque o mínimo para gráfico é 3.
- **Sinal positivo:** `{colors.dark-positive}` (lima, 16,05 sobre o cartão) só em número que subiu, "melhor" e chip Publicado. Texto sobre ela é `{colors.dark-on-positive}`.
- **Agendado:** `{colors.dark-scheduled}` (violeta, 5,95) é exclusivo do estado agendado.
- **Perigo:** `{colors.dark-danger}` (5,94) para o que caiu e para falhas. No banner, texto `{colors.dark-on-danger}` (5,40).
- **Claro:** primário `{colors.light-primary}` (5,65 com branco), positivo `{colors.light-positive}` (9,30), agendado `{colors.light-scheduled}` (9,36), perigo `{colors.light-danger}` (6,46). **O lima não serve no claro:** sobre branco dá 1,18. Barras e linhas de "melhor" no tema claro usam `{colors.light-chart-positive}` (5,10).
- **Marca (white label):** `{colors.brand}` e `{colors.brand-pop}` são a entrada. O painel deriva `primary` (cor de preenchimento que aguenta texto branco ou escuro com contraste de 4,5 ou mais) e `accent` (versão do azul que aguenta 4,5 como texto sobre o fundo do tema). Se a cor da marca não passar, o painel clareia ou escurece até passar.
- **Miniaturas de post:** degradês de duas cores escuras, com texto branco (contraste de 6,29 a 9,36 medido nos fundos mais claros dos degradês). Nunca foto de banco de imagens.

**Correções feitas sobre o que o Stitch entregou**, todas medidas: azul de marca como texto no escuro (4,26 a 4,47) trocado por `dark-accent`; lima nas barras do tema claro (1,18) trocado por `light-chart-positive`; borda de campo no escuro subiu de `#52525B` (2,31) para `#71717A` (3,70 a 3,90). Bordas de cartão de 1,27 ficam como estão, porque só dividem.

## Typography

Três famílias, todas disponíveis em `next/font/google` (conferido no Next 16.4.6 deste repositório):

- **Bricolage Grotesque** para a frase de abertura e títulos grandes. A frase usa `display-lg` (40 px, 600) no computador e `display-lg-mobile` (28 px) no celular.
- **Instrument Sans** para a interface: títulos de bloco, texto corrido, botões e rótulos. Nada abaixo de 12 px.
- **Geist Mono** para números e rótulos pequenos em caixa alta (`mono-sm`, 12 px, espaçamento 0,6 px). Números grandes usam `tabular-nums`: `mono-xl` (36 px) no número principal, `mono-lg` (24 px) nos cartões, `mono-md` (14 px) em listas.
- Formato brasileiro: `48,2 mil`, `4.612`, `+12%`, `16/12/2026`, `19h`.

## Layout & Spacing

- Escala de 4 px: de `{spacing.xs}` a `{spacing.4xl}`. Margem lateral da página `{spacing.page}` (32 px, 16 px no celular). Largura máxima do conteúdo: 1360 px, centralizado.
- **Grade bento de 12 colunas** com espaço de `{spacing.lg}`. Blocos de tamanhos claramente diferentes (8 + 4, 4 + 8, 12). Um bloco principal grande por tela.
- Ordem vertical: barra superior, seletor de período e filtros, a frase, os blocos.
- **Folga para o dock:** o conteúdo precisa terminar com `{spacing.dock-clearance}` (112 px) de espaço embaixo. O Stitch deixou 48 px e o dock cobriu o título da faixa de posts na captura da visão geral.
- **A gaveta de detalhe (`inspector-drawer`) começa abaixo da barra superior,** não cobre ela. No Stitch a gaveta cobriu a pílula de conexão e o avatar. A grade ao lado reserva 384 px.
- Abaixo de 900 px: uma coluna, dock vira barra de abas embaixo, gaveta vira tela cheia.

## Elevation & Depth

Profundidade por borda fina e por vidro, quase sem sombra.

- Cartões: borda de 1 px `{colors.dark-outline-variant}`, sem sombra. No hover, um brilho radial que segue o cursor (opacidade de 4,5%), desligado com `prefers-reduced-motion`.
- **Vidro (dock e gaveta):** fundo translúcido, `backdrop-filter: blur(24px) saturate(180%)`, realce interno de 1 px no topo (`inset 0 1px 0 rgba(255,255,255,0.14)`) e sombra suave. O dock leva `rgba(23,23,26,0.72)`, a gaveta `rgba(17,17,19,0.94)`, a paleta de comandos `rgba(17,17,19,0.92)` com blur de 32 px sobre um véu de `rgba(10,10,11,0.72)`.
- Fundo da página: granulado muito leve (opacidade de 2,5%) e um único brilho ambiente azul no alto (10%).
- Só uma camada flutuante aberta por vez: gaveta, paleta de comandos ou seletor de datas.

## Shapes

Tudo que se toca é redondo. Botões, abas, chips, campo de comando e dock usam `{rounded.full}`. Cartões usam `{rounded.lg}` (20 px), miniaturas e blocos internos `{rounded.md}` (16 px), campos de texto `{rounded.default}` (12 px), pontos de legenda e barras de gráfico `{rounded.sm}`.

## Components

- **Barra superior:** à esquerda o logotipo e o nome da empresa com seletor de espaço de trabalho; no centro o `command-field`; à direita a `connection-pill` (conta, estado e ponto pulsante) e o avatar.
- **Campo de comando (⌘K):** abre a **paleta de comandos** com sugestões, ações e telas. Dica de atalho visível (`⌘K`, `↑↓`, `↵`, `ESC`).
- **Dock:** pílula flutuante centrada a 24 px do fim da tela. Itens: Visão geral, Posts, Stories, Público, Relatórios, divisor, **Criar post** (azul cheio), Calendário, Identidade. O item ativo mostra ícone e nome em `dock-item-active`. Quando o mouse passa sobre o dock, ou o foco entra nele, **todos os itens mostram o nome** (o dock se abre em 220 ms e fecha ao sair). Fora disso, só o ativo mostra o nome. A mudança do item ativo leva 220 ms (`pill-morph`). No celular vira a barra de abas.
- **Frase de abertura (`page-sentence`):** uma frase por tela, com a ideia principal em `page-sentence-highlight` e um sublinhado de 2 px na segunda ideia.
- **Cartão bento e KPI:** rótulo em `mono-sm` caixa alta, número em `mono-lg` ou `mono-xl`, variação com seta (`↗`, `↘`) e uma linha de tendência de 1,5 px. O cartão principal de uma tela leva o gráfico grande.
- **Gráfico de linha:** 1,5 px, sem grade, degradê sob a linha, ponto brilhante no último valor, período anterior tracejado em `{colors.dark-outline}`, datas esparsas.
- **Controle segmentado:** pílula com o selecionado em `segmented-selected`; leva um indicador deslizante de 220 ms.
- **Miniatura de post (`post-tile`):** degradê de duas cores, chip de tipo (Reel, Feed, Carrossel) em caixa alta no canto, chip de origem ("Pelo painel") ou de estado, título e, embaixo, alcance e interações. Selecionada: borda de 2 px `dark-accent`.
- **Gaveta de detalhe:** vidro, 384 px, números em grade de 2 colunas, gráfico "Como os números evoluíram" e um botão. O botão da gaveta é secundário.
- **Mapa de calor (público):** células arredondadas, escala de neutro a azul e ao lima no máximo, legenda "Menos, Mais".
- **Chips de estado:** Agendado (violeta), Publicado (lima), Falhou (vermelho), cada um com ícone e texto, e **Provisório**: neutro com borda tracejada, sem cor de sinal.
- **Banner de erro:** faixa vermelha cheia com ação ("Reconectar agora").
- **Vazio e carregamento:** o vazio é um bloco com ícone, título, uma frase e um botão. O carregamento é um esqueleto no formato exato de cada bloco, com pulso de 1,6 s, parado com `prefers-reduced-motion`.
- **Botões:** `button-primary` para a única ação principal da tela, `button-secondary` para as demais, `button-schedule` só em "Aprovar e agendar".

## Motion

Três durações, e só elas: `state-change` 120 ms (`ease-out`) para hover e estado, `pill-morph` 220 ms (`cubic-bezier(0.2, 0, 0, 1)`) para dock, abas e segmentos, `drawer-enter` 260 ms (`cubic-bezier(0.16, 1, 0.3, 1)`) para a gaveta. Números contam até o valor ao entrar. Com `prefers-reduced-motion`, tudo aparece sem movimento.

## Do's and Don'ts

- Faça: abrir toda tela de dados com uma frase em português que diga o que os números significam.
- Faça: texto azul sobre fundo escuro com `dark-accent`, e verde de gráfico no claro com `light-chart-positive`.
- Faça: deixar 112 px de folga embaixo para o dock e manter a gaveta abaixo da barra superior.
- Faça: um botão primário por tela. Os itens do dock são navegação e não contam.
- Não use degradê roxo e azul, sombra grande, ilustração de banco de imagens nem emoji.
- Não use o lima como texto ou barra sobre fundo claro.
- Não mostre zero quando a Meta não devolveu dado: mostre "sem dado".
- Não reintroduza a foto padrão do Unsplash: quando a IA de imagem falha, o painel mostra o erro e o texto (R-22).
- Não ponha em tela uma função que não existe nos requisitos sem marcar (veja Open questions do `EXPERIENCE.md`).
