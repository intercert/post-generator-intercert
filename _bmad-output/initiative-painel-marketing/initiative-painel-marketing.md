---
tracker_id: ""
type: initiative
title: "Painel de marketing com IA: do post ao Instagram"
okrs: ["OKR-1", "OKR-2", "OKR-3", "OKR-4"]
sources:
  - "_bmad-output/prd-painel-marketing/prd-painel-marketing.md"
  - "_bmad-output/decisoes-funcionalidades.md"
  - "_bmad-output/registro/diario.md"
companions:
  - "_bmad-output/arch-painel-marketing/arch-painel-marketing.md"
  - "_bmad-output/requisitos.html"
risk: high
---

<!-- Container contract: hold only the reconciled contract. Full PRD prose, journeys and architecture stay in sources and companions. -->

# Painel de marketing com IA: do post ao Instagram

## Description

O app gera posts com IA, mas o ciclo acaba aí: publicar e medir é manual. Esta iniciativa leva o dono do post gerado ao post no Instagram, agendado ou na hora, e depois aos números dele. A primeira entrega cobre E01, E02 e E03. As demais capacidades ficam registradas e entram quando a primeira estiver no ar.

## Outcome

O dono aprova um post gerado, publica ou agenda no Instagram pelo painel e vê os números dele, sem sair do painel.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 **Publicado pelo painel** | Posts publicados no Instagram pelo painel, sobre todos os posts postados no mês | 0% (a publicação é manual) | 50% | 80% | 95% | Contagem de publicações com sucesso contra itens do calendário em `postado`; leitura mensal | E02 |
| OKR-2 **Insights em dia** | Posts publicados com insights coletados em até 24 h | 0% (não há coleta) | 70% | 90% | 99% | Data da coleta contra data da publicação, por post; leitura semanal | E03 |
| OKR-3 **Do gerado ao ar** | Mediana do tempo entre `gerado` e `postado` | Não medido | até 24 h | até 2 h | até 15 min | Diferença entre as datas de mudança de status; leitura mensal | E02, E05 |
| OKR-4 **Custo registrado** | Chamadas de IA com provedor, modelo e custo estimado registrados | 0% | 80% | 95% | 100% | Registro por chamada contra chamadas feitas; leitura mensal | E04 |

## Capabilities

| ID | Capability / Workstream | Owning Children | OKRs Moved |
| --- | --- | --- | --- |
| CAP-1 **Criar post com IA** | Texto e arte com marca, calendário e formatos (existente) | E04 | OKR-4 |
| CAP-2 **Publicar no Instagram** | Conectar a conta, aprovar, publicar agora ou agendar | E01, E02 | OKR-1, OKR-3 |
| CAP-3 **Medir resultados** | Coletar e mostrar insights | E03 | OKR-2 |
| CAP-4 **Equipe de agentes** | Papéis de IA por etapa, com aprovação | E05 | OKR-3 |
| CAP-5 **Vender como serviço** | Várias empresas, marca própria, planos | E06, E07, E08 | a definir |
| CAP-6 **Acompanhar a conta e os posts** | Números da conta, público, todos os posts, reels e stories, relatórios | E09, E10, E14 | a definir |
| CAP-7 **Interagir e descobrir** | Menções, marcações, comentários, hashtags e outras contas | E11, E12 | a definir |
| CAP-8 **Nova interface** | Sistema visual e telas redesenhadas do painel | E15 | a definir |

## Invariants

- **INV-1 — Aprovação humana:** O painel shall publicar um post somente depois de uma pessoa aprovar esse post.
- **INV-2 — Segredos no servidor:** O painel shall guardar tokens do Instagram e chaves de IA somente no servidor, e nunca enviá-los ao navegador.
- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-4 — Falha visível:** IF uma publicação falha, THEN o painel shall manter o status do post como `gerado` e mostrar o motivo à pessoa.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.
- **INV-6 — Token vencido:** IF o token da conta Instagram vence ou é revogado, THEN o painel shall marcar a conta como desconectada e avisar a pessoa.

## Done when

- Um post aprovado aparece no Instagram, publicado pelo painel, e o item do calendário vira `postado` (OKR-1 Passável, INV-1, INV-4).
- Um post agendado é publicado sozinho na hora marcada, sem ação do dono (OKR-1, OKR-3).
- Cada post publicado mostra seus insights em até 24 h (OKR-2 Passável).
- Nenhuma resposta do painel ao navegador contém o token do Instagram (INV-2), provado por teste automático.
- `npm test`, `npm run typecheck` e `npm run lint` terminam com código 0.

## Boundaries

- Non-goal: stories, carrossel e reels (R-14, R-15, R-16) na primeira entrega (E01 a E03). Entram em `epic-publicar-mais-formatos` (E13) depois da publicação de imagem única provada.
- Non-goal: outras redes (R-18), white label (R-32), planos e cobrança (R-33).
- Non-goal: botão "Conectar com a Meta" por OAuth (R-31). Vem depois do token, em fatia própria.
- Touch point: gerador de posts e calendário (`app/page.tsx`, `lib/calendar.ts`) — a tela de resultado ganha "Aprovar e publicar"; owner: E02.
- Touch point: login e `proxy.ts` — uma rota pública assinada entra como exceção; owner: E02.
- Touch point: `lib/ai-clients.ts` e `lib/generate/` — ficam como estão; owner: E04.

## References

- prd — _bmad-output/prd-painel-marketing/prd-painel-marketing.md, seções Capabilities Matrix e Epic map
- architecture — _bmad-output/arch-painel-marketing/arch-painel-marketing.md (AD-1 a AD-8)
- decisions — _bmad-output/decisoes-funcionalidades.md
- record — _bmad-output/registro/diario.md, funcionalidades.md, plano-de-implementacao.md

## Notes

- Decision: 2026-12-16, o dono quer todas as informações e funcionalidades do Instagram que a API permitir, com mudanças drásticas no front-end. A conta tem mais de 4.500 seguidores, então os mínimos de 100 seguidores da Meta não limitam. Entram sete épicos: E09 visão geral da conta, E10 todos os posts, reels e stories, E15 nova interface, E14 relatórios, E11 interações, E12 descoberta e E13 publicar mais formatos (carrossel, reels e stories).
- Decision: 2026-12-16, os ids do plano de épicos 9 a 15 pulam E04 a E08 do PRD (IA por tarefa, agentes, empresas, white label, cobrança), que seguem guardados. O E15 vem antes na ordem da tabela porque o sistema visual libera as histórias de tela dos outros épicos; as histórias de coleta de dados não esperam por ele.
- Decision: 2026-12-16, a ordem proposta é: provar a publicação real (passo do dono), depois E09 e E10 (coleta), em paralelo E15 (Sally), depois as telas, E14, E11, E12 e E13. O PRD precisa de revisão do John para incluir CAP-6 a CAP-8.
- Open question: o dono quer metas (OKR) para CAP-6 a CAP-8? Hoje nenhuma. Dono.
- Open question: Winston (`arch-epic`) deve desenhar as tabelas novas de E09 e E10 antes de construir? Recomendado, em chat novo. Dono.
- Decision: 2026-12-16, os épicos E11 (interações), E12 (descoberta) e E13 (mais formatos) foram refinados e fatiados em quatro histórias cada, com os limites da Meta lidos na documentação oficial. As perguntas abertas ao dono estão nas Notes de cada épico.
- Decision: 2026-12-14, o dono pediu que agendar um post no Instagram pelo painel seja a prioridade. A ordem é conectar, publicar agora, agendar, insights.
- Decision: 2026-12-14, o dono escolheu começar guardando o token numa tela protegida do painel, nunca pelo chat. O login (OAuth) vem depois.
- Decision: 2026-12-14, o teste real com a Meta recusou o agendamento por API (erro 3). O painel guarda data e hora e um job publica na hora marcada.
- Source conflict: o PRD lista agendar, stories, carrossel e reels como "Depois". As decisões do dono de 2026-12-14 (R-14 a R-17) os marcam "Vai ter". Esta iniciativa traz só R-17 para a primeira entrega; R-14 a R-16 ficam para depois. O PRD precisa de revisão do John.
- Source conflict: o PRD assume página do Facebook e login do Instagram sem revisão; a arquitetura revisada usa o login do Facebook (Business Suite) com token de usuário de sistema.
- Assumption: o dono aprova o plano de fases do registro (E04 a E08 depois da primeira entrega). Sem resposta ainda.
- Open question: validade e renovação do token de usuário de sistema (Meta). Dono, com teste.
- Open question: o dono aprova adicionar `sharp` ao `package.json` (OQ-A3)? Precisa de resposta antes da história de publicar.
- Open question: como o VPS faz o deploy (de qual branch) e se há `cron` para o job (OQ-A4)? Dono.
- Parked: CAP-1, CAP-4, CAP-5 e OKR-4. E04 IA por tarefa e custo (R-19, R-20, R-21, R-22), E05 equipe de agentes (R-23 a R-27, R-36, R-37, R-41), E06 usuários e empresas (R-28 a R-31, R-35, R-38, R-39), E07 white label, E08 planos e cobrança. Entram depois da primeira entrega, com o gatilho do PRD.
- Parked: R-22 (erro em vez da foto do Unsplash) e R-42 (testes automáticos a cada mudança) seguem como histórias avulsas em `_bmad-output/backlog/`, independentes da primeira entrega.
