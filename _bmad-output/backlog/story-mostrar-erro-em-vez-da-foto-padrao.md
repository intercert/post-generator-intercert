---
tracker_id: ""
id: 1
type: story
title: "O painel mostra o erro em vez da foto padrão quando a IA de imagem falha"
okrs: []
invariants: []
context: ["lib/generate/image.ts", "lib/generate/full-art.ts", "app/api/generate/route.ts", "app/api/generate/route.test.ts"]
after: []
refined: false
hitl: false
risk: low
---

# O painel mostra o erro em vez da foto padrão quando a IA de imagem falha

## Description

Hoje, se as IAs de imagem falham, o app usa uma foto do Unsplash no lugar da arte, e o dono pode publicar uma imagem que nada tem a ver com o post. O dono decidiu (R-22, 2026-12-14) que o painel mostre o erro. Independente da primeira entrega.

## Requirements

- **REQ-01 — Sem foto padrão:** IF todas as IAs de imagem falham, THEN a rota de geração shall responder com um erro e nunca com uma foto do Unsplash.
- **REQ-02 — Motivo na tela:** IF a geração da imagem falha, THEN a tela shall mostrar a mensagem do erro e permitir tentar de novo.
- **REQ-03 — Texto preservado:** IF a imagem falha, THEN o painel shall manter o texto gerado do post visível.

## Invariants & Boundaries

- Must not change: o formato do JSON de sucesso de `/api/generate` e `/api/og`.
- Must not change: a ordem de tentativa entre OpenAI e Gemini para imagem.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-01 | Duas IAs de imagem simuladas falham | Resposta com `error` e sem `unsplash` na imagem | Teste da rota com as IAs simuladas |
| REQ-02 | Resposta com `error` de imagem | A tela mostra a mensagem e o botão de tentar de novo | Teste de `app/_home/generate-request.test.ts` |
| REQ-03 | Imagem falha, texto ok | O texto continua na tela | Teste de `app/_home/generate-request.test.ts` |

Verify: Com as chaves de imagem desligadas, gerar um post mostra o erro e o texto, e nenhuma foto do Unsplash aparece.

## References

- record — _bmad-output/registro/funcionalidades.md, linha R-22
- decisions — _bmad-output/decisoes-funcionalidades.md

## Notes

- Assumption: os snapshots da rota de geração que cobrem o fallback do Unsplash mudam de propósito; o dono aprova a mudança ao aprovar a história.
