---
tracker_id: ""
type: epic
title: "O dono publica carrossel, reels e stories pelo painel"
parent: "initiative-painel-marketing"
covers: ["CAP-2"]
okrs: ["OKR-1"]
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5", "INV-6"]
sources:
  - "_bmad-output/initiative-painel-marketing/initiative-painel-marketing.md"
  - "_bmad-output/decisoes-funcionalidades.md"
companions:
  - "_bmad-output/arch-painel-marketing/arch-painel-marketing.md"
after: ["epic-aprovar-e-publicar"]
refined: true
risk: high
---

# O dono publica carrossel, reels e stories pelo painel

## Description

Hoje o painel publica uma imagem de feed, agora ou agendada. Este épico acrescenta story (imagem e vídeo), carrossel (várias imagens) e reels (vídeo). Eles estavam fora da primeira entrega como R-14, R-15 e R-16 das decisões do dono e passam a ser pedidos agora.

A ordem separa o que o painel já tem do que falta. O story de imagem usa o formato de post que o painel já gera (`instagram-story`, 1080 por 1920) e muda pouco no que existe. O carrossel precisa de várias imagens por publicação, que o painel não tem. Os reels e o story de vídeo precisam de vídeo, que o painel não gera nem guarda.

## Outcome

O dono aprova e publica ou agenda story, carrossel e reels pelo painel, como já faz com o post de uma imagem.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Posts publicados pelo painel sobre todos os postados no mês | 0% | 50% | 80% | 95% | Contagem de publicações com sucesso; leitura mensal | 13.1 |

## Invariants

- **INV-1 — Aprovação humana:** O painel shall publicar um post somente depois de uma pessoa aprovar esse post.
- **INV-2 — Segredos no servidor:** O painel shall guardar tokens do Instagram somente no servidor, e nunca enviá-los ao navegador.
- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-4 — Falha visível:** IF uma publicação falha, THEN o painel shall manter o status do post como `gerado` e mostrar o motivo à pessoa.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.
- **INV-6 — Token vencido:** IF o token da conta Instagram vence ou é revogado, THEN o painel shall marcar a conta como desconectada e avisar a pessoa.

## Requirements

- **E13-REQ-01 (OKR-1) — Publicar story:** WHEN o dono aprova um post no formato Story, o painel shall criar o contêiner de story com a imagem JPEG e publicá-lo.
- **E13-REQ-02 — Story sem legenda:** The painel shall enviar o story à Meta sem legenda.
- **E13-REQ-03 — Agendar story:** WHEN o dono agenda um story, o painel shall publicá-lo na hora marcada, pelo mesmo job dos posts de feed.
- **E13-REQ-04 — Tipo da publicação:** The painel shall guardar o tipo (feed, story, carrossel ou reel) de cada publicação.
- **E13-REQ-05 — Falha do story:** IF a Meta recusa o story, THEN o painel shall manter o post como gerado e mostrar o motivo.
- **E13-REQ-06 — Story não duplica:** IF já existe publicação em andamento ou concluída do mesmo post, THEN o painel shall recusar outra.
- **E13-REQ-07 — Montar o carrossel:** WHEN o dono envia de 2 a 20 imagens e uma legenda, o painel shall montar o carrossel e mostrá-lo antes da aprovação.
- **E13-REQ-08 — Ordem das imagens:** WHEN o dono reordena as imagens, o painel shall publicá-las nessa ordem.
- **E13-REQ-09 — Imagem em JPEG:** WHEN o dono envia uma imagem PNG, o painel shall convertê-la em JPEG antes de usá-la.
- **E13-REQ-10 — Arquivo recusado:** IF o arquivo não é imagem, passa de 8 MB ou sai da faixa de proporção, THEN o painel shall recusá-lo e dizer o motivo.
- **E13-REQ-11 — Uma imagem, um contêiner:** WHEN o dono aprova o carrossel, o painel shall criar um contêiner na Meta para cada imagem.
- **E13-REQ-12 — Carrossel só com filhos prontos:** The painel shall publicar o carrossel somente depois de todos os contêineres das imagens ficarem prontos.
- **E13-REQ-13 — Legenda do carrossel:** The painel shall enviar a legenda somente no contêiner do carrossel, nunca nos das imagens.
- **E13-REQ-14 — Agendar carrossel:** WHEN o dono agenda um carrossel, o painel shall publicá-lo na hora marcada, pelo mesmo job.
- **E13-REQ-15 — Falha de uma imagem:** IF o contêiner de uma imagem falha, THEN o painel shall dizer qual imagem falhou, marcar a publicação como falhou e não publicar o carrossel.
- **E13-REQ-16 — Cota do carrossel:** The painel shall contar o carrossel como uma só publicação na cota diária da Meta.
- **E13-REQ-17 — Contêiner vencido:** IF os contêineres expiram antes de publicar, THEN o painel shall marcar a publicação como falhou e pedir nova tentativa.
- **E13-REQ-18 — Enviar vídeo:** WHEN o dono envia um vídeo MP4 ou MOV, o painel shall guardá-lo no servidor e mostrá-lo para conferência.
- **E13-REQ-19 — Vídeo recusado:** IF o vídeo passa de 300 MB ou fica fora de 3 s a 15 min, THEN o painel shall recusá-lo.
- **E13-REQ-20 — Endereço assinado do vídeo:** The painel shall servir o vídeo à Meta somente por endereço assinado, de validade curta.
- **E13-REQ-21 — Publicar reel:** WHEN o dono aprova um reel, o painel shall criar na Meta o contêiner de reel com o vídeo e a legenda.
- **E13-REQ-22 — Vídeo em processamento:** WHILE a Meta processa o vídeo, o painel shall manter a publicação em andamento e retomar a checagem na rodada seguinte do job.
- **E13-REQ-23 — Erro do vídeo:** IF a Meta marca o contêiner com erro, THEN o painel shall marcar a publicação como falhou e mostrar o motivo da Meta.
- **E13-REQ-24 — Reel também no feed:** WHEN o dono aprova um reel, o painel shall pedir à Meta que ele apareça também no feed.
- **E13-REQ-25 — Agendar reel:** WHEN o dono agenda um reel, o painel shall publicá-lo na hora marcada, pelo mesmo job.
- **E13-REQ-26 — Story em vídeo:** WHEN o dono aprova um story em vídeo, o painel shall criar o contêiner de story com o vídeo.
- **E13-REQ-27 — Vídeo de story recusado:** IF o vídeo do story passa de 60 segundos ou de 100 MB, THEN o painel shall recusá-lo e dizer o limite.
- **E13-REQ-28 — Agendar story em vídeo:** WHEN o dono agenda um story em vídeo, o painel shall publicá-lo na hora marcada, pelo mesmo job.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **13.1** | O dono publica ou agenda um story de imagem | E13-REQ-01 a E13-REQ-06 | INV-1, INV-2, INV-3, INV-4, INV-5, INV-6 | OKR-1 |
| **13.2** | O dono monta e publica ou agenda um carrossel de imagens | E13-REQ-07 a E13-REQ-17 | INV-1, INV-2, INV-3, INV-4, INV-5, INV-6 | — |
| **13.3** | O dono envia um vídeo e publica ou agenda um reel | E13-REQ-18 a E13-REQ-25 | INV-1, INV-2, INV-3, INV-4, INV-5, INV-6 | — |
| **13.4** | O dono publica ou agenda um story em vídeo | E13-REQ-26 a E13-REQ-28 | INV-1, INV-2, INV-3, INV-4, INV-6 | — |

## Done when

- Um story de imagem, um carrossel e um reel aprovados pelo dono aparecem no Instagram, publicados pelo painel.
- Um story, um carrossel ou um reel agendado é publicado sozinho na hora marcada.
- Um story em vídeo aprovado pelo dono aparece no Instagram, publicado pelo painel.
- Nenhuma resposta do painel ao navegador contém o token nem o endereço assinado da mídia (INV-2), provado por teste automático.
- Nada é publicado sem aprovação (INV-1), provado por teste automático para cada tipo.
- `npm test`, `npm run typecheck` e `npm run lint` terminam com código 0.

## Boundaries

- Non-goal: stickers de link, enquete e localização em stories. A doc da Meta diz que a API não os publica.
- Non-goal: gerar vídeo com IA e gerar as imagens do carrossel com IA no painel. Veja as perguntas abertas em Notes.
- Non-goal: vídeo dentro de carrossel, capa personalizada de reel, `collaborators`, marcação de produtos e de pessoas.
- Non-goal: música e áudio de biblioteca em reels. A API só aceita o áudio do próprio vídeo.
- Touch point: `lib/publishing/publish.ts`, `schedule.ts`, `types.ts` (`PublishingProvider`), `instagram-meta.ts` e `PUBLISHABLE_FORMATS` — ganham os tipos novos; owner: este épico.
- Touch point: `app/_home/PublishBlock.tsx` e a tela do post — o botão "Aprovar e publicar" cobre os tipos novos; owner: este épico.
- Touch point: tabela `Publication` e `prisma/schema.prisma` — ganham o tipo e as mídias da publicação; owner: este épico.
- Touch point: `lib/publishing/story-insights.ts` e `media-insights.ts` — os números do story, do carrossel e do reel publicados pelo painel entram pelos jobs que já existem, sem mudar; owner: `epic-todos-os-posts-e-stories`.
- Touch point: `lib/generate/` — gera uma imagem por post e nenhum vídeo; este épico não o altera.

## References

- parent — _bmad-output/initiative-painel-marketing/initiative-painel-marketing.md, seção Boundaries
- decisions — _bmad-output/decisoes-funcionalidades.md (R-14, R-15, R-16)
- architecture — _bmad-output/arch-painel-marketing/arch-painel-marketing.md (AD-2, AD-4, AD-5, AD-8)
- design — _bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/DESIGN.md
- design — _bmad-output/initiative-painel-marketing/tickets/epic-nova-interface/ux-system-painel/EXPERIENCE.md#component-patterns
- meta — https://developers.facebook.com/documentation/instagram-platform/content-publishing (lida em 2026-12-16)
- meta — https://developers.facebook.com/documentation/instagram-platform/content-publishing/resumable-uploads (lida em 2026-12-16)
- meta — https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media (lida em 2026-12-16)
- meta — https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/content_publishing_limit (lida em 2026-12-16)

## Notes

- Decision: 2026-12-16, o dono não quer perguntas. As suposições abaixo valem até ele corrigir.
- Decision: 2026-12-16, a ordem é story de imagem (13.1), carrossel de imagens (13.2), reels (13.3) e story em vídeo (13.4). As duas primeiras não dependem da origem do vídeo, que é a pergunta aberta do dono. O story de imagem vem primeiro porque o painel já gera o formato e só falta publicá-lo.
- Decision: 2026-12-16, agendar é parte de cada história, não uma história à parte: o job `publicar-agendadas` já existe e só precisa conhecer o tipo.
- Decision: 2026-12-16, o limite de itens do carrossel passa a ser de 2 a 20. A página da Meta lida hoje diz 20 (resolve o conflito de 10 ou 20 da versão anterior deste épico); o mínimo de 2 vem do aplicativo, porque nenhuma página lida o informa.
- Source conflict: o limite de publicações por API em 24 horas aparece como 100 na seção de limite de taxa da página de publicação e como 50 na seção do carrossel e na página `content_publishing_limit` ("currently"). O painel não fixa o número: já consulta `content_publishing_limit` antes de publicar (E02) e continua assim. Fica registrado até a Meta se acertar.
- Source conflict: a página de publicação diz "shopping tags are not supported" e outras duas páginas mostram `product_tags`. Fora do escopo (Boundaries); registrado para não confundir.
- Assumption: a recomendação mais simples para a origem do vídeo dos reels é o dono enviar um MP4 pronto (gravado no celular ou exportado de um editor), e o painel só conferir, guardar e publicar. IA que gera vídeo fica fora. Aguarda o dono (Open question).
- Assumption: as imagens do carrossel são arquivos que o dono envia, na ordem que ele escolher. Gerar várias imagens com IA no painel fica para um épico à parte, depois de provar o carrossel. Aguarda o dono (Open question).
- Assumption: carrossel e reel nascem avulsos, sem item do calendário. A tabela `Publication` ganha o tipo (13.1) e uma tabela filha com as mídias da publicação (imagens ordenadas, ou o arquivo do vídeo), `PublicationMedia` (13.2); a trava contra publicar duas vezes passa a valer por publicação. Só o story de imagem usa item e post do calendário. OKR-1 conta, por ora, só o que vem do calendário (13.1); carrossel e reel avulsos não entram na conta até o dono decidir.
- Assumption: o vídeo fica numa pasta do servidor (variável de ambiente nova), não no MySQL: 300 MB em `LongBlob` pesaria no banco e na cópia de segurança. A pasta e o espaço em disco são do dono (13.3).
- Assumption: o painel confere só extensão, tamanho e duração do vídeo (a duração vem do cabeçalho do MP4 ou MOV). Codec, taxa de quadros e proporção ficam com a Meta, que devolve o motivo no contêiner com erro. Não há `ffmpeg` nem pacote novo.
- Assumption: vídeo e carrossel recusam arquivos fora das regras no envio, antes de gastar a cota de publicações.
- Assumption: a verificação do vídeo na Meta pode levar minutos. O painel não espera na hora do clique: grava o ID do contêiner, deixa a publicação em andamento e o job de varredura que já existe (`fechadas` e `aguardando`, AD-5) a conclui na rodada seguinte.
- Assumption: sem `ux-epic` e sem `arch-epic` próprios. As telas (montar carrossel, enviar vídeo) seguem o `DESIGN.md` aprovado, e as tabelas seguem AD-4. Recomendo a Sally para a tela de montar o carrossel e o Winston para a trava de duplicidade da publicação avulsa e o armazenamento do vídeo, em chat novo, antes da 13.2, se o dono quiser desenho.
- Unknown: a publicação de uma imagem de feed nunca foi provada com um post real (história 2.1; o diário diz "falta o dono"). Nenhuma história daqui deve começar antes dessa prova: ela confirma `PUBLIC_BASE_URL`, o token e a cota.
- Unknown: a proporção que o story aceita. A página diz só "9:16 recomendada", sem faixa. A 13.1 publica um story real de 1080 por 1920 e confere.
- Unknown: a Meta aceita `media_type=STORIES` com este token e esta conta sem permissão nova. A doc lida lista `instagram_basic`, `instagram_content_publish` e, na página do contêiner, `pages_read_engagement`; o token do dono não lista a última. A 13.1 prova com uma chamada real.
- Unknown: o endereço público do vídeo precisa de `Content-Length`, `Range` e HTTPS sem redirecionamento? Nenhuma página lida diz. A 13.3 testa com a rota do painel e, se a Meta recusar, usa o envio em partes da Meta (`rupload`), que a doc diz exigir "Facebook Login for Business" (não sei se o app do dono o tem).
- Unknown: o tamanho máximo do corpo de um envio pelo painel e pelo proxy do servidor (por exemplo `client_max_body_size` do nginx). Vídeo de 300 MB pode ser recusado antes de chegar ao app; é ajuste do dono no VPS.
- Unknown: o agendamento nativo da Meta (`scheduled_publish_time`) não consta em nenhuma das cinco páginas lidas; o teste de 2026-12-14 já o recusou (erro 3). Continua o agendamento pelo painel.
- Open question: de onde vem o vídeo dos reels e do story em vídeo? Recomendação: o dono envia um MP4 pronto. A alternativa, vídeo gerado por IA, é outro épico. Dono.
- Open question: o dono quer gerar as imagens do carrossel com IA no painel, ou só publicar imagens que ele já tem? Recomendação: imagens que ele envia. Dono.
