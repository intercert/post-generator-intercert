---
name: Painel de marketing Intercert
status: draft
sources:
  - ../../../initiative-painel-marketing.md
  - ../epic-nova-interface.md
  - ../../epic-visao-geral-da-conta/epic-visao-geral-da-conta.md
  - ../../epic-todos-os-posts-e-stories/epic-todos-os-posts-e-stories.md
  - DESIGN.md
updated: 2026-12-16
---

# Painel de marketing Intercert — Experience Spine

## Foundation

Aplicação web em Next.js 16 com Tailwind 4, uso principal em computador, com leitura confortável no celular. Uma pessoa por vez por empresa; o login é único hoje e vira sessão com empresa no E06 do PRD. O visual está em [DESIGN.md](DESIGN.md). A direção foi escolhida pelo dono em 2026-12-16: centro de comando como base, uma frase de relatório no topo de cada tela e grade de posts nas telas de conteúdo.

Postura do sistema: não existe biblioteca de componentes de terceiros. Os componentes crescem a partir das telas reais, e as telas atuais (`app/page.tsx`, `calendario`, `marca`, `insights`, `instagram`) migram para este sistema. As cores vêm da identidade da empresa (`useBrand`), o que prepara o white label sem entregá-lo.

## Information Architecture

O menu lateral tem três grupos. Cada necessidade das histórias de E09, E10 e E14 e das telas de hoje cai em uma tela.

| Grupo | Tela | De onde se chega | Para que serve | Épico e requisitos |
|---|---|---|---|---|
| Instagram | Visão geral | Abertura do painel | Números da conta no período contra o anterior, melhor horário e posts que mais alcançaram | E09-REQ-14, E09-REQ-16 |
| Instagram | Posts | Menu, "Ver todos os posts" | Todos os posts e reels da conta em grade, filtros, ordenar, detalhe e evolução | E10-REQ-12, 13, 15, 16 |
| Instagram | Stories | Menu | Stories coletados, com os números e a data de cada coleta | E10-REQ-14 |
| Instagram | Público | Menu | Idade, cidade, país, gênero e horários dos seguidores | E09-REQ-15 |
| Instagram | Relatórios | Menu | Comparar posts, formatos e períodos; melhores horários para publicar | E14 (épico fino) |
| Criar | Criar post | Menu, dia do calendário | Gerar o post, revisar, aprovar e publicar ou agendar | E02 (existente), E13 |
| Criar | Calendário | Menu | Datas, posts do mês e o que falta fazer | existente |
| Marca | Identidade | Menu | Marca aprendida de posts de exemplo; define as cores do painel | existente |
| Rodapé | Conta do Instagram | Estado no rodapé do menu | Conectar, conferir, desconectar e ver o estado do token | E01 (existente) |

Reservas no menu, só aparecem quando os épicos forem construídos: **Interações** (E11, menções, marcações e comentários) e **Descoberta** (E12, hashtags e outras contas), ambos no grupo Instagram. Publicar carrossel, reels e stories (E13) entra no **Criar post**, como novos formatos.

O menu mantém o que o atual já faz bem: o resumo do mês ("9 de 20 postados") e o aviso de posts pendentes no Calendário. O item "Insights" de hoje é absorvido por **Posts**.

Janelas por cima são no máximo uma de cada vez: um seletor de datas ou um menu de contexto, nunca uma sobre a outra. O detalhe de um post é uma coluna ao lado da grade, não uma janela.

→ Composição: [mockups/visao-geral.html](mockups/visao-geral.html), [mockups/posts.html](mockups/posts.html), [mockups/publico.html](mockups/publico.html), [mockups/criar-post.html](mockups/criar-post.html). Este arquivo vence em caso de conflito. Stories, Relatórios, Calendário, Identidade e a conexão do Instagram seguem o mesmo padrão e ainda não têm mockup próprio (veja Open questions).

## Voice and Tone

Português do Brasil, com acentos, direto e caloroso. Fala com a pessoa por "você" e fala em nome do painel, nunca em primeira pessoa.

- **Frase de abertura de cada tela de dados:** uma frase completa, no máximo duas linhas, com o fato mais importante e as palavras-chave em destaque. Exemplo: "A conta cresceu 96 seguidores nos últimos 30 dias, e os reels foram o que mais alcançou." A frase só afirma o que os números mostram. Se não há dado suficiente, diz isso.
- **Botões:** verbo primeiro, até quatro palavras, sem ponto: "Aprovar e agendar", "Atualizar agora", "Copiar legenda".
- **Erros:** dizem o que aconteceu e o que fazer, sem "Erro:" e sem texto técnico da Meta cru. A mensagem da Meta aparece em um detalhe que se abre, nunca o token.
- **Vazios:** convite, não desculpa. Título diz o que a tela vai mostrar, corpo diz quando aparece, botão faz acontecer.
- **Evitar:** "com sucesso", "por favor", exclamação em texto do sistema, "simplesmente", "clique aqui".
- **Números e datas:** `48,2 mil`, `4.612`, `12%`, `18/12/2026`, `19h`. Variação sempre com o período de comparação.

## Component Patterns

- **Cartão de número:** nome, valor, variação e tendência. Se a métrica veio vazia da Meta, o valor é "sem dado" em cinza e não entra na variação. Se o dia ainda pode mudar, ganha o chip "provisório".
- **Seletor de período:** 7, 30 e 90 dias, ou datas escolhidas. Trocar o período recarrega os cartões e os gráficos e atualiza a frase de abertura. O período escolhido persiste entre as telas Visão geral, Público e Posts.
- **Grade de posts:** miniaturas quadradas com tipo, origem e os números principais. Clicar seleciona e abre o detalhe ao lado. Filtros por tipo, origem e período, e ordenação por alcance, interações ou data, funcionam sobre o que já foi coletado, sem nova chamada à Meta.
- **Detalhe de post:** os números completos, e para reels o tempo médio assistido e a taxa de quem pula no início. Abaixo, a evolução a cada coleta com a data de cada ponto. Carrossel sem números próprios mostra "A Meta não entrega números deste carrossel".
- **Barras horizontais:** nome, barra proporcional e percentual, ordenadas do maior para o menor, no máximo as dez maiores com "ver mais".
- **Bloco de publicar:** dentro do Criar post. A ação principal é "Aprovar e publicar agora", a alternativa é data e hora com "Aprovar e agendar". Depois da ação, o bloco mostra o estado: Agendado, Publicado ou Falhou.

## State Patterns

| Estado | Como aparece |
|---|---|
| Carregando | Esqueleto cinza no formato do cartão ou da grade. Depois de 10 s, a frase "Ainda buscando. A Meta às vezes demora." |
| Vazio, conta conectada sem coleta | Título "Ainda não temos os números desta conta", corpo "A primeira coleta roda hoje à noite. Quer buscar agora?" e botão "Coletar agora" |
| Vazio, conta não conectada | Título "Conecte o Instagram para ver os números", botão "Conectar conta" que leva à conexão |
| Sem dado numa métrica | "sem dado" em cinza, com uma dica que explica (por exemplo "A Meta não devolveu este número") |
| Dado provisório | Chip "provisório" nos últimos 2 dias; some quando passa de 48 horas |
| Story com poucos espectadores | "Poucos espectadores para a Meta mostrar números" |
| Coleta falhou | Faixa no topo da tela com o motivo e "Tentar de novo". Os dados antigos continuam à vista com a data da última coleta |
| Conta vencida ou revogada | Faixa vermelha em toda tela do grupo Instagram: "O Instagram recusou o acesso. Reconecte a conta para voltar a ver os números." Os dados guardados continuam visíveis |
| Sem internet | Faixa "Sem conexão. Mostrando os últimos dados guardados." |
| Permissão | Se o token não tem a permissão de uma métrica, o cartão mostra "Falta permissão no token" e o detalhe diz qual |
| Publicação falhou | Chip "Falhou" com o motivo e "Tentar de novo"; o post não é marcado como postado (INV-4) |

## Interaction Primitives

- **Teclado:** todos os controles se alcançam por Tab, na ordem visual. Esc fecha o seletor de datas e a coluna de detalhe aberta por cima em tela pequena. Setas movem a seleção na grade de posts.
- **Foco visível:** anel de 3 px na cor da marca, sempre.
- **Atualizar:** o botão "Atualizar agora" troca o texto para "Atualizando…" e volta ao fim. Não bloqueia a tela.
- **Aprovar:** publicar e agendar nunca acontecem sem clique do dono no botão (INV-1). Depois de agendar, existe "Cancelar agendamento" até a hora marcada.
- **Seleção:** clicar em um post seleciona; clicar de novo no mesmo desmarca. A seleção persiste ao trocar filtros, se o post continua na lista.
- **Sem pegadinhas:** nada de animação decorativa; só transições curtas de seleção e carregamento.

## Accessibility Floor

Nenhum padrão formal (WCAG) foi pedido. O piso é legibilidade humana básica:

- Contraste medido nos pares de [DESIGN.md](DESIGN.md#colors): texto sobre fundo com no mínimo 4,6.
- Nada abaixo de 12 px.
- Estado nunca só por cor: toda seta de variação e todo chip têm texto ("▲ 12%", "Falhou").
- Gráficos têm texto alternativo com a conclusão ("alcance sobe de 30 para 48 mil") e a tabela de números em um detalhe que se abre.
- Foco visível e ordem de Tab lógica.

## Responsive & Platform

- **Largura de 1180 px ou mais:** menu de 232 px, quatro cartões por linha, grade de posts em 3 colunas com a coluna de detalhe ao lado.
- **De 900 a 1179 px:** menu de ícones com rótulo ao passar o mouse, dois cartões por linha, detalhe do post abaixo da grade.
- **Abaixo de 900 px:** menu vira faixa horizontal rolável no topo, cartões em duas colunas, grade em duas colunas, o detalhe do post abre em tela cheia com botão "Voltar".
- Só navegador; não há app instalável.

## Inspiration & Anti-patterns

Inspirações: ferramentas de análise de redes sociais (cartões de número e tendência) e relatórios editoriais (a frase de abertura). Contra: painéis de gráficos sem explicação.

Anti-patterns: uma tela só com tudo; mais de duas séries em um gráfico; mostrar zero onde a Meta não deu dado; variação sem dizer com o que compara; "Insights" como lugar onde tudo cabe; chamar o dono de "usuário".

## Key Flows

Protagonista: **Marina**, dona do marketing de uma empresa pequena, que cuida do Instagram da empresa e não é analista.

### Flow 1 — Segunda de manhã (Marina, 8h45, segunda-feira)

1. Marina abre o painel e cai na **Visão geral**. A frase diz "A conta cresceu 96 seguidores nos últimos 30 dias, e os reels foram o que mais alcançou."
2. Ela troca para "7 dias" e a frase e os cartões se atualizam, com a variação contra os 7 dias antes.
3. Clica no reel de maior alcance em "O que mais alcançou" e vai para **Posts** com aquele reel selecionado e o detalhe aberto.
4. No detalhe, vê que 38% pulam no início. Marina decide fazer o próximo vídeo com abertura mais forte. Clímax: ela entendeu o que funcionou sem ler nenhum gráfico.
5. Falha: se a conta estiver vencida, a faixa vermelha avisa no topo, os dados guardados continuam à vista e "Reconectar a conta" leva à conexão.

### Flow 2 — Publicar o post do dia (Marina, 14h, véspera de Natal)

1. No **Calendário**, o dia 24 aparece com "Natal" e o aviso de pendente. Marina clica nele.
2. Em **Criar post** (dia e tema já preenchidos), escolhe formato quadrado e clica "Gerar post".
3. Revisa a arte e a legenda, edita uma frase e confere "186 de 2.200 caracteres".
4. Escolhe 19h no seletor e clica "Aprovar e agendar". O bloco muda para "Agendado, 24/12 às 19:00. Cancelar".
5. Clímax: o item do calendário vira "agendado" e ela volta ao calendário sem medo de esquecer.
6. Falhas: a IA de imagem não responde → "A imagem do post não foi gerada", motivo, texto e "Tentar de novo", sem foto padrão (R-22); a Meta recusa na hora → chip "Falhou" com o motivo e o post continua não postado (INV-4).

### Flow 3 — Planejar o mês pelo público (Marina, sexta, 16h)

1. Em **Público**, a frase diz "Seu público tem 25 a 44 anos, mora em São Paulo e fica online entre 19h e 21h."
2. Ela confere o mapa de horários e vê que terça e quinta, às 19h, são os picos.
3. Vai ao **Calendário** e agenda os próximos posts para esses horários.
4. Falha: sem a primeira coleta da semana, a tela mostra o vazio com "Coletar agora" e a frase "Ainda não temos o público desta conta".

## Open questions

- Os mockups de Stories, Relatórios, Calendário, Identidade e conexão do Instagram não foram desenhados. Seguem o padrão das quatro telas prontas. Dono: pedir à Sally um `ux-epic` quando as histórias dessas telas forem detalhadas. Gatilho: antes da história 10.3 (Stories) e do refinamento do E14.
- A frase de abertura é gerada por regra ou por IA? Decisão de produto e de arquitetura (custo, E04). Por ora, o desenho assume regras simples com modelos de frase. Dono, com o John e o Winston.
- Nomes de menu: "Posts" absorve o "Insights" de hoje. O dono confirma?
- O modo escuro fica para depois. Dono: quer?
