---
tracker_id: ""
type: epic
title: "O dono publica carrossel, reels e stories pelo painel"
parent: "initiative-painel-marketing"
covers: ["CAP-2"]
okrs: ["OKR-1"]
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5"]
sources:
  - "_bmad-output/initiative-painel-marketing/initiative-painel-marketing.md"
  - "_bmad-output/decisoes-funcionalidades.md"
companions:
  - "_bmad-output/arch-painel-marketing/arch-painel-marketing.md"
after: ["epic-aprovar-e-publicar"]
refined: false
risk: high
---

# O dono publica carrossel, reels e stories pelo painel

## Description

Hoje o painel publica uma imagem de feed, agora ou agendada. Este épico acrescenta carrossel (várias imagens), reels (vídeo) e stories. Eles estavam fora da primeira entrega como R-14, R-15 e R-16 das decisões do dono e passam a ser pedidos agora.

Este épico está fino de propósito: ele precisa do épico de publicação provado com um post real, e a doc da Meta se contradiz em limites que o dono vai sentir.

## Outcome

O dono aprova e publica ou agenda carrossel, reels e stories pelo painel, como já faz com o post de uma imagem.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Posts publicados pelo painel sobre todos os postados no mês | 0% | 50% | 80% | 95% | Contagem de publicações com sucesso; leitura mensal | a definir |

## Invariants

- **INV-1 — Aprovação humana:** O painel shall publicar um post somente depois de uma pessoa aprovar esse post.
- **INV-2 — Segredos no servidor:** O painel shall guardar tokens do Instagram somente no servidor, e nunca enviá-los ao navegador.
- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-4 — Falha visível:** IF uma publicação falha, THEN o painel shall manter o status do post como `gerado` e mostrar o motivo à pessoa.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.

## Done when

- Um carrossel, um reel e um story aprovados pelo dono aparecem no Instagram, publicados pelo painel.
- Um carrossel ou reel agendado é publicado sozinho na hora marcada.
- `npm test`, `npm run typecheck` e `npm run lint` terminam com código 0.

## Boundaries

- Non-goal: stickers de link, enquete e localização em stories. A doc da Meta diz que a API não os publica.
- Touch point: `lib/publishing/publish.ts`, `schedule.ts`, `instagram-meta.ts` e `PUBLISHABLE_FORMATS` — ganham os formatos novos; owner: este épico.
- Touch point: `lib/generate/` — gerar várias imagens por carrossel e vídeo para reels; owner: a definir, pois o painel hoje não gera vídeo.

## References

- parent — _bmad-output/initiative-painel-marketing/initiative-painel-marketing.md, seção Boundaries
- decisions — _bmad-output/decisoes-funcionalidades.md (R-14, R-15, R-16)
- meta — https://developers.facebook.com/documentation/instagram-platform/content-publishing (lida só em resultado de busca, 2026-12-16)

## Notes

- Source conflict: o limite de itens do carrossel é 10 numa versão da doc e 20 em outra. Confirmar na doc do dia da construção.
- Source conflict: o limite de publicações por API em 24 horas é 50 numa versão e 100 em outra. Confirmar na doc do dia da construção.
- Unknown: o painel não gera vídeo. De onde vem o vídeo dos reels (o dono envia, ou uma IA gera)? Dono, e decisão de produto.
- Unknown: reels e stories pedem URL pública do vídeo e outros formatos de arquivo. Não verificado.
- Open question: o dono quer gerar os carrosséis com IA no painel, ou só publicar imagens que ele já tem? Dono.
