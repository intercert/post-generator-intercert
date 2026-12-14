# Roteiro do painel de marketing

Quadro vivo do projeto. Atualizado em 2026-12-14 (arquitetura), a cada etapa concluída. Aqui você vê o que já foi feito, o que está em andamento, o que vem depois e o que eu sugiro. Os detalhes de cada épico estão no [PRD](prd-painel-marketing/prd-painel-marketing.md).

**Para decidir o que entra:** abra [requisitos.html](requisitos.html), que tem o mapa do sistema e as funcionalidades uma a uma para você marcar.

**Registro de tudo o que acontece:** pasta [registro/](registro/LEIA-ME.md), com o diário, o estado de cada funcionalidade e o plano de implementação.

## Onde estamos

| Fase | Estado |
|---|---|
| 0. Reestruturar a base (S1 a S7) | **Concluída** e enviada à `origin/main` |
| 1. Requisitos do painel (John, PRD) | **Aprovada** (commit `b2f4e47`, branch `docs/prd-painel`) |
| 2. Arquitetura (Winston) | **Rascunho pronto, aguardando sua aprovação** (`arch-painel-marketing/`) |
| 3. Fatias e histórias (Sofia) | Depois da arquitetura |
| 4. Implementação, fatia por fatia | Depois do plano aprovado |

## Concluído: a base (commit `8aabac7`)

| Fatia | O que entregou |
|---|---|
| S1 | `lint` e `typecheck` utilizáveis; versão do Node declarada |
| S2 | Testes com Vitest nas funções puras de `lib/` |
| S3 | Um só sistema de erros nas rotas de API |
| S7 | Next, Prisma e `mariadb` atualizados; avisos de segurança caíram de 18 para 3 (só da CLI de desenvolvimento) |
| S4 | Um só leitor de erro das rotas no cliente |
| S5 | Tela inicial dividida (914 para 326 linhas) e pedido à API separado, com testes |
| S6 | Rota `/api/generate` dividida (787 para 127 linhas), com 33 testes de caracterização |

Hoje: 118 testes passam; `typecheck`, `lint` e `build` terminam com código 0.

## Em andamento: o painel

| Item | Estado |
|---|---|
| PRD do painel | Rascunho em `_bmad-output/prd-painel-marketing/`; 10 suposições marcadas para você corrigir |
| Pendências para você | Veja as perguntas OQ-2, OQ-3 e OQ-4 do PRD (conta do Instagram, revisão da Meta, BMAD nos agentes) |

## Épicos propostos

| Épico | O quê | Primeira entrega? | Estado |
|---|---|---|---|
| E01 | Conectar o Instagram | Sim | Aguarda arquitetura |
| E02 | Aprovar e publicar | Sim | Aguarda E01 |
| E03 | Insights das publicações | Sim | Aguarda E02 |
| E04 | IA por tarefa e custo (Claude, OpenAI, Gemini) | Depois | Aguarda |
| E05 | Equipe de agentes | Depois | Aguarda E03 e E04 |
| E06 | Usuários e empresas (multi-tenant) | Depois | Aguarda decisão de vender |
| E07 | White label | Depois | Aguarda E06 |
| E08 | Planos e cobrança | Depois | Aguarda E06 e E04 |

## O que eu sugiro além do PRD

Sugestões minhas, **nada disso está no PRD nem no escopo**. Estão por ordem de valor para este projeto. Você escolhe o que entra.

| # | Funcionalidade | Por que ajudaria |
|---|---|---|
| 1 | Fila de tarefas com nova tentativa | Gerar e publicar demora e falha às vezes; hoje a tela espera (por isso o `withKeepAlive`). Uma fila deixa o painel responder na hora |
| 2 | Aprovação com comentários e histórico | Dá substância ao INV-1: quem aprovou, quando, e o que pediu para mudar |
| 3 | Melhor horário de postar, a partir dos insights | Usa o que E03 coleta para sugerir o horário de cada post |
| 4 | Relatório mensal automático | O dono vê o resultado do mês sem abrir cada post |
| 5 | Banco de mídia e de versões da marca | Reaproveita fotos e logos entre posts, e volta para uma marca anterior |
| 6 | Papéis de usuário (administrador, editor, aprovador) | Necessário em E06 e já útil com mais de uma pessoa |
| 7 | Registro de auditoria | Quem fez o quê, em cada empresa; base para vender |
| 8 | Alertas (token perto de vencer, falha ao publicar, custo alto) | Reforça INV-4 e INV-6 sem a pessoa precisar olhar |
| 9 | Resposta a comentários com sugestão da IA, sempre com aprovação | Fecha o ciclo de relacionamento; só depois de E02 estar sólido |
| 10 | Observabilidade e CI | Hoje não há CI nem monitoramento; vira urgente quando houver clientes |

## Como acompanhar daqui para frente

- Este arquivo muda a cada etapa. Um resumo vem no chat ao fim de cada fase.
- Quando a Sofia fatiar os épicos, o quadro de tickets do BMAD passa a mostrar cada história e o estado dela, e este roteiro aponta para ele.
