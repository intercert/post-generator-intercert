# Plano: captura de contatos e rastreio do que vende

## Objetivo

Responder, dentro do sistema: **qual post, anúncio ou funil trouxe cada contato, e quanto virou venda.**

Hoje o lead é cadastrado à mão (`lib/leads/`) e os resultados mostram só alcance e interações (`PostInsight`, `MediaInsight`).

## Uma limitação que muda o desenho

Link em legenda do Instagram **não é clicável**. O link rastreado funciona em:

| Onde | Como |
| --- | --- |
| Bio do perfil | Uma página fixa com os assuntos recentes. O clique em cada um diz qual post interessou. |
| Story | Figurinha de link, colocada à mão no aplicativo. |
| Anúncio | O endereço de destino é o link rastreado. |
| WhatsApp, e-mail, site | Link normal. |

No feed, a legenda chama para a bio. O número de cada post vindo da bio é o do assunto escolhido na página, e não uma certeza de que a pessoa viu aquele post. A tela deve dizer isso.

## O que construir

### Fase 1: capturar

1. Tabela `TrackedLink`: empresa, código curto, destino (formulário ou WhatsApp), origem (post por data e posição, peça de funil, anúncio, story, avulso) e título.
2. Endereço público `/c/<código>`: registra o clique e mostra o formulário ou abre o WhatsApp com uma mensagem pronta que leva o código.
3. Formulário: nome, WhatsApp ou e-mail e aceite de contato (LGPD), com a data do aceite.
4. O envio cria o `Lead` com `linkId`. A origem vem do link, nunca do que o visitante digitar.
5. Proteção das rotas públicas: exceção explícita no `proxy.ts`, limite por IP, campo-isca contra robô, tamanhos de `LEAD_LIMITS` e resposta igual para código inexistente.
6. O sino avisa quando chega contato novo.

### Fase 2: mostrar o que vende

1. Em Resultados, por publicação: cliques, contatos, vendas e valor.
2. Página da bio por empresa, montada com os links ativos.
3. O Estrategista passa a receber "o que trouxe contato e venda" junto do histórico do Instagram que já lê.

### Depois

Comentários e Direct com resposta sugerida (depende de novas permissões da Meta), lembrete de retorno ao lead, envio do contato para o `crm.intercert.com.br` e criação de anúncio a partir de um post.

## Critérios de pronto

- Um clique em `/c/<código>` aparece no post certo.
- Um formulário enviado vira lead com a origem certa, na empresa certa.
- Lead marcado como "Fechou" soma no valor daquele post.
- Sem dado aparece como "Sem dado", nunca zero.
- Testes sem banco e sem rede para: criar o link, registrar o clique, validar o formulário e somar os resultados.

## O que precisa da sua decisão

1. Destino principal: **formulário** ou **direto para o WhatsApp**? No direto, o sistema conta o clique, mas não sabe quem chamou: o contato continua sendo cadastrado à mão.
2. Qual número de WhatsApp recebe, por empresa?
3. O endereço atual (`postgenerator.intercert.com.br`) serve para o público, ou você quer um mais curto?
4. Texto do aceite de contato e endereço da política de privacidade.
