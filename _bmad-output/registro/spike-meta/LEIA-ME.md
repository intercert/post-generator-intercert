# Teste real com a Meta (passo 0)

Descobre, com uma conta de verdade, antes de construir qualquer coisa: o token funciona, a publicação por API funciona, e existe agendamento nativo. É um script descartável, fora do app. Você roda; o token fica só com você.

## O que você prepara (uma vez)

1. Uma conta de Instagram **profissional** (Business ou Creator). De preferência uma conta de teste.
2. No painel de desenvolvedores da Meta, um app com o caso de uso do Instagram, e você como administrador do app.
3. No painel do app, na configuração do login empresarial do Instagram, gerar o **token de longa duração** da sua conta. A documentação diz que, para conta própria, não precisa implementar o login.
4. Uma imagem **JPEG** sua, acessível por um endereço público (por exemplo, um arquivo no seu site).

## Como rodar

O token entra por variável de ambiente, só nesta janela do terminal. Não o cole no chat.

```bash
IG_TOKEN="cole-o-token-aqui" IMAGE_URL="https://seu-site/teste.jpg" node _bmad-output/registro/spike-meta/teste-meta.mjs
```

Esse modo **não publica nada**. Ele lê a conta, vê o limite diário, e testa se a API aceita um horário de agendamento. Mande a saída inteira no chat. A saída não contém o token.

Se tudo estiver bem e você quiser provar a publicação de verdade, repita com o modo publicar. Isso cria um post real na conta:

```bash
MODO=publicar CONFIRMAR=sim IG_TOKEN="cole-o-token-aqui" IMAGE_URL="https://seu-site/teste.jpg" node _bmad-output/registro/spike-meta/teste-meta.mjs
```

Depois do teste, apague o post de teste pelo aplicativo do Instagram, se for o caso.

## O que o resultado decide

| Resultado | Consequência |
|---|---|
| Passo 3 recusa o horário | Não há agendamento nativo: o painel agenda sozinho (já é o plano) |
| Passo 3 aceita | Reavaliar: o agendamento poderia ser da própria Meta |
| Passo 4 e 5 funcionam e o modo publicar posta | O caminho de publicação está provado; segue o login e a publicação |
| Qualquer erro de autorização | Pode ser o problema relatado em fórum em 2026; mande a saída e decidimos |

## Dois tipos de token

- `IGAA...`: login do Instagram. O script fala com `graph.instagram.com`.
- `EAA...`: login do Facebook (por exemplo, pelo Meta Business Suite). O script fala com `graph.facebook.com` e, para achar a conta, precisa do **ID numérico** dela. Informe com `IG_ID`. O ID não é segredo (Configurações da empresa, Contas, Contas do Instagram).

O script limpa espaços e aspas do token e imprime só o tamanho e as 4 primeiras letras dele.
