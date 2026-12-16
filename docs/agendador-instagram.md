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

