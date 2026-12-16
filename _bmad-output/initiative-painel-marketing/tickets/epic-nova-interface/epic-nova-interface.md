---
tracker_id: ""
type: epic
title: "O dono usa um painel redesenhado, com o Instagram no centro"
parent: "initiative-painel-marketing"
covers: ["CAP-8"]
okrs: []
invariants: ["INV-3", "INV-5"]
sources:
  - "_bmad-output/initiative-painel-marketing/initiative-painel-marketing.md"
companions:
  - "_bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/ux-system-painel.md"
  - "_bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/DESIGN.md"
  - "_bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/EXPERIENCE.md"
after: []
refined: false
risk: medium
---

# O dono usa um painel redesenhado, com o Instagram no centro

## Description

O painel nasceu como um gerador de posts com cinco telas soltas. Com a conta inteira, os posts, os stories, o público e os relatórios, ele precisa de uma interface nova: navegação, visual e telas redesenhadas. O dono pediu mudanças "drásticas e gigantescas" no front-end (2026-12-16).

Este épico é a trilha que define e aplica o novo sistema visual. Ele vem antes das telas dos outros épicos: as histórias de coleta de dados andam sem ele, e as histórias de tela esperam o sistema visual.

## Outcome

O dono navega por um painel com visual e organização novos, em que visão geral, posts, stories, público, calendário e criação de posts convivem na mesma linguagem.

## OKRs

Nenhum OKR do PRD cobre este épico.

## Invariants

- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.

## Done when

- Existe um sistema visual aprovado pelo dono (`DESIGN.md` e `EXPERIENCE.md`), com mockups das telas principais.
- As telas existentes e as novas usam o mesmo sistema, e o dono confere no navegador.
- `npm test`, `npm run typecheck` e `npm run lint` terminam com código 0.

## Boundaries

- Non-goal: white label e vários temas por empresa (E07 do PRD). Entram depois, e o sistema visual deve deixar as cores e o logotipo trocáveis.
- Touch point: `components/Sidebar.tsx`, `app/layout.tsx`, `app/globals.css` e as páginas `app/page.tsx`, `app/calendario`, `app/marca`, `app/insights`, `app/instagram` — todas mudam; owner: este épico.
- Touch point: as telas novas dos épicos `epic-visao-geral-da-conta`, `epic-todos-os-posts-e-stories` e `epic-relatorios-do-painel` — nascem no sistema novo; owner: cada épico, com este como dependência.

## References

- parent — _bmad-output/initiative-painel-marketing/initiative-painel-marketing.md, seção Capabilities

## Notes

- Decision: 2026-12-16, o dono quer mudanças drásticas e gigantescas no front-end.
- Decision: 2026-12-16, o dono rejeitou a versão 1 (menu lateral escuro, fundo claro) como genérica e pediu algo moderno. A versão 2 foi gerada no Google Stitch (escuro como principal, barra superior, campo ⌘K e dock flutuante de vidro) e a Sally a conferiu em `ux-system-painel/`: `DESIGN.md` e `EXPERIENCE.md` versão 2, em rascunho, com as exportações em `imports/`. Falta o dono aprovar o `DESIGN.md`.
- Source conflict: o menu de hoje tem "Insights" e "Instagram" como itens e um resumo do mês; o novo desenho absorve "Insights" em "Posts", move a conexão do Instagram para a pílula de conexão e o resumo do mês para o Calendário. O dono confirma.
- Open question: funções que o Stitch pôs na tela e que não existem nos requisitos (paleta que executa pedidos em linguagem livre, "Criar variação deste reel", dica de IA nos cartões, mapa de calor por dia e hora, seletor de espaço de trabalho). John e Winston decidem antes de virarem história; veja `EXPERIENCE.md`.
- Decision: 2026-12-16, o dono aprovou o `DESIGN.md` versão 2, com todos os nomes do dock aparecendo ao passar o mouse sobre ele. A Sofia remove a pergunta pendente (`unknown`) das entradas 9.3 e 10.3; o refinamento do épico espera as telas que faltam e as decisões sobre as funções fora dos requisitos.
- Open question: stories, relatórios, calendário, identidade e conexão do Instagram não têm mockup próprio. A Sally faz um `ux-epic` antes da história 10.3 e do refinamento do E14.
