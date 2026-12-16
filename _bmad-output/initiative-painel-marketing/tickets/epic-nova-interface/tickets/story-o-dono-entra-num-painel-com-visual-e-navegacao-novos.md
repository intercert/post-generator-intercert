---
id: 1
type: story
title: "O dono entra num painel com visual e navegação novos"
parent: epic-nova-interface
covers: [E15-REQ-01, E15-REQ-02, E15-REQ-03, E15-REQ-04, E15-REQ-05, E15-REQ-06, E15-REQ-07, E15-REQ-08, E15-REQ-09, E15-REQ-10, E15-REQ-11, E15-REQ-12, E15-REQ-21, E15-REQ-22]
invariants: [INV-2, INV-3, INV-5]
context: [_bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/DESIGN.md, _bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/EXPERIENCE.md, app/layout.tsx, app/globals.css, components/Dock.tsx, components/AppShell.tsx, components/BrandTheme.tsx, components/theme-script.ts]
after: []
refined: true
hitl: true
risk: medium
---

# O dono entra num painel com visual e navegação novos

## Description

O painel abre em tema escuro, com barra superior, dock flutuante e paleta ⌘K de navegação no lugar do menu lateral. As cores da identidade da empresa viram o destaque.

## Requirements

- **E15-REQ-01 — Tema escuro:** O painel shall abrir em tema escuro, com o tema claro como variante.
- **E15-REQ-02 — Escolha de tema:** WHEN a pessoa troca o tema, o painel shall guardar a escolha e usá-la nas visitas seguintes.
- **E15-REQ-03 — Cores da marca:** O painel shall usar as cores da identidade salva da empresa como cores de destaque.
- **E15-REQ-04 — Tokens:** O painel shall aplicar cores, fontes e espaçamentos do `DESIGN.md` versão 2 em toda tela migrada.
- **E15-REQ-05 — Barra superior:** O painel shall mostrar, fora do login, a barra superior com empresa, campo de comando, pílula de conexão, botão de tema e avatar.
- **E15-REQ-06 — Dock:** O painel shall mostrar, fora do login, o dock flutuante com um item para cada tela que existe.
- **E15-REQ-07 — Nomes no dock:** WHEN o mouse passa sobre o dock ou o foco entra nele, o dock shall mostrar o nome de todos os itens.
- **E15-REQ-08 — Item ativo:** O dock shall mostrar o nome do item da tela aberta.
- **E15-REQ-09 — Pendência:** WHILE o Calendário tem posts por fazer, o dock shall mostrar um ponto no item Calendário.
- **E15-REQ-10 — Pílula de conexão:** A pílula de conexão shall mostrar a conta e o estado do token, e abrir a tela de conexão do Instagram.
- **E15-REQ-11 — Paleta:** WHEN a pessoa aperta ⌘K ou Ctrl K, o painel shall abrir a paleta com telas e atalhos, filtrados pelo texto digitado.
- **E15-REQ-12 — Escolha na paleta:** WHEN a pessoa escolhe uma entrada da paleta, o painel shall ir à tela e fechar a paleta.
- **E15-REQ-21 — Nome acessível:** O dock shall dar a todos os itens um rótulo acessível, mesmo sem nome visível.
- **E15-REQ-22 — Movimento reduzido:** WHILE a pessoa pede movimento reduzido, o painel shall não animar.

## Invariants & Boundaries

- Binding invariants: `INV-2` (segredos no servidor: a pílula lê só a visão da conta, sem token), `INV-3` (uma empresa por pedido), `INV-5` (login em tudo: o login continua sem barra nem dock).
- Must not change: as telas existentes mantêm as funções (a migração delas é das histórias 15.2 e 15.3); as rotas, a API e o banco não mudam.
- Must not change: a tela de login não ganha barra nem dock e não chama a API do painel.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E15-REQ-01, 02 | Primeira visita; troca para claro; recarrega | Abre escuro; depois do reload segue claro | Navegador + teste da função de tema |
| E15-REQ-03 | Cor primária da identidade muda | Destaque do painel muda sem reload manual de código | Navegador |
| E15-REQ-05, 06, 08 | Abrir qualquer tela logado | Barra e dock presentes; item da tela aberta mostra o nome | Navegador |
| E15-REQ-07, 21 | Mouse sobre o dock; Tab no dock | Todos os nomes aparecem; todo item tem rótulo acessível | Navegador + leitor de acessibilidade |
| E15-REQ-09 | Calendário com posts por fazer | Ponto no item Calendário | Navegador |
| E15-REQ-10 | Conta conectada; conta vencida | Pílula com `@conta` e estado; clique abre `/instagram` | Navegador |
| E15-REQ-11, 12 | ⌘K, digitar "cal", Enter | Paleta filtra, vai ao Calendário e fecha | Teste da função de filtro + navegador |
| E15-REQ-22 | `prefers-reduced-motion: reduce` | Nenhuma transição ou animação | Navegador com a opção ligada |
| INV-5 | Abrir `/login` | Sem barra, sem dock | Navegador |

Verify: Logado, o dono vê barra e dock em cada tela, abre a paleta com ⌘K e vai ao Calendário, troca para o tema claro e recarrega, e muda a cor na Identidade e vê o destaque mudar.

## References

- parent — _bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/epic-nova-interface.md, seção Requirements
- design — _bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/DESIGN.md
- design — _bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/EXPERIENCE.md#information-architecture
- design — _bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/imports/visao-geral-escuro.html
- design — _bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/imports/paleta-de-comandos.html

## Notes

- Decision: 2026-12-16, o dono pediu o visual pronto no mesmo dia e sem perguntas; a Sofia marcou a história como refinada com esse pedido, e o dono confere no navegador ao fim.
- Assumption: o dock tem uma entrada por tela que existe (Posts, Criar post, Calendário e Identidade); a conexão do Instagram fica só na pílula. Os itens das telas novas entram com a história de cada uma.
- Assumption: o item Posts do dock e a rota `/posts` são entregues pela 15.4; até lá o dock aponta para a tela de Insights.
- Assumption: a paleta lista as telas e os atalhos (ir a uma tela, trocar o tema, sair) e nada que chame IA.
- Assumption: `Sidebar.tsx` é removido nesta história; o resumo do mês e o próximo post voltam no Calendário na 15.3.
