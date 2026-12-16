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
companions:
  - "_bmad-output/arch-painel-marketing/arch-painel-marketing.md"
after: ["epic-conectar-instagram"]
refined: true
risk: high
---

# O dono acompanha menções, marcações e comentários

## Description

O painel traz para uma tela só o que as pessoas dizem sobre a marca: os comentários dos posts, as mídias em que a conta foi marcada, as menções em comentário ou legenda e, por último, as mensagens diretas. O dono lê, e responde, esconde ou apaga um comentário pelo painel, sempre por uma ação sua.

Os comentários e as marcações chegam por um job de leitura, no mesmo padrão do job de insights. As menções só chegam por webhook: a Meta não tem lista de menções para ler. As mensagens diretas dependem de uma API que ainda não foi lida por inteiro (veja Notes).

## Outcome

O dono vê o que dizem e marcam sobre a marca e responde ou modera os comentários sem sair do painel.

## OKRs

Nenhum OKR do PRD cobre este épico. Veja a pergunta aberta em Notes.

## Invariants

- **INV-1 — Aprovação humana:** O painel shall publicar um post somente depois de uma pessoa aprovar esse post.
- **INV-2 — Segredos no servidor:** O painel shall guardar tokens do Instagram somente no servidor, e nunca enviá-los ao navegador.
- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.
- **INV-6 — Token vencido:** IF o token da conta Instagram vence ou é revogado, THEN o painel shall marcar a conta como desconectada e avisar a pessoa.

## Requirements

- **E11-REQ-01 — Comentários:** WHEN o job de interações roda, o painel shall gravar cada comentário de primeiro nível dos posts recentes, uma só vez por ID da Meta.
- **E11-REQ-02 — Respostas:** WHEN o job lê um comentário que tem respostas, o painel shall gravar também as respostas dele.
- **E11-REQ-03 — Comentário sumido:** WHEN a Meta deixa de devolver um comentário já gravado, o painel shall marcá-lo como removido.
- **E11-REQ-04 — Marcações:** WHEN o job de interações roda, o painel shall gravar as mídias em que a conta foi marcada, uma só vez por ID da Meta.
- **E11-REQ-05 — Janela de posts:** The painel shall ler comentários somente dos posts publicados nos últimos 30 dias.
- **E11-REQ-06 — Token recusado:** IF a Meta recusa o token na leitura, THEN o painel shall marcar a conta e parar a leitura daquela conta.
- **E11-REQ-07 — Permissão faltando:** IF a Meta recusa a leitura por falta de permissão, THEN o painel shall mostrar o motivo da Meta e nunca uma lista vazia.
- **E11-REQ-08 — Tela Interações:** WHEN o dono abre Interações, o painel shall listar os comentários, do mais novo ao mais antigo, com autor, texto, data e post de origem.
- **E11-REQ-09 — Filtros:** WHEN o dono filtra por post ou por situação, o painel shall reorganizar a lista sem nova chamada à Meta.
- **E11-REQ-10 — Atualizar agora:** WHEN o dono pede para atualizar, o painel shall ler a conta na hora e mostrar a data da última leitura.
- **E11-REQ-11 — Responder:** WHEN o dono envia uma resposta a um comentário de primeiro nível, o painel shall publicá-la na Meta e mostrá-la na lista.
- **E11-REQ-12 — Esconder:** WHEN o dono pede para esconder um comentário, o painel shall escondê-lo na Meta e marcá-lo como escondido.
- **E11-REQ-13 — Mostrar de novo:** WHEN o dono pede para mostrar um comentário escondido, o painel shall reexibi-lo na Meta e na lista.
- **E11-REQ-14 — Apagar com confirmação:** The painel shall apagar um comentário na Meta somente depois de o dono confirmar essa ação.
- **E11-REQ-15 — Só por ação do dono:** The painel shall enviar resposta, esconder ou apagar comentário somente por ação do dono logado, nunca por job.
- **E11-REQ-16 — Recusa da Meta:** IF a Meta recusa uma resposta ou uma moderação, THEN o painel shall mostrar o motivo e manter o comentário como estava.
- **E11-REQ-17 — Onde não se responde:** IF o comentário é uma resposta ou está escondido, THEN o painel shall ocultar o botão de responder.
- **E11-REQ-18 — Menção recebida:** WHEN a Meta avisa uma menção da conta, o painel shall gravar a menção com autor, texto e link.
- **E11-REQ-19 — Conta desconhecida:** IF o aviso da Meta traz uma conta que o painel não conhece, THEN o painel shall descartá-lo sem gravar nada.
- **E11-REQ-20 — Assinatura inválida:** IF o aviso da Meta chega sem assinatura válida, THEN o painel shall recusá-lo sem gravar nada.
- **E11-REQ-21 — Verificação do endereço:** WHEN a Meta verifica o endereço do webhook com o código combinado, o painel shall devolver o desafio recebido.
- **E11-REQ-22 — Menções na tela:** WHEN o dono abre Interações, o painel shall listar as menções recebidas, marcadas como menção.
- **E11-REQ-23 — Ler mensagens:** WHEN o job de mensagens roda, o painel shall gravar as conversas e as mensagens recentes da conta.
- **E11-REQ-24 — Tela Mensagens:** WHEN o dono abre Mensagens, o painel shall listar as conversas com a última mensagem e a data.
- **E11-REQ-25 — Enviar mensagem:** WHEN o dono envia uma mensagem dentro da janela de resposta da Meta, o painel shall enviá-la à conversa.
- **E11-REQ-26 — Fora da janela:** IF a janela de resposta da Meta já passou, THEN o painel shall recusar o envio e explicar o motivo ao dono.
- **E11-REQ-27 — Mensagem só por ação do dono:** The painel shall enviar mensagem direta somente por ação do dono logado, nunca por job.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **11.1** | O dono lê os comentários e as marcações da conta no painel | E11-REQ-01 a E11-REQ-10 | INV-2, INV-3, INV-5, INV-6 | — |
| **11.2** | O dono responde, esconde ou apaga um comentário | E11-REQ-11 a E11-REQ-17 | INV-1, INV-2, INV-3, INV-6 | — |
| **11.3** | O painel recebe e mostra as menções por webhook | E11-REQ-18 a E11-REQ-22 | INV-2, INV-3, INV-5 | — |
| **11.4** | O dono lê e responde mensagens diretas | E11-REQ-23 a E11-REQ-27 | INV-1, INV-2, INV-3, INV-5, INV-6 | — |

## Done when

- O dono abre Interações, vê os comentários de um post real e confere com o app do Instagram.
- O dono responde a um comentário e esconde outro pelo painel, e os dois aparecem assim no app do Instagram.
- Nenhuma resposta, moderação ou mensagem sai sem um clique do dono logado (INV-1), provado por teste automático.
- Nenhuma resposta do painel ao navegador contém o token (INV-2), provado por teste automático.
- Uma menção feita a partir de outra conta aparece em Interações, se o dono ligou o webhook (11.3).
- `npm test`, `npm run typecheck` e `npm run lint` terminam com código 0.

## Boundaries

- Non-goal: resposta automática de comentários por IA. É da equipe de agentes (E05 do PRD), com aprovação (INV-1).
- Non-goal: responder comentários de live, que a Meta só deixa por mensagem privada, e comentários de anúncios (outra API da Meta).
- Non-goal: menções em stories. A doc da Meta diz que não são suportadas.
- Non-goal: comentar em mídia em que a conta foi marcada. A doc da Meta diz que não é suportado.
- Touch point: `lib/publishing/meta-call.ts` (`metaCall`, `MetaRefusal`) e `guardProvider` — reaproveitados; owner: `epic-conectar-instagram` e `epic-insights`.
- Touch point: tabela `InstagramMedia` — a lista de posts recentes, de onde o job de comentários parte; owner: `epic-todos-os-posts-e-stories`.
- Touch point: `proxy.ts` — o webhook (11.3) entra como exceção ao login, com a assinatura conferida na rota; owner: este épico.
- Touch point: `components/Sidebar.tsx` e o dock — o item "Interações" entra no menu; owner: `epic-nova-interface`.

## References

- parent — _bmad-output/initiative-painel-marketing/initiative-painel-marketing.md, seção Capabilities
- architecture — _bmad-output/arch-painel-marketing/arch-painel-marketing.md (AD-1, AD-5, AD-6)
- design — _bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/DESIGN.md
- design — _bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/EXPERIENCE.md#component-patterns
- meta — https://developers.facebook.com/documentation/instagram-platform/comment-moderation (lida em 2026-12-16)
- meta — https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-comment (lida em 2026-12-16)
- meta — https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-media/comments (lida em 2026-12-16)
- meta — https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-comment/replies (lida em 2026-12-16)
- meta — https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/tags (lida em 2026-12-16)
- meta — https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/mentions (lida em 2026-12-16)
- meta — https://developers.facebook.com/documentation/instagram-platform/webhooks (lida em 2026-12-16)

## Notes

- Decision: 2026-12-16, o dono não quer perguntas. As suposições abaixo valem até ele corrigir.
- Decision: 2026-12-16, o épico entra por leitura. Ler comentários e marcações (11.1) não depende de permissão nova e não muda nada na conta, então é a primeira história. Escrever na conta (11.2) vem depois de provar a leitura.
- Decision: 2026-12-16, a leitura dos comentários é por job e botão, sem webhook. A doc da Meta recomenda webhook para não bater no limite de taxa, mas o webhook exige endereço público e configuração do dono; fica para as menções (11.3), onde não há outro jeito.
- Decision: 2026-12-16, menções e mensagens vão por último e travadas por `unknown`: a doc lida diz que a lista de menções não pode ser lida (só chegam por webhook) e a API de mensagens não foi lida por inteiro.
- Decision: 2026-12-16, a descrição do épico mudou: a versão fina dizia que a API "expõe as menções"; a doc lida mostra que as menções chegam só por webhook. Marcações (`/tags`) sim têm lista.
- Assumption: o job de interações roda a cada 2 horas e lê os posts dos últimos 30 dias (E11-REQ-05), no máximo 40 posts por rodada. A Meta devolve no máximo 50 comentários por pedido e não filtra por data, então a leitura de um post longo pagina. Sem resposta do dono.
- Assumption: a tela Interações segue o sistema visual do `DESIGN.md` (aprovado em 2026-12-16), sem `ux-epic` próprio. Se o dono quiser um desenho específico, chamar a Sally em chat novo antes da 11.1.
- Assumption: sem arquitetura própria (`arch-epic`). As tabelas novas (`InstagramComment`, `InstagramTag`, depois `InstagramMention` e as de mensagens) seguem AD-4 e AD-6: `workspaceId` indexado e uma migração por história. Recomendo o Winston em chat novo se o dono quiser desenho antes da 11.1.
- Assumption: apagar um comentário pede confirmação em uma caixa própria; esconder e mostrar de novo não pedem, porque se desfazem.
- Assumption: nesta primeira entrega o painel lê a conta própria do dono, com acesso padrão da Meta (a doc diz que acesso avançado só é preciso para contas que o dono não administra).
- Unknown: a doc é contraditória sobre `pages_read_engagement` e `pages_show_list`: uma página os lista para listar e responder comentários no login do Facebook, outra não. O token do dono tem `instagram_basic` e `instagram_manage_comments`, e `/me/accounts` vem vazio. A 11.1 faz a primeira leitura de verdade e mostra o que a Meta recusar.
- Unknown: limites de taxa de comentários não constam em nenhuma página lida; só a recomendação de usar webhook.
- Unknown: mostrar de novo um comentário escondido (`hide=false`). A doc lida cita o parâmetro `hide` mas não diz o valor para reexibir. A 11.2 confirma na conta real; se não existir, E11-REQ-13 cai.
- Unknown: o nome do campo de webhook para menções, a permissão dele e o formato do aviso. A página de webhooks lida só trata `comments` e `live_comments` em detalhe; o procedimento de verificação e a assinatura ficam em páginas que não li. A 11.3 começa lendo essas páginas.
- Unknown: a API de mensagens diretas (listar conversas e mensagens por job, janela de 24 horas, etiqueta de agente humano de 7 dias, revisão do app). A página oficial não abriu por inteiro nesta sessão e a busca só confirmou a etiqueta `HUMAN_AGENT` (7 dias, exige revisão do app). Marcado como `unknown` da 11.4.
- Unknown: se menções e mensagens exigem revisão do app pela Meta mesmo para a conta do próprio dono. A doc de moderação diz que acesso padrão basta para contas próprias; a de mensagens e a de webhooks não dizem.
- Parked: resposta por IA com aprovação (E05) e responder comentário de live por mensagem privada.
- Open question: o dono quer responder, esconder e apagar comentários, e conversar por mensagem direta pelo painel, ou só ler? Recomendação: construir 11.1 e 11.2 agora e só decidir a 11.4 depois de provar a API de mensagens. Dono.
- Open question: o dono topa expor um endereço público de webhook e configurá-lo no painel de apps da Meta (menções, 11.3)? Sem isso, as menções não chegam. Dono.
- Open question: o dono quer meta (OKR) para este épico, por exemplo "comentários respondidos em até 24 horas"? Dono.
