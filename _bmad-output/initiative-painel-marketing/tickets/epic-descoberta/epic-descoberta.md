---
tracker_id: ""
type: epic
title: "O dono pesquisa hashtags e acompanha outras contas"
parent: "initiative-painel-marketing"
covers: ["CAP-7"]
okrs: []
invariants: ["INV-2", "INV-3", "INV-5", "INV-6"]
sources:
  - "_bmad-output/initiative-painel-marketing/initiative-painel-marketing.md"
companions: []
after: ["epic-conectar-instagram"]
refined: false
risk: high
---

# O dono pesquisa hashtags e acompanha outras contas

## Description

O painel deixa o dono pesquisar hashtags e ver os posts que mais aparecem nelas, e acompanhar contas profissionais de concorrentes e parceiros: seguidores, posts recentes e o desempenho deles. A API tem a busca por hashtag e o "business discovery" para outras contas profissionais, ambos só no login do Facebook, que é o do painel.

Este épico está fino de propósito: li só que esses acessos existem. Não li os limites de uso, as permissões, nem quais dados voltam dos concorrentes.

## Outcome

O dono descobre o que bombou nas hashtags do seu nicho e acompanha contas de concorrentes dentro do painel.

## OKRs

Nenhum OKR do PRD cobre este épico.

## Invariants

- **INV-2 — Segredos no servidor:** O painel shall guardar tokens do Instagram somente no servidor, e nunca enviá-los ao navegador.
- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.
- **INV-6 — Token vencido:** IF o token da conta Instagram vence ou é revogado, THEN o painel shall marcar a conta como desconectada e avisar a pessoa.

## Done when

- O dono pesquisa uma hashtag e vê posts dela, e confere com o app do Instagram.
- O dono acompanha uma conta profissional de terceiro e vê os dados que a Meta devolver.
- `npm test`, `npm run typecheck` e `npm run lint` terminam com código 0.

## Boundaries

- Non-goal: acompanhar contas pessoais. A Meta só devolve contas profissionais.
- Non-goal: lista de quem segue a conta. A Meta não entrega seguidor por seguidor.

## References

- parent — _bmad-output/initiative-painel-marketing/initiative-painel-marketing.md, seção Capabilities
- meta — https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/business-discovery (só o título apareceu na busca; não lida)

## Notes

- Unknown: limite de buscas por hashtag, por semana ou por dia, e tempo de validade da busca. Não verificado.
- Unknown: quais campos o business discovery devolve e se o concorrente precisa autorizar. Não verificado.
- Open question: quais hashtags e quais contas o dono quer acompanhar? Dono.
