# Qual IA usar em cada tarefa

Levantamento de 21/12/2026. Dólar: **R$ 5,6759** (PTAX de venda de 21/12/2026, Banco Central).
Preços e datas são **fatos** das páginas oficiais (links no fim). Opiniões sobre qualidade são **julgamento meu**: não rodei testes comparando as respostas.

## Recomendação (só com a chave do Gemini, que é o que há hoje)

1. **Escrita que o cliente vê** (texto do post, roteiro, pauta, funil, estratégia, análise de marca): `gemini-3.8-flash`.
2. **Tarefas mecânicas** (conferir texto da arte, revisar marca, dividir pedido, explicar números, tráfego, organizar pesquisa): `gemini-3.5-flash-lite`.
3. **Imagem**: `gemini-nano-banana-3`, com `gemini-nano-banana-2.1` de reserva. O preço é o mesmo. Teste antes, porque o 3 saiu em 08/12.
4. **Antes de tudo**, corrigir a tabela de preços do sistema (`lib/ai/pricing.ts`). Ela mostra um gasto menor que o real.

Quanto custa por mês no cenário de exemplo, com os preços de 2027: **US$ 5,29 (R$ 30) como está**, **US$ 6,30 (R$ 36) no recomendado**.

## Problemas que pedem ação

| Gravidade | Problema |
|---|---|
| Alta, em 11 dias | Em 01/01/2027 o `gemini-3.8-flash` e o `3.6-flash` **dobram de preço** (de US$ 0,75/3,75 para 1,50/7,50 por milhão de tokens). Roteiro, análise de marca, pesquisa e leitura da arte usam esses modelos. |
| Alta | A tabela de preços está errada (ver abaixo) e o sistema **não soma os tokens de "pensamento"** do Gemini, que são cobrados. O teto de gasto deixa passar mais do que você definiu. |
| Alta, se adicionar chave da OpenAI | `dall-e-3` foi **desligado em 12/05/2026**. `gpt-4o` e `gpt-4o-mini` saem do ar em **14/01/2027**. O código ainda usa os três, e a tela Criar Post prefere a OpenAI. Não adicione a chave sem trocar os modelos. |
| Média | `gemini-3.7-flash` e `gemini-3.5-flash` já foram substituídos. O Google redireciona os pedidos para o `3.8-flash` e o `3.6-flash`. Funciona, mas o nome no código engana. |
| Média | `gemini-3.1-flash-lite` (reserva) será desligado em **07/05/2027**. |
| Média | `gemini-3.1-flash-image` (reserva da imagem) está marcado como obsoleto, sem data, e custa o dobro (US$ 0,067). |
| Baixa | `gemini-3-flash-preview` é modelo antigo. `gemini-flash-latest` muda de alvo sozinho, e não confirmei para onde aponta. |
| Atenção, se adicionar Claude | Várias rotas passam a escolher o Claude sozinhas. Os limites de resposta (1.500 a 1.800 tokens) incluem o "pensamento", então a resposta pode vir cortada. `claude-sonnet-5-5` existe, mas o atual é o `claude-sonnet-5-6`, pelo mesmo preço. |

## Cada tarefa: o que exige e o que usar

"Serve?" é julgamento meu.

| Tarefa | O que exige | Hoje (principal; reservas) | Serve? | Recomendado |
|---|---|---|---|---|
| Texto do post | criatividade, português, JSON | 3.5-flash-lite; 3.5-flash, 3.1-flash-lite | Razoável. É o produto principal no modelo mais simples | 3.8-flash |
| Imagem do post e arte com referências | visão, texto escrito certo na imagem | nano-banana-2.1; 3.1-flash-image | Sim. Trocar a reserva | nano-banana-3 |
| Leitura do texto da arte | visão, precisão | 3.5-flash; 3.5-flash-lite, 3.1-flash-lite | Sim, mas caro para a função | 3.5-flash-lite |
| Análise de marca | visão (até 12 imagens), JSON longo | 3.7-flash; flash-latest, 3-flash-preview, 3.1-flash-lite | Sim. Trocar os nomes antigos | 3.8-flash |
| Roteiro de vídeo | criatividade, JSON estrito, resposta longa | 3.7-flash; 3.5-flash, 3.5-flash-lite | Sim (já cai no 3.8) | 3.8-flash |
| Pauta do mês | criatividade, JSON | 3.5-flash-lite | Fraco para variar ideias | 3.8-flash |
| Funil (plano e peças) | planejamento, resposta longa | 3.5-flash-lite | Fraco | 3.8-flash |
| Estratégia comercial | raciocínio, resposta longa (8.000) | 3.5-flash-lite | Fraco. Se o plano é recusado, sai o modelo padrão | 3.8-flash |
| Revisão de marca | português, regras | 3.5-flash-lite | Sim | manter |
| Dividir pedido em posts | JSON curto | 3.5-flash-lite | Sim | manter |
| Análise de resultados | explicar números, JSON | 3.5-flash-lite | Sim | manter |
| Plano de tráfego | JSON estrito | 3.5-flash-lite | Sim | manter |
| Pesquisa: busca na web | busca, fontes | 3.5-flash; 3.5-flash-lite | Sim (cai no 3.6) | 3.8-flash |
| Pesquisa: organizar | JSON longo | 3.5-flash-lite | Sim | manter |

Os nomes acima levam o prefixo `gemini-`.

## Custo por execução (US$ / R$)

| Tarefa | Entrada / saída estimada (tokens) | Hoje, até 31/12 | Hoje, a partir de 01/01 | Recomendado, a partir de 01/01 |
|---|---|---|---|---|
| Texto do post | 2.900 / 600 | 0,0024 / 0,01 | 0,0024 / 0,01 | 0,0201 / 0,11 |
| Imagem com referências | 6.600 + 1 imagem | 0,046 / 0,26 | 0,046 / 0,26 | 0,046 / 0,26 |
| Leitura da arte | 1.300 / 200 | 0,0036 / 0,02 | 0,0072 / 0,04 | 0,0009 / 0,005 |
| Análise de marca | 16.000 / 3.000 | 0,031 / 0,17 | 0,062 / 0,35 | 0,062 / 0,35 |
| Roteiro | 3.300 / 3.000 | 0,021 / 0,12 | 0,043 / 0,24 | 0,043 / 0,24 |
| Pauta do mês | 2.000 / 2.000 | 0,0056 / 0,03 | 0,0056 / 0,03 | 0,029 / 0,17 |
| Funil (plano) | 2.500 / 4.000 | 0,011 / 0,06 | 0,011 / 0,06 | 0,049 / 0,28 |
| Peça do funil | 1.500 / 700 | 0,0022 / 0,01 | 0,0022 / 0,01 | 0,015 / 0,09 |
| Estratégia | 1.600 / 4.000 | 0,011 / 0,06 | 0,011 / 0,06 | 0,047 / 0,27 |
| Revisão de marca | 2.000 / 600 | 0,0021 / 0,01 | 0,0021 / 0,01 | 0,0021 / 0,01 |
| Dividir pedido | 900 / 600 | 0,0018 / 0,01 | 0,0018 / 0,01 | 0,0018 / 0,01 |
| Análise de resultados | 2.500 / 1.200 | 0,0037 / 0,02 | 0,0037 / 0,02 | 0,0037 / 0,02 |
| Plano de tráfego | 1.200 / 1.500 | 0,0041 / 0,02 | 0,0041 / 0,02 | 0,0041 / 0,02 |
| Pesquisa: busca | 300 / 2.500 | 0,015 / 0,09 | 0,031 / 0,17 | 0,031 / 0,17 |
| Pesquisa: organizar | 4.500 / 3.500 | 0,010 / 0,06 | 0,010 / 0,06 | 0,010 / 0,06 |

**Suposições.** São estimativas, não leitura da fatura.
- Cerca de 3,6 caracteres por token. Medi as instruções do post (9.900 caracteres, supondo uma ficha de empresa com 3.000 e um manual com 2.500), do roteiro (6.700), da estratégia (2.400), do tráfego (1.400) e da pesquisa. O resto é aproximação.
- A saída da tabela é só o texto. O custo soma o "pensamento": de 500 a 2.000 tokens nos modelos 3.8 e 3.6, e zero no flash-lite. Esse número é suposição minha.
- Imagem de 1K: US$ 0,0336 fixos, mais a entrada (1.120 tokens por imagem enviada, 5 imagens) e 300 tokens de texto.
- Busca na web: o Gemini dá 5.000 buscas grátis por mês e depois cobra US$ 14 por mil. No cenário abaixo sai de graça. Cada pesquisa faz poucas buscas.
- Sem contar repetições por erro ou resposta recusada.

## Total por mês (cenário de exemplo)

**Exemplo:** 2 empresas, cada uma com 30 posts, 15 roteiros e 4 pesquisas. Cada uma também com 1 análise de marca, 1 pauta, 30 revisões, 2 pedidos, 4 análises de resultados, 1 funil com 5 peças, 1 estratégia e 1 plano de tráfego.

| Cenário | O que muda | Até 31/12 (preços de 2026) | A partir de 01/01/2027 |
|---|---|---|---|
| Como está hoje | nada | US$ 4,25 / R$ 24 | US$ 5,29 / R$ 30 |
| Econômico | flash-lite em todo texto; arte por modelo pronto (sem referências), `gemini-3.1-flash-lite-image` | US$ 2,85 / R$ 16 | US$ 2,85 / R$ 16 |
| **Recomendado** | a tabela "Recomendado" | US$ 4,67 / R$ 27 | **US$ 6,30 / R$ 36** |
| Melhor qualidade | `gemini-4-neon` na escrita, `gemini-3-pro-image` na imagem | US$ 15,94 / R$ 90 | US$ 16,77 / R$ 95 |

- Os posts são a maior parte (cerca de US$ 4,00 no recomendado), dois terços disso em imagem.
- O econômico perde o estilo aprendido dos seus posts de exemplo e deve piorar os roteiros. Não recomendo para os roteiros.
- Como está hoje em 2027, o sistema registraria perto de **US$ 2,88** enquanto a conta seria perto de **US$ 5,29**.

**Vale testar:** o `gemini-helium`, lançado em 18/12, custa o mesmo que o 3.8-flash em 2027 (US$ 1,50/7,50). Ele "pensa" mais por padrão, o que pode aumentar a conta. Compare 10 roteiros antes de trocar.

## Erros na tabela de preços (`lib/ai/pricing.ts`)

Valores em US$ por milhão de tokens (entrada / saída).

| Modelo | No sistema | Oficial |
|---|---|---|
| gemini-3.5-flash-lite | 0,10 / 0,40 | **0,30 / 2,50** |
| gemini-3.1-flash-lite | 0,10 / 0,40 | **0,25 / 1,50** |
| gemini-3.5-flash (vai para o 3.6) | 0,30 / 2,50 | **0,75 / 3,75; em 2027 1,50 / 7,50** |
| gemini-3.7-flash (vai para o 3.8) | 0,30 / 2,50 | **0,75 / 3,75; em 2027 1,50 / 7,50** |
| gemini-3-flash-preview | 0,30 / 2,50 | **0,50 / 3,00** |
| claude-sonnet-5-5 | 3 / 15 | **2 / 10** |
| gemini-nano-banana-2.1 (por imagem) | 0,04 | 0,0336 + entrada e texto |
| gemini-3.1-flash-image (por imagem) | 0,04 | **0,067** |
| dall-e-3 | 0,04 | modelo desligado |
| gpt-4o-mini | 0,15 / 0,60 | correto |
| Buscas (Gemini / Claude / OpenAI) | 0,014 / 0,01 / 0,01 | correto (o Gemini tem cota grátis) |

## Opcional: adicionando Claude ou OpenAI

Não é necessário para funcionar. Vale se os textos do Gemini não agradarem (julgamento meu).

| Uso | Modelo | Preço oficial (entrada / saída) | Custo de 1 roteiro |
|---|---|---|---|
| Roteiro, estratégia, funil, análise de marca | `claude-sonnet-5-6` | 2 / 10 | US$ 0,074 / R$ 0,42 |
| Máxima qualidade nesses mesmos | `claude-opus-5-6` | 4 / 20 | US$ 0,147 / R$ 0,84 |
| Tarefas simples, muito barato | `claude-haiku-5-5` | 0,10 / 0,50 (até 100 mil tokens) | US$ 0,002 / R$ 0,01 |
| Alternativa de texto OpenAI | `gpt-6-luna` (simples), `gpt-6.2-sol` (escrita) | 0,10 / 0,50 e 2 / 10 | não calculado |
| Imagem OpenAI | `gpt-image-2` | US$ 0,006 / 0,053 / 0,211 por imagem (baixa, média, alta) | |

- Meu primeiro passo seria só o **Claude Sonnet 5.6 no roteiro**: 30 roteiros saem por cerca de US$ 2,20 (R$ 13), contra US$ 1,27 no Gemini.
- A API do Claude não tem plano grátis. A compra mínima é de US$ 5.
- Trocar exige mudar o código. Só colocar a chave não basta e pode mandar várias tarefas para o Claude sem você escolher.
- A OpenAI de imagem devolve o arquivo, não um endereço. O código atual espera um endereço.

## O que não confirmei

- Para onde `gemini-flash-latest` aponta.
- Preço atual do `gpt-4o` e preço por imagem dos `gpt-image-2.5` e `2.6`.
- Se os modelos novos (`gemini-helium`, `gemini-4-*`) funcionam com a forma de chamada que o código usa. É preciso testar.
- Quanto cada modelo "pensa" na prática e o tamanho real das fichas das suas empresas. O painel de custos do Google mostra o valor de verdade.
- Qualidade: nenhum teste comparativo foi feito.

## Fontes

- [Preços do Gemini](https://aistudio.google.com/docs/pricing)
- [Modelos obsoletos e desligados do Gemini](https://aistudio.google.com/docs/deprecations)
- [Modelos do Gemini](https://aistudio.google.com/docs/models)
- [Novidades do Gemini](https://aistudio.google.com/docs/changelog)
- [Pensamento (thinking) no Gemini](https://aistudio.google.com/docs/thinking)
- [Tokens por imagem no Gemini](https://aistudio.google.com/docs/media-resolution)
- [Preços do Claude](https://platform.claude.com/docs/en/about-claude/pricing)
- [Modelos do Claude](https://platform.claude.com/docs/en/models/overview)
- [Preços da OpenAI](https://developers.openai.com/api/docs/pricing)
- [Modelos desligados da OpenAI](https://developers.openai.com/api/docs/deprecations)
- [Imagens na OpenAI](https://developers.openai.com/api/docs/guides/image-generation)
- [Dólar PTAX (Banco Central, série 1)](https://api.bcb.gov.br/dados/serie/bcdata.sgs.1/dados/ultimos/5?formato=json)
