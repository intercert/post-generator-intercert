---
tracker_id: ""
id: 1
type: story
title: "O painel mostra o erro em vez da foto padrão quando a IA de imagem falha"
covers: [REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06]
okrs: []
invariants: [INV-4]
context: ["lib/generate/image.ts", "app/api/generate/route.ts", "app/api/generate/route.test.ts", "app/_home/generate-request.ts", "app/_home/generate-request.test.ts", "app/_home/ResultPanel.tsx", "app/page.tsx", "lib/publishing/publish.ts", "lib/publishing/publication-repo.ts"]
after: []
refined: true
hitl: true
risk: medium
---

# O painel mostra o erro em vez da foto padrão quando a IA de imagem falha

## Description

Hoje, se as duas IAs de imagem falham (ou nenhuma está configurada), `generateImage` devolve uma foto fixa do Unsplash e um aviso pequeno. O post continua, a arte é montada em cima dessa foto e o dono pode salvar e, desde a história 2.1, **publicar no Instagram** uma imagem que nada tem a ver com o assunto. O dono decidiu (R-22, 2026-12-14) que o painel mostre o erro.

A mudança é: sem imagem, não existe arte. A rota responde com o motivo, mas **leva junto o texto que a IA já escreveu**, para o dono não perder a legenda por causa de uma falha de imagem. A tela mostra o erro, o texto e um botão "Tentar de novo". Nada é salvo no banco nem muda de status no calendário, então uma geração sem imagem nunca chega à aprovação.

Posts salvos antes desta mudança com a foto padrão continuam no banco. Para o dono não publicar um deles sem perceber, a publicação recusa posts marcados com a foto padrão.

## Requirements

- **REQ-01 — Sem foto padrão:** IF nenhuma IA de imagem entrega uma imagem, THEN a rota de geração shall responder com o motivo e nunca com uma foto do Unsplash.
- **REQ-02 — Texto vai junto:** IF a imagem falha, THEN a resposta de erro shall levar o texto do post já gerado.
- **REQ-03 — Motivo e nova tentativa:** IF a imagem falha, THEN a tela shall mostrar o motivo e um botão para tentar de novo.
- **REQ-04 — Texto preservado:** IF a imagem falha, THEN a tela shall manter o texto do post visível e copiável.
- **REQ-05 — Nada salvo:** IF a imagem falha, THEN o painel shall não salvar o post e não mudar o status do dia no calendário.
- **REQ-06 — Foto padrão antiga não se publica:** IF um post salvo tem a foto padrão, THEN a publicação shall recusar esse post e pedir que o dono o gere de novo.

## Invariants & Boundaries

- Binding invariant: `INV-4` (falha visível): o motivo aparece na tela, e não só no log.
- Must not change: o JSON de **sucesso** de `/api/generate` (nenhum campo some nem muda de tipo) e o de `/api/og`; a ordem de tentativa das IAs de imagem (DALL-E 3, depois Gemini); a arte com referências (modo `referencias`), que não usa `generateImage` quando dá certo.
- Must not change: as colunas `imageProvider` e `imageWarning` do banco. Posts antigos continuam abrindo; passam a mostrar o aviso que já mostravam.
- Touch point: a forma do erro. O corpo de erro ganha dois campos (`imageError: true` e `texto`); quem só lê `error` continua funcionando.
- Fora desta história: gerar a imagem de novo sem refazer o texto (rota própria só de imagem), outro provedor de imagem, mexer em `/api/og`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-01 | DALL-E e Gemini simulados falham (402, 429 ou outro) | Corpo com `error` em português e `imageError: true`; nenhum campo contém `unsplash` | Teste da rota, IAs simuladas |
| REQ-01 | Nenhuma IA de imagem configurada | `error` "Nenhuma IA de imagem está configurada"; sem Unsplash | Teste da rota |
| REQ-01 | Gemini 402 / 429 | `error` traz a mensagem de créditos / de cota que já existe (snapshots de `describeImageFailure`) | Teste da rota, snapshot |
| REQ-01 | Código-fonte | A URL do Unsplash não existe mais em `lib/` nem em `app/` | Busca no repositório |
| REQ-02 | Imagem falha, texto ok | `texto` traz título, subtítulo, itens, CTA, legenda, layout, formato, provedor de texto, prompt e JSON da imagem e do post | Teste da rota |
| REQ-02 | Resposta de erro | Não traz token, chave de API nem logo | Teste da rota |
| REQ-01 | Imagem gerada com sucesso | O JSON de sucesso é igual ao de antes (campos e tipos) | Testes existentes da rota, sem mudança |
| REQ-01 | Arte com referências dá certo | Não chama `generateImage` nem falha por causa dele | Teste existente (G-06) |
| REQ-01 | Arte com referências falha e a foto de fundo também | Mesmo erro de imagem, com o texto | Teste da rota |
| REQ-03 | `/api/generate` responde `imageError` | O pedido lança um erro que carrega a mensagem e o texto | Teste de `generate-request.test.ts` |
| REQ-03 | Erro comum (sem `imageError`) | Comportamento de hoje, só a mensagem | Teste de `generate-request.test.ts` |
| REQ-04 | Erro de imagem na tela | Bloco com o motivo, o texto e o botão "Tentar de novo" | Conferência do dono na tela (a tela não tem teste automático) |
| REQ-05 | Erro de imagem num dia do calendário | Nada é enviado a `/api/posts` e o status do dia não muda | Teste de `generate-request.test.ts` (o pedido lança antes de qualquer gravação) |
| REQ-06 | Post salvo com `imageProvider` "Imagem padrão (as IAs de imagem falharam)" | Aprovar, publicar e agendar são recusados (400) com a explicação; nada é gravado nem chamado na Meta | Teste de `publish.test.ts` e da rota de publicações |
| REQ-06 | Post salvo com imagem de IA | Publica como antes | Testes existentes de publicar |

Verify: com as chaves de imagem desligadas ou sem crédito, gerar um post mostra o motivo, o texto e o botão "Tentar de novo", nenhuma foto do Unsplash aparece, e o dia do calendário continua como estava. Um post antigo com foto padrão não deixa publicar.

## References

- record — _bmad-output/registro/funcionalidades.md, linha R-22
- decisions — _bmad-output/decisoes-funcionalidades.md
- code — lib/generate/image.ts (o fallback e `describeImageFailure`), app/api/generate/route.ts

## Notes

- Decision: o erro de imagem leva o texto no mesmo corpo (`{ error, imageError: true, texto }`), porque devolver só `{ error }` jogaria fora um texto que a IA já escreveu e que custou tempo e dinheiro. O campo `error` fica como está, então qualquer leitor antigo continua mostrando a mensagem.
- Assumption: "Tentar de novo" refaz a geração inteira (texto e imagem). Gerar só a imagem de novo exigiria uma rota nova que receba o texto do navegador; fica para depois. O texto atual continua na tela até a nova resposta chegar, para o dono copiá-lo se quiser.
- Assumption: status da resposta de erro de imagem é 502 (as IAs falharam) ou 503 (nenhuma configurada). Como a rota usa keep-alive, o corpo é o que vale.
- Assumption: REQ-06 não estava no pedido do dono. Entra porque a publicação (história 2.1) tornou real o risco que o R-22 quer evitar, e porque dias já salvos com a foto padrão continuam no banco. É pequeno: `postOfDay` passa a ler `imageProvider` e a validação de `checkPost` recusa o texto exato da foto padrão. O dono pode tirar.
- Assumption: a mensagem do erro começa com "A imagem do post não foi gerada." e segue com o motivo de `describeImageFailure`. Os snapshots dos avisos de 402 e 429 mudam de propósito; o dono aprova a mudança ao aprovar a história.
- Assumption: `imageWarning` continua gravado como vazio nos posts novos. O bloco "A foto de fundo é um placeholder" da tela e do calendário fica só para posts antigos.
- Open question (dono): REQ-06 pode ficar? E o botão "Tentar de novo" refazer o texto também serve por enquanto?
