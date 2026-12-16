# Agendador do Instagram: publicar e coletar números

A Meta não deixa o painel agendar posts pela API deste app. Por isso o painel guarda a data e a hora e um **job** publica
na hora marcada. O job é a rota `POST /api/jobs/publicar-agendadas`. Alguém precisa chamá-la a cada 5 minutos: o `cron`
do servidor.

Sem o agendador ligado, os posts agendados **não saem**. Se ele ficar parado por mais de 6 horas depois da hora marcada,
o painel não publica fora de hora: marca o agendamento como falhou ("passou da hora") e pede para agendar de novo.

## O que configurar no servidor

| Variável | Para quê | Como obter |
|---|---|---|
| `JOBS_SECRET` | Senha que o `cron` envia para o job aceitar o pedido | `openssl rand -base64 32` |
| `PUBLIC_BASE_URL` | Endereço HTTPS público do painel (a Meta busca a imagem nele) | o endereço do servidor |
| `TOKEN_ENCRYPTION_KEY` | Chave que cifra o token do Instagram | `openssl rand -base64 32` |

Defina no ambiente do app e reinicie. Nunca coloque essas senhas no chat nem no repositório.

## A linha do cron

Guarde o segredo num arquivo só seu (por exemplo `/etc/painel-jobs.env`, com a linha `JOBS_SECRET=...` e permissão `600`)
e use `crontab -e`:

```cron
*/5 * * * * . /etc/painel-jobs.env && curl -fsS --max-time 330 -X POST -H "Authorization: Bearer $JOBS_SECRET" https://SEU-ENDERECO/api/jobs/publicar-agendadas >/dev/null
```

- `-f` faz o `curl` falhar quando o painel recusa (segredo errado, 503), e o `cron` registra o erro.
- `--max-time 330`: uma rodada pode levar vários minutos, porque o painel espera a Meta processar cada imagem.

## Conferir se funciona

1. Sem o segredo, o job deve recusar:
   `curl -i -X POST https://SEU-ENDERECO/api/jobs/publicar-agendadas` → `401`.
2. Com o segredo, deve responder com contagens, sem publicar nada se não há agendados:
   `{"ok":true,"publicadas":0,"falhas":0,"adiadas":0,"fechadas":0,"aguardando":0}`.
3. No painel, agende um post para daqui a 10 minutos e espere. Ele aparece no Instagram e o item do calendário vira
   `postado`.

## O que cada contagem quer dizer

- `publicadas`: agendados que o job publicou agora.
- `falhas`: agendados que falharam; o motivo fica na publicação e aparece na tela do post. O job não tenta de novo.
- `adiadas`: venceram, mas a cota diária da Meta acabou (ou a Meta estava fora do ar). Ficam para a rodada seguinte.
- `fechadas`: publicações que tinham travado no meio e o job resolveu.
- `aguardando`: travadas que ainda esperam a Meta terminar de processar a imagem.

## Coleta dos números dos posts (insights)

O painel lê na Meta os números de cada post que publicou (alcance, salvamentos, compartilhamentos, curtidas, comentários
e interações) pelo job `POST /api/jobs/coletar-insights`. Usa o mesmo `JOBS_SECRET` e a mesma regra de segredo do job de
publicar. Peça ao agendador uma segunda linha, de 6 em 6 horas:

```cron
0 */6 * * * . /etc/painel-jobs.env && curl -fsS --max-time 330 -X POST -H "Authorization: Bearer $JOBS_SECRET" https://SEU-ENDERECO/api/jobs/coletar-insights >/dev/null
```

- Cada post é coletado de 6 em 6 horas na primeira semana e uma vez por dia até o 30º dia. Depois disso o painel para.
- A Meta pode levar até 48 horas para fechar os números de um post. Por isso as primeiras coletas são provisórias e o
  painel guarda cada uma, sem apagar a anterior.
- O job precisa de `TOKEN_ENCRYPTION_KEY` (para ler o token) e da permissão `instagram_manage_insights` no token. Sem a
  permissão, a coleta falha e grava o motivo; gere um token novo com ela.
- Resposta do job: `{"ok":true,"coletadas":N,"falhas":N,"puladas":N,"adiadas":N}`. `puladas` são posts que ainda não estavam
  na hora de nova coleta; `adiadas`, posts na hora mas além do limite de 40 por rodada.

Conferir: chame a rota uma vez com o segredo e olhe a tabela `PostInsight`; compare os números de uma linha com o
aplicativo do Instagram. (A tela com os números é a história 3.2.)


## Todos os posts da conta (tela Posts)

A tela Posts mostra os posts, reels e carrosséis da conta, inclusive os publicados pelo celular. O job
`POST /api/jobs/coletar-posts` lista as 200 mídias mais recentes da conta, grava a lista (`InstagramMedia`), liga as que
vieram do painel pelo ID da Meta e coleta os números (`MediaInsight`, uma linha nova por coleta). Mesmo `JOBS_SECRET`, mesma
cadência (6 em 6 horas na primeira semana, depois uma vez por dia até o 30º dia) e o mesmo limite de 40 mídias por rodada.
Peça ao agendador mais uma linha, de 6 em 6 horas:

```cron
0 */6 * * * . /etc/painel-jobs.env && curl -fsS --max-time 330 -X POST -H "Authorization: Bearer $JOBS_SECRET" https://SEU-ENDERECO/api/jobs/coletar-posts >/dev/null
```

- Antes da primeira rodada, aplique a migração `20261216150000_posts_reais` (`npm run db:migrate`).
- O token precisa das permissões `instagram_basic` e `instagram_manage_insights`. Token recusado (código 190) marca a conta e
  para a coleta dela.
- Resposta do job: `{"ok":true,"contas":N,"contasRecusadas":N,"listadas":N,"listagemFalhou":N,"coletadas":N,"falhas":N,"puladas":N,"adiadas":N}`.
  `falhas` inclui as mídias que a Meta não devolveu números ("sem números"); a tela mostra "sem números", nunca zero.
- O botão "Atualizar agora" da tela faz o mesmo para a empresa de quem clicou (`POST /api/midia/atualizar`).
## Coleta dos números da conta (diário) e do público (semanal)

Dois jobs novos leem na Meta os números da conta inteira, com o mesmo `JOBS_SECRET` e a mesma regra de segredo. Cada
coleta vira uma linha nova (`AccountInsightDaily` e `AudienceSnapshot`); nada é atualizado. Peça ao agendador:

```cron
30 5 * * * . /etc/painel-jobs.env && curl -fsS --max-time 330 -X POST -H "Authorization: Bearer $JOBS_SECRET" https://SEU-ENDERECO/api/jobs/coletar-conta >/dev/null
0 6 * * 1 . /etc/painel-jobs.env && curl -fsS --max-time 330 -X POST -H "Authorization: Bearer $JOBS_SECRET" https://SEU-ENDERECO/api/jobs/coletar-publico >/dev/null
```

- **Diário** (`coletar-conta`): alcance, visualizações, visitas e toques no perfil, contas engajadas, interações,
  seguidores novos e o total de seguidores. Na primeira vez preenche os 30 dias anteriores; depois só coleta ontem e os dias
  ainda provisórios (menos de 48 horas), que ganham uma linha nova a cada leitura.
- **Semanal** (`coletar-publico`): idade e gênero, cidades, países, público engajado do mês e seguidores online por hora.
  Conta com menos de 100 seguidores não tem demografia na Meta: a linha leva só o total e o motivo.
- Número que a Meta não devolve fica **vazio** ("sem dado"), nunca zero. Métrica recusada vira aviso na linha e as demais
  seguem. Token recusado (código 190) marca a conta como vencida ou revogada e para a coleta dela.
- Resposta dos jobs: `{"ok":true,"contas":N,"puladas":N,"falhas":N,"gravadas":N}`. O botão "Atualizar agora" das telas
  (`POST /api/conta/atualizar`) faz o mesmo só para a empresa de quem clicou.
- **Antes de usar:** aplique a migração `20261216120000_conta_publico` (`npm run db:migrate`).

## Coleta dos stories (a cada 3 horas)

A Meta só entrega os números de um story **enquanto ele está ativo, por 24 horas**. Por isso o painel coleta os stories
de 3 em 3 horas e guarda cada coleta, para os números continuarem na tela depois que o story expira. O job é a rota
`POST /api/jobs/coletar-stories`, com o mesmo `JOBS_SECRET` dos outros. Peça ao agendador uma linha a mais:

```cron
0 */3 * * * . /etc/painel-jobs.env && curl -fsS --max-time 330 -X POST -H "Authorization: Bearer $JOBS_SECRET" https://SEU-ENDERECO/api/jobs/coletar-stories >/dev/null
```

- Cada rodada lista os stories ativos da conta (`/{conta}/stories`), grava ou atualiza cada um e acrescenta uma coleta nova
  de cada (nunca altera uma coleta antiga). O story que deixou de aparecer na lista é marcado como `expirado` e não é mais
  coletado; os números já guardados ficam.
- A última coleta antes das 24 horas é a que mais importa: como o cron roda de 3 em 3 horas, ela cai entre 21 h e 24 h
  depois da publicação. Se o agendador ficar parado por mais de 3 horas, os stories dessa janela perdem a coleta final e
  ficam com os números da coleta anterior.
- Story com menos de 5 espectadores: a Meta recusa os números (erro `(#10) Not enough viewers`). O painel grava a coleta
  como "poucos espectadores", não como falha.
- Se a Meta recusar o token (código 190), a conta é marcada como vencida ou revogada e a coleta daquela conta para até
  ela ser reconectada.
- Resposta do job: `{"ok":true,"listados":N,"coletadas":N,"falhas":N,"poucosEspectadores":N,"puladas":N,"adiadas":N,"expirados":N,"contasComProblema":N}`.
  `puladas` são stories que ainda não estavam na hora de nova coleta; `adiadas`, stories na hora mas além do limite de 30
  por empresa por rodada; `contasComProblema`, empresas sem conta conectada, com token recusado ou com a Meta fora do ar.
- Antes de ligar o cron, o dono precisa aplicar a migração `20261216150000_stories_reais` (`npm run db:migrate`), que cria
  as tabelas `InstagramStory` e `StoryInsight`.

O botão "Atualizar agora" da tela Stories (`POST /api/stories/atualizar`) faz a mesma coleta só para a empresa de quem
clicou, ignorando as 3 horas (mas pulando um story tentado há menos de 1 minuto).
