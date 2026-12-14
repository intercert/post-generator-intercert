# Plano de implementação

Proposta, **ainda sem aprovação do dono**. Segue o BMAD. Revisado quando o escopo muda; a versão anterior fica no histórico do git.

## Como cada fatia anda

| Passo | Quem | O que acontece | Quando o dono entra |
|---|---|---|---|
| 1 | Sofia | Cria a iniciativa e fatia os épicos em histórias pequenas, cada uma com critérios de aceite | Aprova o corte |
| 2 | Amelia (construção) | Escreve o plano da fatia: intenção, limites, casos de borda e verificação | Aprova o plano da fatia |
| 3 | Amelia | Implementa numa branch própria, a partir da `main`, com testes | |
| 4 | Amelia | Revisa a si mesma e roda `npm test`, `npm run typecheck`, `npm run lint` e `npm run build` | |
| 5 | Dono | Testa o que eu não consigo testar (banco real, IA real, Instagram real) | Confirma |
| 6 | Amelia | Commita, entra na `main` com avanço direto e registra no [diário](diario.md) e em [funcionalidades](funcionalidades.md) | Pede o `push` quando quiser |
| 7 | Retrospectiva | Ao fim de cada épico, revisa o que aconteceu contra o plano | |

**Regras:** uma branch por fatia, sempre da `main`, sem empilhar. Sem `push` sem o dono pedir. Sem instalar nada sem confirmar. Fatia com dependência de fora (Meta, hospedagem) para na hora e avisa.

## Fases

| Fase | Funcionalidades | Épicos | Depende de |
|---|---|---|---|
| **1. Publicar, agendar e medir** | R-02 a R-13, R-17, R-31 (só a conta do dono) | E01, E02, E03 | Onde o app roda; app e conta na Meta; teste de ponta a ponta com a Meta |
| **1, fatias rápidas** (independentes) | R-22 (erro em vez da foto do Unsplash), R-42 (testes automáticos a cada mudança) | E04, transversal | Nada de fora; R-42 funciona melhor com o repositório no GitHub |
| **2. Mais formatos, IA e custos** | R-14 a R-16, R-19, R-20, R-21, R-34, R-40 | E02+, E04 | Fase 1; revisão da fila (AD-5); modelo de várias imagens por post (carrossel) e decisão sobre vídeo (reels) |
| **3. Equipe de agentes** | R-23 a R-27, R-36, R-37, R-41 | E05, E03+ | Insights reais da Fase 1; custo registrado da Fase 2 |
| **4. Vender o produto** | R-28 a R-31 (clientes), R-35, R-38, R-39 | E06 | Troca de `currentWorkspaceId()` e do login; revisão do app na Meta e verificação da empresa (prazo da Meta) |
| **5. White label e cobrança** | R-32, R-33 | E07, E08 | Fase 4; marcados como "Depois" pelo dono |

## Caminho mais curto para agendar um post (prioridade do dono)

Ordem de construção, cada item uma fatia:

| Passo | O que | Por que nesta ordem |
|---|---|---|
| 0 | Teste real com a Meta: [script pronto](spike-meta/LEIA-ME.md), que o dono roda com o próprio token | Descobre cedo se a API se comporta como a documentação diz e se existe agendamento nativo; não precisa de deploy |
| 1 | Testar no VPS (HTTPS público), com uma branch de teste implantada pelo dono | O login do Instagram e a busca da imagem pela Meta exigem endereço público; localhost não serve |
| 2 | E01: login do Instagram, conta e token cifrado | Sem conta conectada nada publica |
| 3 | E02: aprovar e publicar agora (JPEG, URL pública assinada) | Prova o caminho inteiro com o menor risco |
| 4 | Agendar: data e hora, estado `agendada`, rotina que publica na hora | Reaproveita o passo 3; só acrescenta o horário e a rotina |
| 5 | E03: insights | Depois de já estar publicando |

Enquanto o passo 4 não existe, o fluxo atual continua valendo: baixar a imagem e agendar no painel da Meta.

## Primeiros passos propostos

1. Responder as perguntas pendentes no [diário](diario.md).
2. John refaz o recorte do PRD com as decisões; Winston revisa a arquitetura (AD-3 e AD-5, e carrossel e reels).
3. Sofia cria a iniciativa e fatia a Fase 1.
4. Em paralelo e sem esperar ninguém: R-22 e R-42, como duas fatias pequenas.

## Riscos de prazo que não são nossos

- **Meta:** revisão do app e verificação da empresa para contas de clientes (Fase 4). Quanto antes começar o processo, melhor.
- **Meta:** a API muda com frequência; um relato de fórum cita falhas de publicação em 2026. Por isso o passo 0 da Fase 1 é um teste real, com uma conta de teste, antes de construir.
