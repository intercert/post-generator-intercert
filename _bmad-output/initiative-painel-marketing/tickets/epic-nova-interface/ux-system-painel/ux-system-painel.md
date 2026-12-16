---
title: "Sistema visual do painel de marketing"
template: ux-system
label: "System UX Design"
version: 2.0.0
category: ux-product
description: "Initiative UX system: DESIGN.md visual tokens and EXPERIENCE.md shared IA, components, and accessibility."
companions: [DESIGN.md, EXPERIENCE.md]
status: draft
created: "2026-12-16"
updated: "2026-12-16"
sources:
  - "_bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/epic-nova-interface.md"
  - "_bmad-output/initiative-painel-marketing/initiative-painel-marketing.md"
  - "_bmad-output/initiative-painel-marketing/tickets/epic-visao-geral-da-conta/epic-visao-geral-da-conta.md"
  - "_bmad-output/initiative-painel-marketing/tickets/epic-todos-os-posts-e-stories/epic-todos-os-posts-e-stories.md"
  - "app/globals.css, components/Sidebar.tsx, app/layout.tsx, lib/brand.ts (visual de hoje)"
  - "_bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/imports/ (exportações do Google Stitch, 2026-12-16)"
view: offer
mode: freeform
---

# Sistema visual do painel de marketing

## Table of Contents

- [Design brief and foundation](#design-brief-and-foundation)
- [Visual identity and tokens](#visual-identity-and-tokens)
- [Information architecture](#information-architecture)
- [Component and state patterns](#component-and-state-patterns)
- [Interaction and accessibility](#interaction-and-accessibility)
- [Key system flows](#key-system-flows)
- [Artifacts and handoffs](#artifacts-and-handoffs)
- [Open questions](#open-questions)

## Design brief and foundation

Contratos desta run: [DESIGN.md](DESIGN.md) (tokens e componentes visuais) e [EXPERIENCE.md](EXPERIENCE.md) (navegação, estados, voz, fluxos e perguntas abertas). Origem: o épico [epic-nova-interface](../epic-nova-interface.md), em que o dono pediu mudanças "drásticas e gigantescas" no front-end e, depois, "algo moderno, sem cara de template" (2026-12-16). Aplicação web em Next.js 16 e Tailwind 4, sem biblioteca de componentes de terceiros. A versão 2 substitui a versão 1 (menu lateral escuro, fundo claro), que ficou em [mockups-v1](mockups-v1/).

## Visual identity and tokens

Direção da versão 2: **escuro como tema principal** (claro como variante), **sem menu lateral**, com barra superior fina, campo de comando ⌘K e **dock flutuante de vidro**; frase grande abrindo cada tela; blocos bento de tamanhos diferentes; números em fonte monoespaçada; uma cor de sinal (azul) e um lima só para o que subiu. Fontes: Bricolage Grotesque, Instrument Sans e Geist Mono (as três existem em `next/font/google`). Contrastes medidos, com três correções sobre o Stitch (azul como texto no escuro, lima no claro, borda de campo). Detalhes em [DESIGN.md](DESIGN.md).

## Information architecture

Navegação em três peças: dock (Visão geral, Posts, Stories, Público, Relatórios, Criar post, Calendário, Identidade), barra superior com pílula de conexão e campo de comando ⌘K. O resumo do mês e o "próximo post" do menu de hoje passam para o Calendário; "Insights" vira parte de Posts. Tabela completa e mapa de cada tela para os requisitos E09-REQ-14 a 16 e E10-REQ-12 a 16 em [EXPERIENCE.md](EXPERIENCE.md#information-architecture).

## Component and state patterns

Componentes: frase de abertura, cartão de número, gráfico de linha, seletor de período, grade de posts com gaveta de detalhe, barras e mapa de calor, bloco de publicar, paleta de comandos ([DESIGN.md](DESIGN.md#components), [EXPERIENCE.md](EXPERIENCE.md#component-patterns)). Estados: carregando, vazio, sem dado, provisório, coleta falhou, conta vencida, sem internet, falta permissão, publicação falhou e imagem da IA falhou ([EXPERIENCE.md](EXPERIENCE.md#state-patterns)).

## Interaction and accessibility

Teclado em tudo, foco visível, um botão primário por tela, publicar e agendar só por clique do dono (INV-1). Nenhum padrão formal de acessibilidade foi pedido; o piso é legibilidade humana básica ([EXPERIENCE.md](EXPERIENCE.md#accessibility-floor)). Tom de voz em português, frases curtas e botões com verbo primeiro ([EXPERIENCE.md](EXPERIENCE.md#voice-and-tone)).

## Key system flows

Três fluxos da protagonista Marina: segunda de manhã na Visão geral, publicar o post do dia e planejar o mês pelo público, cada um com o ponto alto e os caminhos de falha ([EXPERIENCE.md](EXPERIENCE.md#key-flows)).

## Artifacts and handoffs

Exportações do Stitch em [imports/](imports/): [visão geral escuro](imports/visao-geral-escuro.html), [claro](imports/visao-geral-claro.html), [posts](imports/posts.html), [público](imports/publico.html), [criar post](imports/criar-post.html), [paleta de comandos](imports/paleta-de-comandos.html) e [estados do sistema](imports/estados-do-sistema.html), mais as capturas de tela. O pedido ao Stitch está em [stitch-prompt.md](stitch-prompt.md). A versão 1 está em [mockups-v1](mockups-v1/). Os dados são de exemplo. `DESIGN.md` e `EXPERIENCE.md` vencem em caso de conflito com as exportações.

## Open questions

- Funções que o Stitch pôs na tela e que não existem nos requisitos (paleta que executa pedidos em linguagem livre, "Criar variação deste reel", dica de IA nos cartões, mapa de calor por dia e hora, seletor de espaço de trabalho): decisão antes de entrarem em história. Detalhe em [EXPERIENCE.md](EXPERIENCE.md#open-questions).
- Nomes no dock: só o ativo ou todos? A Sally recomenda mostrar todos. O dono escolhe.
- Falta desenhar o celular (o Stitch não entregou), Stories, Relatórios, Calendário, Identidade e a conexão.
- Aprovação: o `DESIGN.md` só vira final quando o dono aprovar. Depois, a Sofia remove a pergunta pendente das entradas 9.3 e 10.3.
