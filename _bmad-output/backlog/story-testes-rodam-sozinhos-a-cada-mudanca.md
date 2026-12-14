---
tracker_id: ""
id: 2
type: story
title: "Os testes rodam sozinhos a cada mudança enviada ao GitHub"
okrs: []
invariants: []
context: ["package.json", "AGENTS.md"]
after: []
refined: false
hitl: true
risk: low
---

# Os testes rodam sozinhos a cada mudança enviada ao GitHub

## Description

Hoje não há CI: `npm test`, `npm run typecheck` e `npm run lint` rodam só quando alguém lembra. O dono quer monitoramento e CI (R-42). Para rodar, o repositório precisa estar no GitHub e o dono precisa enviar a mudança (nada é enviado sem ele pedir). Independente da primeira entrega.

## Requirements

- **REQ-01 — Rodar a cada envio:** WHEN uma mudança é enviada ao GitHub, o fluxo shall rodar `npm test`, `npm run typecheck` e `npm run lint`.
- **REQ-02 — Falha visível:** IF um dos três comandos termina com código diferente de 0, THEN o fluxo shall marcar a mudança como falha.
- **REQ-03 — Sem segredos:** The fluxo shall rodar sem banco, sem rede externa e sem chaves de API.

## Invariants & Boundaries

- Must not change: o código do app e os testes existentes; só entra um arquivo de fluxo do GitHub Actions e uma linha em `AGENTS.md`.
- Must not change: nada é enviado ao remoto sem o dono pedir.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-01 | Mudança enviada pelo dono | O fluxo roda os três comandos | Aba Actions do GitHub |
| REQ-02 | Teste quebrado de propósito | O fluxo termina em falha | Aba Actions do GitHub |
| REQ-03 | Fluxo sem variáveis de ambiente | Os três comandos passam | Aba Actions do GitHub |

Verify: O dono envia uma mudança e a aba Actions do GitHub mostra os três comandos verdes.

## References

- record — _bmad-output/registro/funcionalidades.md, linha R-42

## Notes

- Assumption: GitHub Actions com Node 24, a versão local. O dono pode escolher outro serviço.
- Open question: o `postinstall` roda `prisma generate`; confirmar que ele não exige banco no ambiente do fluxo.
