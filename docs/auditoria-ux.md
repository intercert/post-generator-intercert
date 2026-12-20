# Auditoria de experiência de uso: InterCert Studio

Data: 20/12/2026. Nenhum código foi alterado.

## 1. Veredito geral

O sistema é bonito, completo e respeita bem as duas regras do produto: quase nada acontece sem clique, e os textos avisam quando um número é estimativa ou exemplo. Cada tela, sozinha, é boa.

**O problema é a costura entre as telas. Hoje o fluxo não está "amarrado".** Há passagens em que o dono chega ao fim de uma tela e não tem para onde ir, ou chega na tela seguinte e precisa refazer o trabalho. E há três pontos que podem causar **erro de verdade**, não só incômodo:

1. Apagar um post ou remover o dia **não cancela** a publicação já agendada.
2. Agendar um post **não marca o Calendário**: ele continua como "a fazer".
3. As telas de resultados mostram **números inventados de exemplo, ligados de fábrica**.

Antes de usar o sistema como motor de vendas, eu resolveria a etapa 1 do plano (seção 5).

### Como verifiquei

- **Vi na tela:** o sistema compilado, rodando nesta máquina, fotografado em computador (1366 px, tema escuro e claro) e celular (375 px). Como não há banco nem chaves de IA, as respostas do servidor foram simuladas, e várias telas apareceram vazias ou com dados de exemplo.
- **Só li no código:** tudo o que depende de gerar, publicar, agendar, aprovar de fato e do Instagram.
- **Não consegui verificar:** geração real de texto e arte, a tela "Criar post" com um resultado pronto, publicação e agendamento reais, o link do cliente funcionando (só vi a tela de erro dele), leitor de tela, navegação completa por teclado e medição de contraste.

## 2. Mapa do fluxo atual (onde quebra)

`-->` passa adiante. `-X->` não há caminho ou o dado se perde.

```
Login --> Criar post (só avisa sobre a marca)
            -X->  não há roteiro de primeiro acesso

Identidade (marca)   -X->  salvou, e não há "próximo passo"
Ficha do negócio     -X->  salvou, e não há "próximo passo"
Instagram            -X->  conectou, e não há "próximo passo"

Pesquisa --> Criar post (só a ideia, sem dia)
         -X-> Estratégia / Funil / Roteiro

Estratégia --> Criar post (sem dia)      --> Pipeline
           -X-> Funil, Tráfego, Roteiro, Calendário

Campanha completa --> abrir Pesquisa / Estratégia / Roteiro
                  -X-> calendário; o resumo some ao recarregar

Funil --> Aprovações --> Pedidos (texto e arte)
Tráfego   -X-> nada (nem fica salvo)
Roteiros  -X-> nada (só copiar, baixar, excluir)
Pipelines -X-> "use o Calendário" (imagem e legenda não vão junto)

Pedidos --> Aprovações
Aprovações (texto) --> "Criar post" (gera tudo de novo, sem dia)
                   -X-> "Gerar a arte" (que fica em Pedidos)
Aprovações (arte)  -X-> nada: não há botão para agendar

Criar post SEM dia   -X->  não salva, não publica, não agenda
Criar post COM dia   --> publicar ou agendar (único lugar)
Calendário "Ver post"-X->  não tem publicar nem agendar
Agendar              -X->  o Calendário não fica sabendo

Posts "Criar variação" --> Criar post em branco
Insights --> próxima estratégia  -X->  só existe o botão do Analista para Pedidos,
                                       e ele não aparece com o exemplo ligado
```

## 3. Achados, por impacto

Esforço: **P** até meio dia, **M** 1 a 3 dias, **G** mais de 3 dias.

### 3.1 Graves (podem causar erro ou perder venda)

**A1. Apagar o post ou remover o dia não cancela o agendamento** (só no código)
- Onde: Calendário.
- O que acontece: o agendamento guarda uma cópia da legenda e da imagem (`lib/publishing/schedule.ts:64`). Remover o dia apaga o post e o dia, mas não toca no agendamento (`app/api/calendar/[date]/route.ts:18-19`). O botão "Apagar post" também não (`app/calendario/page.tsx:494-500`).
- Por que atrapalha: o dono acha que cancelou e o post **vai ao ar mesmo assim**. Sem o post, ele nem consegue chegar ao botão "Cancelar agendamento". "Gerar de novo" também não troca o que está agendado.
- Correção: ao apagar, remover ou gerar de novo um post agendado, avisar e cancelar o agendamento junto (ou bloquear até cancelar). Ter uma lista "Agendados" com botão de cancelar.
- Esforço: M.

**A2. Agendar não marca o Calendário** (só no código)
- O que acontece: só a publicação imediata muda a situação do dia, para "postado" (`lib/publishing/publication-repo.ts:69`). Agendar (`app/_home/PublishBlock.tsx:110`) e aprovar o plano de publicação (`lib/agents/decide.ts:131`) não marcam "agendado".
- Por que atrapalha: o post agendado continua "Gerado", conta como pendente, mostra a bolinha vermelha no menu e pode virar "Atrasado". O dono pode publicar de novo por fora.
- Correção: o servidor marca "agendado" ao agendar e volta para "gerado" ao cancelar ou falhar. Tirar os botões manuais "Marcar como agendado" e "Marcar como postado" do destaque (`app/calendario/page.tsx:515` e `527`), porque parecem que agendam de verdade e não agendam.
- Esforço: M.

**A3. O Calendário não leva à publicação** (só no código)
- O que acontece: a janela "Ver post" tem Apagar, Gerar de novo, Marcar como agendado, Marcar como postado e Baixar PNG. Não tem Publicar nem Agendar (`app/calendario/page.tsx:458-575`). Os botões do cartão levam ao Criar post **gerando outra arte** (`page.tsx:651`). O único caminho fica escondido em "Editar", que só pede um plano ao agente e manda para Aprovações (`page.tsx:326`).
- Por que atrapalha: é o passo mais importante do produto. O dono vê o post pronto e não consegue mandá-lo ao ar. "Gerar de novo" sobrescreve o que estava salvo, gasta IA e não pergunta nada.
- Correção: colocar "Publicar ou agendar" como botão principal em "Ver post" (abrindo o bloco que já existe no Criar post, sem gerar de novo). Pedir confirmação no "Gerar de novo".
- Esforço: M.

**A4. Post criado fora do Calendário não salva e não publica** (vi o aviso no código; a tela com resultado não vi)
- O que acontece: "Criar post com este tema" (Estratégia), "Criar post" (Pesquisa), "Abrir no Criar post" (Aprovações e Pedidos) e "Criar variação" (Posts) abrem o Criar post **sem dia**. Sem dia, nada é salvo (`app/page.tsx:223`) e não há publicar (`page.tsx:289`). O aviso só aparece depois de pagar a geração.
- Por que atrapalha: quase todo o planejamento termina em um post que se perde ao sair da tela.
- Correção: no Criar post, um campo "Para quando é este post?" já preenchido com o próximo dia livre; ao gerar, o dia é criado no Calendário pelo próprio clique do dono. Assim todo post fica salvo e publicável.
- Esforço: M.

**A5. Aprovar não leva ao próximo passo** (só no código)
- O que acontece: ao aprovar um texto, o botão oferece "Abrir no Criar post" (`app/aprovacoes/ItemDrawer.tsx:105`), que refaz texto e arte do zero. O botão "Gerar a arte" fica em outra tela, Pedidos (`app/pedidos/TaskCard.tsx:118`). Ao aprovar uma arte, não aparece botão nenhum, só "isso continua com você" (`ItemDrawer.tsx:99`, `lib/agents/decide.ts:238`).
- Por que atrapalha: beco sem saída bem no meio do funil de produção, e risco de pagar IA duas vezes.
- Correção: texto aprovado mostra "Gerar a arte"; arte aprovada mostra "Agendar publicação".
- Esforço: M.

**A6. Números de exemplo ligados de fábrica** (vi na tela)
- Onde: Visão geral, Posts, Stories, Público, Relatórios, Pipelines em caso de erro e a dica de "melhor horário" do Criar post.
- O que acontece: todo navegador novo começa no modo de exemplo (`lib/demo.ts:9`), mesmo com o Instagram conectado. A tela afirma em letras grandes "A conta cresceu 96 seguidores". Há só uma faixa pequena de aviso. O CSV de exemplo pode ser baixado. A dica de horário (`app/_home/BestTimeHint.tsx`) mostra o exemplo sem aviso algum.
- Por que atrapalha: fere a regra "nada é inventado". O dono pode decidir verba com número falso, ou mostrar a um cliente. Como o exemplo esconde a tela real, o Analista (`app/visao-geral/OverviewView.tsx:491`) também fica invisível.
- Correção: exemplo **desligado** por padrão; a tela vazia oferece "Ver um exemplo". Com exemplo ligado, faixa bem visível e sem exportação.
- Esforço: P.

### 3.2 Importantes (quebram a linha do fluxo)

**B1. Não existe um caminho de primeiro acesso** (vi na tela)
- O dono cai no "Criar post". O único aviso é sobre a identidade visual (`app/page.tsx:293`). Ficha do negócio e Instagram não são cobrados. As telas de Identidade, Ficha e Instagram não têm nenhum link de saída.
- Correção: um quadro "Comece por aqui" (1. Identidade, 2. Ficha, 3. Instagram, 4. Primeiro post), com o que já foi feito marcado, e um botão "Próximo passo" ao salvar cada um. Esforço: M.

**B2. Pesquisa, Estratégia e Funil não conversam** (só no código)
- A Pesquisa só vira post solto (`app/pesquisa/ResearchReport.tsx:145`). A Estratégia não usa a pesquisa; na Campanha completa, a pesquisa é feita, cobrada e **não é entregue** à estratégia nem ao roteiro (`app/campanha/campaign-store.ts:17-19`).
- Correção: botão "Montar estratégia com esta pesquisa" e passar o resumo dela adiante. Na Estratégia, botões "Planejar anúncio" (Tráfego já preenchido), "Fazer roteiro" e "Colocar no Calendário". Esforço: M.

**B3. Coisas pagas ou digitadas somem** (vi os avisos na tela e no código)
- Tráfego pago não é salvo: o plano some ao sair (`app/trafego/TrafficApp.tsx:52`).
- Artes da Estratégia e da Campanha somem ao recarregar (`app/estrategia/LayerArt.tsx:69`).
- O resumo da Campanha completa some ao recarregar (`app/campanha/CampaignApp.tsx:142`).
- Correção: salvar no banco, como já se faz com pesquisa e roteiro. Esforço: M.

**B4. Roteiros e Pipelines terminam em nada** (vi na tela)
- O Roteiro aberto só tem Copiar, Baixar e Excluir (`app/roteiros/ScriptBoard.tsx:70-78`): não vira data no Calendário.
- O Pipeline tem imagem e legenda prontas, mas diz "Para agendar, use o Calendário" (`app/pipelines/TextSteps.tsx:63`) e não leva nada junto. O dono baixa e não tem como subir de volta.
- Correção: "Colocar no Calendário" nos dois, levando imagem e legenda. Esforço: M.

**B5. Muitas portas de entrada para a mesma coisa** (vi na tela)
- Para "quero vender mais renovação" há: Criar post, Pedidos (com "Campanha de 4 posts"), Campanha completa, Estratégia, Funil e Pipelines. A Estratégia desenha um "funil de vendas" e existe outra tela chamada "Funil".
- Por que atrapalha: o dono não sabe por onde começar, e o resultado de um não aparece no outro.
- Correção: eleger uma linha principal (seção 4). Sugestão: Campanha completa vira a porta de "quero vender algo"; "Funil" e o funil da Estratégia se juntam numa tela só; Pipelines vira a aba "Acompanhamento" da estratégia. Esforço: G (decisão do dono primeiro).

**B6. A volta dos resultados para a próxima ação é fraca** (só no código)
- "Criar variação" de um post abre o Criar post **em branco** (`app/posts/PostsPanel.tsx:257`).
- Pipelines é o único lugar com "o que a IA percebeu", e os campos de gasto e venda ficam isolados.
- Correção: levar tema, formato e legenda na variação; botão "Usar na próxima estratégia" em Posts, Visão geral e Pipeline. Esforço: M.

**B7. Aprovações não avisa que há coisa esperando** (vi na tela e no código)
- A bolinha vermelha fica só no Calendário (`components/nav-items.tsx:11-20`, `components/Sidebar.tsx:80`). O menu recolhido mostra só ícones de grupo.
- Correção: contador em Aprovações, inclusive na barra do celular, com destaque quando o cliente pedir ajustes. Esforço: P.

**B8. O link do cliente só existe para trabalhos dos agentes** (só no código)
- Posts feitos no Criar post ou pelo Calendário não podem ser enviados ao cliente (`lib/agents/client-approval-view.ts:8`). A resposta do cliente só informa, e é preciso voltar às Aprovações para vê-la.
- Correção: "Enviar para o cliente" também em "Ver post"; aviso no menu quando ele responder. Esforço: M.

### 3.3 Ajustes de navegação, texto e aparência

**C1. Menu** (vi na tela). Aprovações está em "Planejar", mas é uma etapa de produção. "Identidade" e "Ficha do negócio" estão em "Criar", mas são cadastro. A tela inicial é "Criar post", não um resumo. Sugestão de grupos: **Começar** (Início, Identidade, Ficha, Instagram), **Planejar** (Pesquisa, Estratégia, Funil, Tráfego), **Produzir** (Criar post, Pedidos, Roteiros, Calendário, Aprovações), **Resultados**, **Agência**. Arquivo: `lib/nav.ts:23-46`. Esforço: P.

**C2. Nome no menu diferente do título** (vi na tela). "Identidade" abre "Identidade visual"; "Roteiros" abre "Roteiro de vídeo"; "Estratégia" abre "Estratégia comercial". O rótulo acima do título diz "Agência" em Pedidos e Funil (que no menu estão em Criar e Planejar), "Planejamento" no Calendário e "Planejar" nas outras; várias telas não têm. Esforço: P.

**C3. Cabeçalhos de três estilos** (vi na tela). Umas telas têm rótulo, título e subtítulo; outras têm uma frase grande como título (Posts, Relatórios, Aprovações); Equipe e Clientes começam por botões. Criar um cabeçalho único. Esforço: M.

**C4. Palavras diferentes para a mesma coisa** (vi na tela e no código). "Excluir", "Apagar" e "Remover"; "campanha" significa quatro coisas (Campanha completa, Campanha de 4 posts, campanha de anúncio, relatório de campanha); "agência" é o grupo do menu e também quem faz os pedidos; "Publicação", "Gerente de publicação" e "Plano de publicação". Esforço: P.

**C5. Confirmações de dois jeitos** (só no código). Umas usam a janela cinza do navegador (Calendário, Publicar, Instagram, Identidade), outras uma janela do próprio sistema (Estratégia, Pesquisa, Roteiros). Padronizar na do sistema. Esforço: P.

**C6. Nome do produto** (no código). A aba do navegador diz "Gerador de Posts Institucionais" nas telas principais (`app/layout.tsx:30`), mas o produto se chama InterCert Studio. Esforço: P.

**C7. Erros em inglês ou técnicos** (vi na tela). Endereço errado mostra "404 This page could not be found"; uma falha inesperada de tela mostra "This page couldn’t load" (não há `app/not-found.tsx` nem `app/error.tsx`). Com o banco fora, o Calendário e a Visão geral mostram ao dono nomes de variáveis como `DB_HOST` e `.env.local`. Esforço: P.

**C8. Textos longos demais** (vi na tela). A tela de Identidade abre com um parágrafo de sete linhas; no celular, o Criar post mostra 11 botões de datas antes do botão de gerar. Resumir e recolher. Esforço: P.

**C9. Opção que talvez não faça nada** (só no código, confirmar). "Trabalha sozinho quando algo acontece", marcada de fábrica em Aprovações, é gravada, mas não encontrei nada que a consulte antes de um agente trabalhar. Se não tiver efeito, tirar; se tiver, conferir com a regra "nada sem clique". Esforço: P.

**C10. "PDF em breve"** em todos os relatórios de exemplo (`app/relatorios/ReportsView.tsx:90`). Num produto de vendas, melhor esconder. Esforço: P.

### 3.4 Celular e temas (vi na tela)

- **Relatórios corta a tela no celular:** os cartões têm largura mínima de 420 px e passam 61 px para fora (`app/_painel/estilos.ts:144`). Trocar por `minmax(min(100%,420px),1fr)`. Esforço: P.
- Nas demais telas não houve rolagem lateral. A barra de baixo tem Criar post, Calendário, Aprovações e Posts, uma boa escolha.
- Temas claro e escuro estão coerentes. A página de aprovação do cliente apareceu sempre clara, o que é aceitável.

### 3.5 Acessibilidade básica

- Pontos bons: há "Pular para o conteúdo", rótulos nos campos, botões com nome e janelas que fecham com Esc.
- Caixas de marcar com 18 a 20 px (Aprovações, Campanha) são pequenas para o dedo. Ampliar a área de toque. P.
- Há textos cinza muito pequenos (11 a 13 px), sobretudo no tema escuro e nos rótulos em letra de máquina. Não medi o contraste. P.
- As setas de mês do Calendário têm 28 px. P.

## 4. Fluxo ideal proposto

```
1. PREPARAR (uma vez)    Identidade -> Ficha -> Instagram
2. PLANEJAR              "O que você quer vender?"
                         Pesquisa (opcional) -> Estratégia/Funil
3. COLOCAR NO CALENDÁRIO cada ação vira um dia: post, roteiro ou anúncio
4. PRODUZIR              texto -> arte (no mesmo cartão do dia)
5. APROVAR               dono e, se quiser, cliente
6. PUBLICAR              agendar ou publicar, no mesmo cartão
7. MEDIR                 números reais + o que a IA percebeu
8. REPETIR               "Usar isto na próxima estratégia" -> volta ao 2
```

Três regras para não sobrar ponta solta:

1. **O dia do Calendário é o centro.** Todo post tem um dia, e tudo (texto, arte, aprovação, agendamento, resultado) aparece nele.
2. **Toda tela termina com um botão de próximo passo**, que leva os dados preenchidos. O dono nunca redigita.
3. **A situação é uma só e automática:** A fazer, Gerado, Aprovado, Agendado, Publicado. O sistema muda, não o dono.

Tudo isso respeita as regras do produto: cada passagem é um clique do dono.

## 5. Plano em etapas

Dentro de cada etapa, os pacotes não tocam nos mesmos arquivos e podem ir para agentes separados. As etapas são em sequência. Cada pacote deve rodar `npm test`, `npm run typecheck` e `npm run lint`.

### Etapa 1: parar o que pode causar erro

| Pacote | Itens | Arquivos |
|---|---|---|
| 1A. Agendamento seguro | A1 (servidor), A2 | `lib/publishing/`, `app/api/publications/`, `app/api/calendar/[date]/`, `app/api/posts/[date]/`, `app/_home/PublishBlock.tsx` |
| 1B. Calendário que publica | A1 (avisos na tela), A3, botões manuais de A2 | `app/calendario/` |
| 1C. Números de verdade | A6, C10, celular dos Relatórios | `lib/demo.ts`, `lib/use-demo.ts`, `app/_home/BestTimeHint.tsx`, `components/painel/`, `app/_painel/estilos.ts`, telas de resultados (menos `PostsPanel.tsx`) |
| 1D. Casca | B7, C1, C6, C7 (telas de erro) | `lib/nav.ts`, menus em `components/`, `app/layout.tsx`, novos `app/error.tsx` e `app/not-found.tsx` |

O 1B pode reaproveitar o `PublishBlock` do 1A sem editá-lo. O `lib/demo.test.ts` e o `lib/nav.test.ts` precisam ser atualizados.

### Etapa 2: nenhum beco sem saída

| Pacote | Itens | Arquivos |
|---|---|---|
| 2A. Todo post tem um dia (fazer primeiro) | A4 | `app/page.tsx`, `app/_home/` (menos `PublishBlock` e `BestTimeHint`), `lib/agents/order-output.ts` |
| 2B. Aprovar leva adiante | A5, B8 (aviso) | `lib/agents/decide.ts`, `app/aprovacoes/`, `app/pedidos/` |
| 2C. Planejamento leva à produção | B2, B4 | `app/pesquisa/`, `app/estrategia/`, `app/campanha/`, `app/roteiros/`, `app/pipelines/`, `lib/campaign/` |
| 2D. Primeiro acesso | B1 | `app/marca/`, `app/negocio/`, `app/instagram/`, componente novo |
| 2E. Resultado vira ação | B6 | `app/posts/PostsPanel.tsx`, `app/visao-geral/` |

O quadro "Comece por aqui" (2D) deve ficar num componente próprio; incluí-lo na tela inicial é um ajuste final, depois do 2A.

### Etapa 3: guardar e simplificar

| Pacote | Itens | Observação |
|---|---|---|
| 3A. Salvar tráfego, artes e campanha | B3 | Precisa de migração do banco; um agente só |
| 3B. Unificar portas de entrada | B5 | Decidir com o dono antes |
| 3C. Padrão visual e de texto | C2 a C5, C8, C9, acessibilidade | Toca muitas telas: rodar **sozinho**, no fim |

## 6. O que confirmar com o sistema de verdade

Com banco e chaves, vale testar nesta ordem: (1) agendar um post, apagar o dia e ver se ele ainda é publicado; (2) se o Calendário muda ao agendar; (3) o caminho Estratégia, Criar post, sair e voltar; (4) aprovar um texto e uma arte; (5) o link do cliente de ponta a ponta.
