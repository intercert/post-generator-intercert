---
tracker_id: ""
type: epic
title: "O dono acompanha menções, marcações e comentários"
parent: "initiative-painel-marketing"
covers: ["CAP-7"]
okrs: []
invariants: ["INV-1", "INV-2", "INV-3", "INV-5", "INV-6"]
sources:
  - "_bmad-output/initiative-painel-marketing/initiative-painel-marketing.md"
companions: []
after: ["epic-conectar-instagram"]
refined: false
risk: high
---

# O dono acompanha menções, marcações e comentários

## Description

O painel mostra quem marcou ou mencionou a conta e os comentários dos posts, e, se a Meta permitir, deixa o dono responder ou esconder comentários pelo painel. A API do Instagram expõe as menções, as marcações e as mídias em que a conta foi mencionada.

Este épico está fino de propósito: a documentação que li (2026-12-16) só lista os acessos. Não li o que se pode fazer com comentários, nem as permissões e limites de cada acesso.

## Outcome

O dono vê o que dizem e marcam sobre a marca e, quando a Meta permite, responde sem sair do painel.

## OKRs

Nenhum OKR do PRD cobre este épico.

## Invariants

- **INV-1 — Aprovação humana:** O painel shall publicar um post somente depois de uma pessoa aprovar esse post.
- **INV-2 — Segredos no servidor:** O painel shall guardar tokens do Instagram somente no servidor, e nunca enviá-los ao navegador.
- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.
- **INV-6 — Token vencido:** IF o token da conta Instagram vence ou é revogado, THEN o painel shall marcar a conta como desconectada e avisar a pessoa.

## Done when

- O dono vê as menções e marcações recentes da conta e confere com o app do Instagram.
- Toda resposta ou moderação de comentário só acontece por ação explícita do dono (INV-1).
- `npm test`, `npm run typecheck` e `npm run lint` terminam com código 0.

## Boundaries

- Non-goal: resposta automática de comentários por IA. É da equipe de agentes (E05 do PRD), com aprovação (INV-1).
- Non-goal: mensagens diretas (DM). Não pesquisei.

## References

- parent — _bmad-output/initiative-painel-marketing/initiative-painel-marketing.md, seção Capabilities
- meta — https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user (lista os acessos `mentions`, `tags`, `mentioned_comment`, `mentioned_media`; só resultado de busca)

## Notes

- Unknown: dá para responder, esconder ou apagar comentários pela API, e com qual permissão? Não verificado. Antes de refinar, ler a doc de comentários da Meta.
- Unknown: as permissões extras desses acessos (por exemplo `instagram_manage_comments`) não foram lidas.
- Open question: o dono quer só ler ou também responder e moderar? Dono.
