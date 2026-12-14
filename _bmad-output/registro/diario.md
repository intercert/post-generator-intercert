# Diário do projeto

Só cresce. Cada entrada: data, o que foi feito, onde está e o que ficou pendente. Horas dos commits vêm do git.

## 2026-12-14

### Reestruturação da base

| Hora | O que | Onde |
|---|---|---|
| 13:18 | BMAD v7 instalado no projeto (agentes e habilidades de planejamento e construção) | commit `99d4bb4` |
| 13:18 | Contexto do agente registrado em `AGENTS.md`; especificação original arquivada | commit `c3dccf8` |
| 13:20 | S1: `lint` e `typecheck` utilizáveis; versão do Node declarada | commit `8876f8f` |
| 13:28 | S2: testes com Vitest nas funções puras de `lib/` | commit `c72b5e7` |
| 13:34 | S3: um só sistema de erros nas rotas de API | commit `e3e1522` |
| 13:40 | S7: Next, Prisma e `mariadb` atualizados; avisos de segurança de 18 para 3 (só da CLI de desenvolvimento) | commit `5113765` |
| 13:47 | S4: um só leitor de erro das rotas no cliente | commit `86b8f06` |
| 13:58 | S5: `app/page.tsx` dividido (914 para 326 linhas); HTML idêntico em 12 estados, comparado no navegador | commit `770e4ee` |
| 14:05 | S6, parte 1: 33 testes de caracterização da rota `/api/generate` | commit `1688880` |
| 14:34 | S6, parte 2: rota dividida em `lib/generate/` (787 para 127 linhas); snapshots intactos | commit `8aabac7` |
| depois | `main` local avançada até `8aabac7` e enviada ao `origin/main` (`46cf678..8aabac7`); 8 branches antigas apagadas | git |

Pendente da base: o dono precisa abrir o app com o banco real e gerar um post, para validar o driver novo do banco e a rota `generate`, que só rodaram com simulações. Os planos de cada fatia estão em `_bmad-output/plan-s*.md`.

### Visão do painel e requisitos

| Hora | O que | Onde |
|---|---|---|
| - | O dono descreveu por voz a visão: painel de marketing com Instagram (publicar e insights), geração de imagem e texto, equipe de agentes de IA, Claude, OpenAI e Gemini, e, em fase posterior, multi-tenant e white label | conversa |
| - | John escreveu o PRD do painel (modo rápido, suposições marcadas); o dono aprovou | [PRD](../prd-painel-marketing/prd-painel-marketing.md), commit `b2f4e47` |
| - | Roteiro vivo criado com feito, em andamento e sugestões | [roteiro](../roteiro.md), commit `b2f4e47` |
| - | Winston escreveu a arquitetura da primeira entrega (rascunho), com fatos da documentação da Meta. Três correções ao PRD: página do Facebook não é obrigatória com o login do Instagram; conta própria não precisa de revisão da Meta; um app usa um só tipo de login | [arquitetura](../arch-painel-marketing/arch-painel-marketing.md) |
| - | Página `requisitos.html` com o mapa do sistema e 42 funcionalidades para o dono marcar | [requisitos](../requisitos.html) |
| - | **Decisões do dono:** 37 "Vai ter", 5 "Depois" (R-01, R-18, R-20, R-32, R-33), 0 "Não vai ter" | [decisões](../decisoes-funcionalidades.md) |
| - | Efeitos identificados: o dono quer login do Instagram (OAuth) em vez de token colado, o que muda a AD-3; teto de gasto (R-21) depende do custo registrado (R-20, "Depois"); fila e agendamento (R-34, R-17) pedem revisão da AD-5; carrossel exige várias imagens por post; reels exigem vídeo; contas de clientes exigem revisão da Meta | [decisões](../decisoes-funcionalidades.md) |
| - | Respostas do dono por voz: a longo prazo, preferir o login pelo Instagram; token colado só como atalho para a conta do dono | conversa |
| - | Pedido do dono: um registro em pasta, como um log de tudo, para nada se perder. Criada esta pasta | `_bmad-output/registro/` |

### Decisões e prioridade (por voz, ainda em 2026-12-14)

- **R-01 descartado:** o dono quer só o login do Instagram, sem token colado. A arquitetura (AD-3) passa a prever só o login.
- **Prioridade:** o dono quer **agendar um post no Instagram pelo painel o mais rápido possível**. Se agendar direto ao gerar for difícil, aceita baixar a imagem e agendar pelo painel da Meta, como já é possível hoje. Se não for difícil, quer o agendamento no painel.
- Esse pedido antecipa R-17 (agendar) para o fim da Fase 1.

### Pendente com o dono

1. Onde o app roda em produção (servidor fixo, serverless ou outro)? Decide login do Instagram, fila e agendamento.
2. Já existe o app na Meta e uma conta profissional do Instagram?
3. Aprova a ordem das 4 fases e subir o custo de IA (R-20) para "Vai ter"?
4. Carrossel e reels: reels significa publicar um vídeo que o dono envia pronto?
5. Sobre o `sharp` (conversão de PNG para JPEG): pode entrar no `package.json`?
