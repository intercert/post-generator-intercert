---
title: "Painel de marketing com IA: do post ao Instagram"
template: prd
label: "Initiative PRD"
version: 1.5.0
status: draft
created: "2026-12-14"
updated: "2026-12-14"
sources:
  - "Fala do dono em chamada de voz, 2026-12-14 (visão do painel, multi-tenant e white label, recado sobre agentes e BMAD)"
  - "AGENTS.md"
  - "_bmad-output/brief-reestruturacao.md"
  - "prisma/schema.prisma, lib/db.ts, lib/auth.ts, proxy.ts, lib/ai-clients.ts, lib/calendar.ts"
---

# Painel de marketing com IA: do post ao Instagram

Este documento foi escrito em modo rápido, sem perguntas ao dono. Toda decisão minha está marcada com `[ASSUMPTION: ...]` para o dono corrigir. Leitores: o dono, Winston (arquitetura) e Sofia (fatias). Código verificado no commit `8aabac7`.

## Table of Contents

- [Problem and users](#problem-and-users)
- [OKRs](#okrs)
- [Scope and non-goals](#scope-and-non-goals)
- [Invariants](#invariants)
- [Shared nouns and seams](#shared-nouns-and-seams)
- [Journeys](#journeys)
- [Capabilities Matrix](#capabilities-matrix)
- [Epic map](#epic-map)
- [Deferred decisions and risks](#deferred-decisions-and-risks)

## Problem and users

**O problema.** O app gera um post (texto e arte) com a marca da empresa, a partir de um calendário de datas. O ciclo acaba aí. A publicação e a medição ficam fora do app: os status `agendado` e `postado` do calendário são marcados à mão, e `agendado` quer dizer "programado em outra ferramenta, como o Meta Business Suite" (`lib/calendar.ts`). O dono não vê o que funcionou e repete trabalho manual a cada post.

**O que será.** Um painel de marketing que cobre o ciclo inteiro: planejar, criar com IA, publicar no Instagram e medir os resultados. Uma equipe de agentes de IA, como uma agência, cuida das etapas, e o dono aprova nos pontos que importam. Texto e imagem podem usar Claude, OpenAI ou Gemini.

**Por que agora.** A base foi reestruturada (S1 a S7, testes e módulos pequenos) e o dono quer vender o produto a outras empresas depois.

**Quem usa.**

| Usuário | Quando | O que faz |
|---|---|---|
| O dono (Intercert) `[ASSUMPTION: a Intercert é a primeira empresa e o primeiro usuário]` | Hoje | Planeja datas, gera, aprova e publica; quer saber o que deu certo |
| Empresas, agências e pessoas clientes | Futuro (E06 a E08) | Usam o painel com a própria marca e o próprio Instagram, sem ver os outros clientes |

**Não usam:** o público final das redes sociais; quem só quer uma ferramenta avulsa de design.

## OKRs

As metas abaixo são **propostas minhas** para o dono reagir. Nenhuma foi confirmada. `[ASSUMPTION: todas as faixas e prazos de leitura]`

**Objetivo 1: o ciclo planejar, publicar e medir acontece dentro do painel.**

| ID | Medida | Hoje | Passável (piso para entregar) | Bom (meta desta entrega) | Excelente (longo prazo) | Como a produção mede e quando | Épicos |
|---|---|---|---|---|---|---|---|
| OKR-1 **Publicado pelo painel** | Posts publicados no Instagram pelo painel, sobre todos os posts postados no mês | 0% (a publicação é manual) | 50% | 80% | 95% | Contagem de publicações com sucesso contra itens do calendário em `postado`; leitura mensal | E01, E02 |
| OKR-2 **Insights em dia** | Posts publicados com insights coletados em até 24 h | 0% (não há coleta) | 70% | 90% | 99% | Data da coleta contra data da publicação, por post; leitura semanal | E03 |
| OKR-3 **Do gerado ao ar** | Mediana do tempo entre `gerado` e `postado` | Não medido | até 24 h | até 2 h | até 15 min | Diferença entre as datas de mudança de status; leitura mensal | E02, E05 |

**Objetivo 2: o custo de IA fica visível e sob controle.**

| ID | Medida | Hoje | Passável | Bom | Excelente | Como a produção mede e quando | Épicos |
|---|---|---|---|---|---|---|---|
| OKR-4 **Custo registrado** | Chamadas de IA com provedor, modelo e custo estimado registrados | 0% | 80% | 95% | 100% | Registro por chamada contra chamadas feitas; leitura mensal | E04 |

**Contramedidas** (mantêm as metas honestas):

- **CM-1** (guarda OKR-1): posts corrigidos ou apagados depois de publicados, no máximo 5% dos publicados no mês.
- **CM-2** (guarda OKR-2): falhas de coleta ou de publicação sem aviso na tela, zero.

## Scope and non-goals

**Agora (primeira entrega: E01, E02 e E03).**

- Conectar uma conta Instagram do dono.
- Publicar no feed uma imagem com legenda, depois de o dono aprovar.
- Ler e mostrar os insights dos posts publicados.

**Depois, com o gatilho que traz cada item:**

| Item | Gatilho |
|---|---|
| Escolha de provedor de IA por tarefa e custo por chamada (E04) | Primeira entrega no ar |
| Equipe de agentes (E05) | Insights reais para os agentes aprenderem |
| Stories, carrossel e reels | Publicação de imagem única estável |
| Outras redes (Facebook, LinkedIn) | Pedido de um cliente |
| Usuários e empresas (E06) | Decisão de vender |
| White label (E07) e planos e cobrança (E08) | Primeiro cliente externo definido |

**Nunca:**

- Publicar sem a aprovação de uma pessoa `[ASSUMPTION: aprovação humana sempre; o dono pode afrouxar por post no futuro, mas o padrão não muda]`.
- Usar API não oficial, raspagem ou automação de curtidas, comentários e mensagens em massa.
- Guardar a senha do Instagram da pessoa.

**O que já existe e muda**

| | Itens |
|---|---|
| Fica como está | Gerador de posts, marca aprendida, calendário, formatos por rede, fallback entre provedores de texto, login atual |
| Muda | Status `agendado` e `postado` passam a ter origem automática; a tela de resultado ganha "Aprovar e publicar" |
| Entra | Conta Instagram, fila de aprovação, publicação, insights, registro de custo |
| Não pode mudar | O formato do JSON de `/api/generate` e `/api/og` até o fim da primeira entrega; os 118 testes continuam verdes |

**Peso do mapa.** Oito épicos é muito para uma pessoa. Proponho entregar só E01 a E03 e esperar o uso real antes de E04 em diante. Pode esperar sem prejuízo: E05 (agentes), E07 e E08. A decisão é do dono.

## Invariants

- **INV-1 — Aprovação humana:** O painel shall publicar um post somente depois de uma pessoa aprovar esse post.
- **INV-2 — Segredos no servidor:** O painel shall guardar tokens do Instagram e chaves de IA somente no servidor, e nunca enviá-los ao navegador.
- **INV-3 — Uma empresa por pedido:** O painel shall ler e gravar os dados de uma só empresa (`workspaceId`) em cada pedido.
- **INV-4 — Falha visível:** IF uma publicação falha, THEN o painel shall manter o status do post como `gerado` e mostrar o motivo à pessoa.
- **INV-5 — Login em tudo:** O painel shall exigir login em toda página e rota, exceto `/login` e `/api/login`.
- **INV-6 — Token vencido:** IF o token da conta Instagram vence ou é revogado, THEN o painel shall marcar a conta como desconectada e avisar a pessoa.

## Shared nouns and seams

| Substantivo | O que é | Estados principais | Onde fica o registro |
|---|---|---|---|
| Empresa (`Workspace`) | Dona dos dados | Única hoje (`default`) | Banco, tabela `Workspace` |
| Marca (`Brand`) | Identidade aprendida de posts de exemplo | Configurada ou padrão | Banco |
| Item do calendário (`CalendarEntry`) | Um post planejado numa data (1 ou 2 por dia) | `pendente`, `gerado`, `agendado`, `postado` | Banco |
| Post (`Post`) | Arte final e prompts de um item | Gerado, editado | Banco (imagem em `LongBlob`) |
| Conta Instagram | Perfil conectado e seu token | Conectada, perto de vencer, vencida, revogada | **Novo**, banco `[ASSUMPTION: tabela nova com token cifrado]` |
| Publicação | Pedido de publicar um post | Rascunho, aprovada, publicando, publicada, falhou | **Novo**, banco |
| Insight | Números de um post publicado | Coletado em uma data | **Novo**, banco |
| Provedor de IA | Claude, OpenAI ou Gemini | Configurado (chave no ambiente) ou não | Ambiente do servidor |
| Agente | Papel de IA com uma etapa do ciclo | Definido em E05 | **Futuro** |

**Costuras** (o que está fora deste trabalho):

| Sistema | O que atravessa | Dono do outro lado |
|---|---|---|
| API do Instagram e do Facebook (Meta) | Publicar imagem e legenda; ler insights; renovar token | Meta |
| APIs de IA (OpenAI, Gemini, Anthropic) | Prompts, texto e imagens | Cada provedor |
| Banco MySQL/MariaDB | Todos os registros | O dono |
| Hospedagem e proxy | Respostas lentas (já tratadas com `withKeepAlive`) | O dono `[ASSUMPTION: deploy e CI ainda não descritos; ver OQ-7]` |

```mermaid
flowchart LR
  Dono[Dono no painel] --> App[Painel Next.js]
  App --> DB[(MySQL)]
  App --> IA[Claude, OpenAI, Gemini]
  App --> Meta[API do Instagram, Meta]
  Meta -->|insights| App
```

## Journeys

**UJ-1 — Da data ao ar.** O dono abre o calendário, escolhe uma data, gera o post, revisa a arte, aprova e o painel publica no Instagram. O status do item vira `postado` sozinho.

```mermaid
flowchart TD
  A[Calendário: data escolhida] -->|existente| B[Gerar post]
  B -->|existente| C[Revisar arte e legenda]
  C -->|E02| D[Aprovar e publicar]
  D -->|E01 e E02| E[Post no Instagram]
  E -->|E02| F[Item do calendário vira postado]
  E -->|E03| G[Insights coletados]
```

**UJ-2 — O que deu certo.** O dono abre o painel e vê, por post, os números coletados. Compara posts e decide o próximo tema. (E03, depois E05 para os agentes sugerirem pautas.)

**UJ-3 — Cliente com a própria marca (futuro).** A pessoa de uma empresa cliente entra com o próprio login, no endereço e com a marca do produto dela, conecta o Instagram dela e não vê dados de outra empresa. (E06 e E07.)

## Capabilities Matrix

| ID | Capacidade | Épicos | OKRs |
|---|---|---|---|
| CAP-1 **Criar post com IA** (existente) | Texto e arte com marca, calendário e formatos | E04 | OKR-4 |
| CAP-2 **Publicar no Instagram** | Conectar a conta, aprovar e publicar | E01, E02 | OKR-1, OKR-3 |
| CAP-3 **Medir resultados** | Coletar e mostrar insights | E03 | OKR-2 |
| CAP-4 **Equipe de agentes** | Papéis de IA por etapa, com aprovação | E05 | OKR-3 |
| CAP-5 **Vender como serviço** | Várias empresas, marca própria, planos | E06, E07, E08 | (a definir) |

## Epic map

Primeiro a tomar: **E01**, porque tudo depende da conta conectada e a revisão da Meta pode demorar (ver OQ-2). O dono diz qual épico o preocupa mais; a minha suposição é E05, pelo tamanho. `[ASSUMPTION]`

### E01: Conectar o Instagram

- **Capacidade:** CAP-2.
- **Entrega:** o dono liga a conta do Instagram ao painel e vê se ela está conectada.
- **Fica pronto quando:** a tela mostra o perfil conectado e o aviso de token perto de vencer.
- **OKRs:** OKR-1 (base).
- **Precisa de:** nenhum outro épico.
- **Saved for this epic:** nenhum detalhe ainda.

### E02: Aprovar e publicar

- **Capacidade:** CAP-2.
- **Entrega:** o dono aprova um post gerado e o painel publica no feed.
- **Fica pronto quando:** um post aprovado aparece no Instagram e o item do calendário vira `postado`.
- **OKRs:** OKR-1, OKR-3.
- **Precisa de:** E01.
- **Saved for this epic:** a imagem hoje fica no banco; a Meta pode exigir uma URL pública para a imagem (ver OQ-1).

### E03: Insights das publicações

- **Capacidade:** CAP-3.
- **Entrega:** o painel coleta e mostra os números de cada post publicado.
- **Fica pronto quando:** cada post publicado mostra seus insights em até 24 h.
- **OKRs:** OKR-2.
- **Precisa de:** E02.
- **Saved for this epic:** nenhum detalhe ainda.

### E04: IA por tarefa e custo

- **Capacidade:** CAP-1.
- **Entrega:** o dono escolhe Claude, OpenAI ou Gemini por tarefa, e o painel registra o custo de cada chamada.
- **Fica pronto quando:** cada chamada de IA deixa provedor, modelo e custo estimado registrados.
- **OKRs:** OKR-4.
- **Precisa de:** nenhum outro épico.
- **Saved for this epic:** o texto já usa os três provedores com fallback; a imagem usa só OpenAI e Gemini, porque o Claude não gera imagem. A imagem de fallback do Unsplash espera a decisão do dono (OQ-5).

### E05: Equipe de agentes

- **Capacidade:** CAP-4.
- **Entrega:** papéis de IA (por exemplo pauta, texto, arte, revisão e análise) que cuidam das etapas, com aprovação humana nos pontos de INV-1.
- **Fica pronto quando:** um agente sugere uma pauta a partir dos insights e o dono aprova ou recusa.
- **OKRs:** OKR-3.
- **Precisa de:** E03 e E04.
- **Saved for this epic:** o dono disse por voz: "mantenham os que já existem, depois a gente vê a nomenclatura para cada um deles". `[ASSUMPTION: "os que já existem" são os papéis e provedores de IA que o app já tem; os nomes dos agentes ficam para depois. Confirmar.]` Ele também quer orquestrar tudo com o BMAD (ver OQ-4).

### E06: Usuários e empresas (multi-tenant)

- **Capacidade:** CAP-5.
- **Entrega:** várias empresas e várias pessoas no mesmo painel, cada uma só com os próprios dados.
- **Fica pronto quando:** duas empresas de teste usam o painel ao mesmo tempo e nenhuma enxerga os dados da outra.
- **OKRs:** a definir.
- **Precisa de:** primeira entrega no ar.
- **Saved for this epic:** o banco já guarda `workspaceId` em todas as tabelas. Dois pontos pedem troca: `currentWorkspaceId()` em `lib/db.ts` devolve a empresa `default` e guarda o valor em memória do processo, e o login em `lib/auth.ts` usa um e-mail e uma senha únicos do ambiente.

### E07: White label

- **Capacidade:** CAP-5.
- **Entrega:** cada cliente usa o painel com seu domínio, nome e identidade visual.
- **Fica pronto quando:** um cliente de teste acessa por um endereço próprio e não vê a marca do produto original.
- **OKRs:** a definir.
- **Precisa de:** E06.
- **Saved for this epic:** nenhum detalhe ainda.

### E08: Planos e cobrança

- **Capacidade:** CAP-5.
- **Entrega:** planos, limites de uso de IA por cliente e cobrança.
- **Fica pronto quando:** um cliente de teste assina um plano e o painel limita o uso ao que o plano permite.
- **OKRs:** a definir.
- **Precisa de:** E06 e E04.
- **Saved for this epic:** nenhum detalhe ainda.

## Deferred decisions and risks

| ID | Decisão ou pergunta | Quem decide | Quando |
|---|---|---|---|
| OQ-1 **Imagem pública** | A Meta busca a imagem por uma URL pública? `[ASSUMPTION: sim; confirmar na documentação da Meta]` Se sim, onde hospedar (armazenamento de arquivos ou rota assinada) | Winston, em E02 | Antes de E02 |
| OQ-2 **Revisão do app na Meta** | Com só o dono usando, o app pode ficar em modo de desenvolvimento, sem revisão? `[ASSUMPTION: sim; confirmar na documentação da Meta]` A revisão vira exigência quando outras empresas conectarem as contas | Dono, com Winston | Antes de E01 |
| OQ-3 **Tipo de conta** | O Instagram do dono é Business ou Creator, ligado a uma página do Facebook? | Dono | Antes de E01 |
| OQ-4 **BMAD nos agentes** | A orquestração dos agentes do produto também usa o BMAD, ou o BMAD fica só na construção do produto? | Dono | Antes de E05 |
| OQ-5 **Fallback do Unsplash** | Se as IAs de imagem falham, usar uma foto padrão ou mostrar erro? | Dono | Antes de E04 |
| OQ-6 **Iniciativa** | Não há iniciativa ativa no BMAD; Sofia cria uma ao fatiar | Sofia | Ao fatiar |
| OQ-7 **Hospedagem e CI** | Onde roda o app, como é o deploy, e se haverá CI antes de ligar a publicação automática | Dono | Antes de E02 |
| OQ-8 **Primeiro cliente externo** | Quem é, quanto paga e o que espera de white label | Dono | Antes de E07 |

**Riscos do conjunto**

| Risco | O que se faz |
|---|---|
| A Meta atrasa ou muda regras e permissões | Começar pela conta do dono; manter a publicação atrás de uma interface própria para trocar de rota depois |
| O token do Instagram vence | Renovar antes do vencimento e avisar a pessoa (INV-6) |
| Publicar com erro de marca ou de texto | Aprovação humana sempre (INV-1); CM-1 acompanha |
| Custo de IA sobe sem aviso | Registrar cada chamada (OKR-4) e propor um teto ao dono em E04 |
| Imagens crescem no banco (`LongBlob`) | Revisar o armazenamento em OQ-1 antes de E02 |
| Multi-tenant tarde demais custa caro | INV-3 vale desde já; novas tabelas nascem com `workspaceId` |
| Configurar a Meta exige ações que só o dono pode fazer | Marcar OQ-2 e OQ-3 como portões antes de E01 |
