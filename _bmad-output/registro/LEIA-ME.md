# Registro do projeto

Esta pasta guarda tudo o que acontece com as funcionalidades do painel, para nada se perder. Fica no repositório, então vai para o commit junto com o código.

| Arquivo | Para quê | Como muda |
|---|---|---|
| [diario.md](diario.md) | Linha do tempo do que foi feito, decidido e combinado | Só cresce. Nunca se apaga nem se reescreve uma entrada; correção entra como entrada nova |
| [funcionalidades.md](funcionalidades.md) | Cada funcionalidade (R-01 a R-42): decisão, fase, épico e estado | Atualizada a cada etapa |
| [plano-de-implementacao.md](plano-de-implementacao.md) | A ordem de construção e como cada fatia anda | Revisada quando o escopo muda; a versão antiga fica no histórico do git |

**Regras**

1. Toda etapa termina com uma entrada no diário: data, o que foi feito, onde está (commit ou arquivo) e o que ficou pendente.
2. Toda decisão do dono entra no diário com a data e o texto da decisão.
3. Toda fatia construída atualiza o estado em `funcionalidades.md` e registra o commit.
4. Os documentos de origem continuam onde estão: [PRD](../prd-painel-marketing/prd-painel-marketing.md), [arquitetura](../arch-painel-marketing/arch-painel-marketing.md), [requisitos](../requisitos.html), [decisões](../decisoes-funcionalidades.md) e os planos de cada fatia (`../plan-*.md`). O registro aponta para eles; não os copia.
5. Nada aqui é enviado ao remoto sem o dono pedir.
