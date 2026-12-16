---
tracker_id: ""
type: epic
title: "O dono usa um painel redesenhado, com o Instagram no centro"
parent: "initiative-painel-marketing"
covers: ["CAP-8"]
okrs: []
invariants: ["INV-2", "INV-3", "INV-5"]
sources:
  - "_bmad-output/initiative-painel-marketing/initiative-painel-marketing.md"
companions:
  - "_bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/ux-system-painel.md"
  - "_bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/DESIGN.md"
  - "_bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/EXPERIENCE.md"
after: []
refined: true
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

- **INV-2 — Segredos no servidor:** O painel shall guardar tokens do Instagram somente no servidor, e nunca enviá-los ao navegador.
- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.

## Requirements

- **E15-REQ-01 — Tema escuro:** O painel shall abrir em tema escuro, com o tema claro como variante.
- **E15-REQ-02 — Escolha de tema:** WHEN a pessoa troca o tema, o painel shall guardar a escolha e usá-la nas visitas seguintes.
- **E15-REQ-03 — Cores da marca:** O painel shall usar as cores da identidade salva da empresa como cores de destaque, sem mudança de código.
- **E15-REQ-04 — Tokens:** O painel shall aplicar as cores, fontes e espaçamentos do `DESIGN.md` versão 2 em toda tela migrada.
- **E15-REQ-05 — Barra superior:** O painel shall mostrar, fora do login, a barra superior com empresa, campo de comando, pílula de conexão, botão de tema e avatar.
- **E15-REQ-06 — Dock:** O painel shall mostrar, em toda tela exceto o login, o dock flutuante com um item para cada tela que existe.
- **E15-REQ-07 — Nomes no dock:** WHEN o mouse passa sobre o dock ou o foco entra nele, o dock shall mostrar o nome de todos os itens.
- **E15-REQ-08 — Item ativo:** O dock shall mostrar o nome do item da tela aberta.
- **E15-REQ-09 — Pendência:** WHILE o Calendário tem posts por fazer, o dock shall mostrar um ponto no item Calendário.
- **E15-REQ-10 — Pílula de conexão:** A pílula de conexão shall mostrar a conta e o estado do token, e abrir a tela de conexão do Instagram.
- **E15-REQ-11 — Paleta:** WHEN a pessoa aperta ⌘K ou Ctrl K, o painel shall abrir a paleta com as telas e os atalhos, filtrados pelo texto digitado.
- **E15-REQ-12 — Escolha na paleta:** WHEN a pessoa escolhe uma entrada da paleta, o painel shall ir à tela e fechar a paleta.
- **E15-REQ-13 — Telas sem perda:** WHEN uma tela existente migra ao sistema novo, ela shall manter todas as funções que tinha.
- **E15-REQ-14 — Resumo do mês:** O Calendário shall mostrar o resumo do mês e o próximo post que o menu antigo mostrava.
- **E15-REQ-15 — Grade de posts:** WHEN o dono abre Posts, o painel shall mostrar os posts publicados em grade, com tipo, alcance e interações.
- **E15-REQ-16 — Filtrar e ordenar:** WHEN o dono filtra pela situação dos números ou ordena, o painel shall reorganizar a grade com os dados já coletados, sem chamar a Meta.
- **E15-REQ-17 — Gaveta de detalhe:** WHEN o dono seleciona um post, o painel shall abrir a gaveta com os números coletados e a data da coleta.
- **E15-REQ-18 — Sem dado:** IF a Meta não devolveu um número, THEN o painel shall mostrar "sem dado" e nunca o valor zero.
- **E15-REQ-19 — Atualizar:** Posts shall manter o botão que coleta os números na hora e mostra o resumo da coleta.
- **E15-REQ-20 — Rota antiga:** WHEN alguém abre `/insights`, o painel shall levar a pessoa à tela Posts.
- **E15-REQ-21 — Nome acessível:** O dock shall dar a todos os itens um rótulo acessível, mesmo quando o nome não está visível.
- **E15-REQ-22 — Movimento reduzido:** WHILE a pessoa pede movimento reduzido, o painel shall não animar.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **15.1** | O dono entra num painel com visual e navegação novos | E15-REQ-01 a E15-REQ-12, E15-REQ-21, E15-REQ-22 | INV-2, INV-3, INV-5 | — |
| **15.2** | O dono cria e publica posts no visual novo | E15-REQ-13 | INV-3, INV-5 | — |
| **15.3** | O dono usa Calendário, Identidade e conexão no visual novo | E15-REQ-13, E15-REQ-14 | INV-2, INV-3, INV-5 | — |
| **15.4** | O dono vê os posts em grade e abre o detalhe | E15-REQ-15 a E15-REQ-20 | INV-3, INV-5 | — |

## Done when

- Existe um sistema visual aprovado pelo dono (`DESIGN.md` versão 2, aprovado em 2026-12-16) e o `EXPERIENCE.md` com os mockups das telas principais.
- Criar post, Login, Calendário, Identidade, conexão do Instagram e Posts usam o mesmo sistema, e o dono confere no navegador, nos temas escuro e claro.
- A troca das cores na Identidade muda o destaque do painel inteiro, sem mudar código.
- Nenhuma função das telas antigas se perdeu: o dono gera, aprova e agenda um post, e vê o resumo do mês, como antes.
- `npm test`, `npm run typecheck` e `npm run lint` terminam com código 0.

## Boundaries

- Non-goal: white label e vários temas por empresa (E07 do PRD). Entram depois, e o sistema visual deve deixar as cores e o logotipo trocáveis.
- Non-goal desta fatia: Visão geral, Público, Stories e Relatórios. Nascem no sistema novo nos épicos 9, 10 e 14, que dependem da coleta de dados.
- Non-goal desta fatia: paleta que executa pedidos por IA, variação de reel, dicas de IA nos cartões, mapa de calor por dia e hora, seletor de espaço de trabalho e desenho de celular.
- Touch point: `components/Sidebar.tsx`, `app/layout.tsx`, `app/globals.css` e as páginas `app/page.tsx`, `app/calendario`, `app/marca`, `app/insights`, `app/instagram` — todas mudam; owner: este épico.
- Touch point: as telas novas dos épicos `epic-visao-geral-da-conta`, `epic-todos-os-posts-e-stories` e `epic-relatorios-do-painel` — nascem no sistema novo; owner: cada épico, com este como dependência.

## References

- parent — _bmad-output/initiative-painel-marketing/initiative-painel-marketing.md, seção Capabilities

## Notes

- Decision: 2026-12-16, o dono quer mudanças drásticas e gigantescas no front-end.
- Decision: 2026-12-16, o dono rejeitou a versão 1 (menu lateral escuro, fundo claro) como genérica e pediu algo moderno. A versão 2 foi gerada no Google Stitch (escuro como principal, barra superior, campo ⌘K e dock flutuante de vidro) e a Sally a conferiu em `ux-system-painel/`: `DESIGN.md` e `EXPERIENCE.md` versão 2, com as exportações em `imports/`. O dono aprovou o `DESIGN.md`.
- Decision: 2026-12-16, o dono quer este épico construído no mesmo dia, sem perguntas. A primeira fatia (histórias 15.1 a 15.4) cobre só o que não espera decisão nem dado novo da Meta; o resto fica nos non-goals e nas perguntas abaixo.
- Assumption: o dock mostra só as telas que existem; os itens de Visão geral, Stories, Público e Relatórios entram junto com a história que cria cada tela.
- Assumption: a tela Posts usa a rota `/posts`, e `/insights` leva a ela.
- Decision: 2026-12-16, a grade de Posts filtra pela situação dos números (com números, sem números, provisórios, com falha) e não por tipo: hoje o painel só publica posts de feed, então um filtro por tipo teria uma única opção. O filtro por tipo e o gráfico de evolução entram com o épico `epic-todos-os-posts-e-stories`, que traz reels, carrosséis e várias coletas por post.
- Decision: 2026-12-16, o Login mantém a aparência espacial própria (já escura, sem barra nem dock); só ganha as fontes novas. Migrar o desenho dele ao sistema novo fica fora desta fatia.
- Assumption: os tokens do `DESIGN.md` entram como tema do Tailwind 4 em `app/globals.css`, e os ícones são SVG próprio, sem instalar fonte de ícones nem usar CDN.
- Assumption: a frase de abertura da tela Posts vem de regra sobre os números já coletados, sem IA.
- Assumption: o resumo do mês e o próximo post saem do menu lateral e passam ao topo do Calendário; entre as histórias 15.1 e 15.3 eles ficam fora do ar, só na branch.
- Assumption: as quatro histórias formam uma fila única, porque todas mexem em `app/globals.css` e no layout; a ordem da tabela é a ordem de construção.
- Source conflict: o menu de hoje tem "Insights" e "Instagram" como itens e um resumo do mês; o novo desenho absorve "Insights" em "Posts", move a conexão do Instagram para a pílula de conexão e o resumo do mês para o Calendário. O dono confirma.
- Open question: funções que o Stitch pôs na tela e que não existem nos requisitos (paleta que executa pedidos em linguagem livre, "Criar variação deste reel", dica de IA nos cartões, mapa de calor por dia e hora, seletor de espaço de trabalho). John e Winston decidem antes de virarem história; veja `EXPERIENCE.md`.
- Decision: 2026-12-16, o dono aprovou o `DESIGN.md` versão 2, com todos os nomes do dock aparecendo ao passar o mouse sobre ele. A Sofia removeu a pergunta pendente das entradas 9.3 e 10.3.
- Open question: stories, relatórios, calendário, identidade e conexão do Instagram não têm mockup próprio. A Sally faz um `ux-epic` antes da história 10.3 e do refinamento do E14.
