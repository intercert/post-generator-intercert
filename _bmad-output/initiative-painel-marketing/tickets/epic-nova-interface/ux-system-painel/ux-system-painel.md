---
title: "Sistema visual do painel de marketing"
template: ux-system
label: "System UX Design"
version: 1.0.0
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

Contratos desta run: [DESIGN.md](DESIGN.md) (tokens e componentes visuais) e [EXPERIENCE.md](EXPERIENCE.md) (navegação, estados, voz e fluxos). Origem: o épico [epic-nova-interface](../epic-nova-interface.md), em que o dono pediu mudanças "drásticas e gigantescas" no front-end (2026-12-16). Aplicação web em Next.js 16 e Tailwind 4, sem biblioteca de componentes de terceiros. O sistema estabelece uma camada de marca nova sobre o visual de hoje, com as cores vindas da identidade da empresa para preparar o white label.

## Visual identity and tokens

Direção escolhida pelo dono em 2026-12-16: **mistura de três ideias**. Base de **centro de comando** (menu lateral escuro, cartões de número), **frase de relatório** no topo de cada tela, e **grade de posts** nas telas de conteúdo. Fundo claro; modo escuro fica para depois. Uma família de fonte (Schibsted Grotesk, a de hoje), cantos de 10, 14 e 12 px, sem sombras. Contrastes medidos: texto sobre fundo de 4,6 a 18,04; o verde da marca exige texto escuro (branco dá 2,33). Detalhes em [DESIGN.md](DESIGN.md).

## Information architecture

Menu lateral com três grupos (Instagram, Criar, Marca) e o estado da conta no rodapé. Visão geral, Posts, Stories, Público e Relatórios no grupo Instagram; Criar post e Calendário no grupo Criar; Identidade em Marca. Interações (E11) e Descoberta (E12) são reservas. Tabela completa e mapa de cada tela para os requisitos E09-REQ-14 a 16 e E10-REQ-12 a 16 em [EXPERIENCE.md](EXPERIENCE.md#information-architecture).

## Component and state patterns

Componentes: cartão de número, seletor de período, grade e detalhe de posts, barras horizontais, gráfico de linha, chips de estado, bloco de publicar ([DESIGN.md](DESIGN.md#components), [EXPERIENCE.md](EXPERIENCE.md#component-patterns)). Estados globais: carregando, vazio, sem dado, provisório, coleta falhou, conta vencida, sem internet, falta permissão e publicação falhou ([EXPERIENCE.md](EXPERIENCE.md#state-patterns)).

## Interaction and accessibility

Teclado em tudo, foco visível, um botão primário por tela, publicar e agendar só por clique do dono (INV-1). Nenhum padrão formal de acessibilidade foi pedido; o piso é legibilidade humana básica ([EXPERIENCE.md](EXPERIENCE.md#accessibility-floor)). Tom de voz em português, frases curtas e botões com verbo primeiro ([EXPERIENCE.md](EXPERIENCE.md#voice-and-tone)).

## Key system flows

Três fluxos da protagonista Marina: segunda de manhã na Visão geral, publicar o post do dia e planejar o mês pelo público, cada um com o ponto alto e os caminhos de falha ([EXPERIENCE.md](EXPERIENCE.md#key-flows)).

## Artifacts and handoffs

Mockups promovidos em [mockups/](mockups/), com o estilo comum em [painel.css](mockups/painel.css): [visão geral](mockups/visao-geral.html), [posts](mockups/posts.html), [público](mockups/publico.html) e [criar post](mockups/criar-post.html). Os dados são de exemplo. O `DESIGN.md` e o `EXPERIENCE.md` vencem em caso de conflito com os mockups. Nenhuma ferramenta externa de design foi usada.

## Open questions

- Mockups de Stories, Relatórios, Calendário, Identidade e conexão do Instagram não existem; seguem o padrão. Pedir um `ux-epic` à Sally antes da história 10.3 e do refinamento do E14.
- A frase de abertura vem de regras ou de IA? Decisão de produto e arquitetura, com custo (E04).
- O item "Insights" de hoje é absorvido por "Posts". O dono confirma?
- Modo escuro: o dono quer, e quando?
- Aprovação: o `DESIGN.md` só vira final quando o dono aprovar. Depois, a Sofia remove a pergunta pendente das entradas 9.3 e 10.3.
