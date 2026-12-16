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
companions: []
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
- Open question: o que "drástico" quer dizer para o dono: nova identidade visual, nova organização do menu, novas telas, tudo isso? Dono, com a Sally. A Sofia não decide nada de UX.
- Open question: o dono tem referências, cores ou um painel que admire? Dono, com a Sally.
- Waits on a conversa com a Sally (`bmad-agent-ux-designer`, `ux-system`) em chat novo, passando esta pasta e a lista de telas: criar post, calendário, identidade, insights, Instagram, mais as telas novas de visão geral, público, posts, stories e relatórios.
