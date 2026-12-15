---
tracker_id: ""
id: 2
type: story
title: "Os testes rodam sozinhos a cada mudança enviada ao GitHub"
covers: [REQ-01, REQ-02, REQ-03, REQ-04]
okrs: []
invariants: []
context: ["package.json", "AGENTS.md", "prisma.config.ts", "scripts/copy-pdf-worker.mjs", "package-lock.json"]
after: []
refined: true
hitl: true
risk: low
---

# Os testes rodam sozinhos a cada mudança enviada ao GitHub

## Description

Hoje não há CI: `npm test`, `npm run typecheck` e `npm run lint` só rodam quando alguém lembra. O projeto tem mais de 300 testes e três histórias grandes recém-construídas, então uma mudança que quebra algo passa despercebida até alguém rodar na mão. O dono quer testes automáticos a cada mudança (R-42).

A história entrega um único arquivo, um fluxo do GitHub Actions (`.github/workflows/ci.yml`), mais uma linha em `AGENTS.md`. O repositório já tem remoto no GitHub (`origin`), então só falta o fluxo existir lá. Nada é enviado ao remoto por mim: quem envia é o dono, e é a primeira vez que o fluxo roda.

Já verifiquei, num ambiente vazio (`env -i`, sem nenhuma variável, com Node 24), que os três comandos passam: 314 testes, `typecheck` e `lint` com código 0, e que `prisma generate` (do `postinstall`) funciona sem banco. O fluxo repete isso numa máquina limpa do GitHub.

## Requirements

- **REQ-01 — Rodar a cada envio:** WHEN uma mudança é enviada ao GitHub, o fluxo shall rodar `npm test`, `npm run typecheck` e `npm run lint`.
- **REQ-02 — Falha visível:** IF um dos três comandos termina com código diferente de 0, THEN o fluxo shall marcar a mudança como falha.
- **REQ-03 — Sem segredos:** The fluxo shall rodar sem banco, sem rede externa e sem chaves de API.
- **REQ-04 — Mínimo de permissão:** The fluxo shall pedir apenas a permissão de leitura do repositório.

## Invariants & Boundaries

- Must not change: o código do app, os testes e as dependências. Só entram `.github/workflows/ci.yml` e uma frase em `AGENTS.md` (hoje diz "Não há CI").
- Must not change: nada é enviado ao remoto sem o dono pedir. O fluxo não usa `secrets`, não faz deploy e não publica nada.
- Fora desta história: `next build` no fluxo (precisa de variáveis do app), monitoramento em produção (a outra metade do R-42: erros, disponibilidade, alertas), cobertura de testes, atualização automática de dependências, proteção de branch e deploy.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-01 | Dono envia uma mudança | A aba Actions mostra o fluxo com `npm ci`, `npm test`, `npm run typecheck` e `npm run lint` | Aba Actions do GitHub |
| REQ-02 | Teste quebrado de propósito numa branch descartável | O fluxo termina em falha e a mudança aparece com ✗ | Aba Actions do GitHub |
| REQ-03 | Fluxo sem `env` nem `secrets` | Os três comandos passam | Aba Actions do GitHub |
| REQ-03 | Os três comandos com o ambiente vazio, na máquina local | Código 0 nos três (já verificado: 314 testes) | `env -i PATH=... npm test` etc. |
| REQ-04 | Arquivo do fluxo | Tem `permissions: contents: read` e nenhuma outra, e nenhum `secrets.` | Teste de leitura do arquivo (`ci.test.ts`) ou conferência |
| Sintaxe | Arquivo do fluxo | YAML válido, com os três comandos e `npm ci`, e a versão do Node dentro de `engines` | Teste que lê o arquivo, sem rede |

Verify: o dono envia a mudança e a aba Actions do GitHub mostra os três comandos verdes. Para ver a falha acontecer, uma branch descartável com um teste quebrado deve ficar vermelha.

## References

- record — _bmad-output/registro/funcionalidades.md, linha R-42
- GitHub Actions — https://docs.github.com/actions (versões das ações: ver Notes)

## Notes

- Verified: `npm test` (314 passam), `npm run typecheck` e `npm run lint` terminam com código 0 com o ambiente vazio; `npx prisma generate` não precisa de banco (`prisma.config.ts` só lê as variáveis do banco quando há conexão a fazer); o `postinstall` (`copy-pdf-worker.mjs` e `prisma generate`) não depende de nada fora de `node_modules`. Nada além de `prisma.config.ts` carrega `.env`.
- Resolved (era a pergunta aberta): o `postinstall` não exige banco no ambiente do fluxo.
- Assumption: Node 24, a versão local, dentro do `engines` do `package.json` (`^22.13.0 || >=24`). `npm ci` com cache do npm (há `package-lock.json`).
- Assumption: dispara em `push` (todas as branches) e em `workflow_dispatch` (botão manual). Sem `pull_request`, para não rodar duas vezes a mesma mudança num repositório de uma pessoa só. `concurrency` cancela a rodada antiga da mesma branch quando chega outra; `timeout-minutes: 15`.
- Verified (2026-12-15, construção): as tags públicas `actions/checkout` v7 (7.0.1) e `actions/setup-node` v7 (7.2.0) existem; o fluxo usa `@v7` nas duas. A linha abaixo era a suposição antes dessa conferência.
- Assumption: `actions/checkout` e `actions/setup-node` na versão mais nova que as páginas oficiais mostram. Uma busca web apontou a versão 7 das duas, mas **não confirmei na página de releases**, e minha memória diria 4: por isso a primeira rodada confirma a versão (uma tag que não existe falha logo e a mensagem diz qual). O dono pode pedir as ações presas por hash de commit, que é mais seguro e menos prático.
- Note: a primeira vez que o dono enviar, vão juntos todos os commits locais que a `main` tem à frente da origem (17 hoje). Para enviar um arquivo em `.github/workflows/`, o token ou a chave usada precisa ter permissão de workflow, senão o GitHub recusa o envio.
- Open question (dono): Node 24 e só `push` servem? Quer também `next build` no fluxo (exigiria variáveis de teste)?
