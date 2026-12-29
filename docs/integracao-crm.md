# Integração com o CRM

O botão **Enviar ao CRM**, na ficha do lead, manda os dados para um endereço que o CRM precisa oferecer. A API do
`crm.intercert.com.br` não era conhecida quando isto foi feito: este documento é o contrato que o CRM deve aceitar.
Nada é enviado sem o clique do dono.

## Configuração (no servidor)

| Variável | O que é |
| --- | --- |
| `CRM_WEBHOOK_URL` | Endereço que recebe o POST. Só `https://`, sem usuário e senha no endereço. |
| `CRM_WEBHOOK_SECRET` | Segredo combinado entre os dois sistemas (gere com `openssl rand -base64 32`). |

Sem as duas, o botão fica desligado e explica o que falta. Depois de definir, reinicie o app.

## O pedido

`POST` para `CRM_WEBHOOK_URL`, com estes cabeçalhos:

| Cabeçalho | Valor |
| --- | --- |
| `Content-Type` | `application/json; charset=utf-8` |
| `X-InterCert-Timestamp` | Segundos desde 1970 (UTC) no momento do envio. |
| `X-InterCert-Assinatura` | `sha256=` seguido do HMAC-SHA256 em hexadecimal. |

Corpo:

```json
{
  "versao": 1,
  "evento": "lead.enviado",
  "enviadoEm": "2026-12-29T15:00:00.000Z",
  "reenvio": false,
  "lead": {
    "id": "clx0000000000000000000000",
    "nome": "Maria Silva",
    "contato": "(11) 91234-5678",
    "origem": "link",
    "origemRotulo": "Um link meu",
    "estagio": "conversando",
    "valorCentavos": 25000,
    "notas": "Pediu para falar à tarde.",
    "proximaAcao": "Ligar",
    "proximaData": "2026-12-30",
    "funnelId": null,
    "pieceId": null,
    "aceiteEm": null,
    "criadoEm": "2026-12-20T12:00:00.000Z",
    "atualizadoEm": "2026-12-28T12:00:00.000Z"
  }
}
```

- `estagio`: `novo`, `conversando`, `proposta`, `ganho` ou `perdido`.
- `origem`: `manual`, `funil`, `post`, `anuncio`, `link`, `indicacao` ou `outro`.
- Campos sem informação vão como `null`. O valor é em centavos de real.
- `aceiteEm` só existe para quem veio do formulário público e aceitou o contato.

## Como o CRM confere

1. Leia o corpo **cru**, byte a byte, antes de interpretar o JSON.
2. Calcule `HMAC-SHA256(segredo, timestamp + "." + corpo)` em hexadecimal.
3. Compare `sha256=<resultado>` com `X-InterCert-Assinatura` em tempo constante.
4. Recuse (401) se não bater ou se o timestamp estiver a mais de 5 minutos do relógio do CRM.

Exemplo em Node:

```js
const { createHmac, timingSafeEqual } = require('node:crypto');

function confere(segredo, timestamp, corpoCru, assinatura) {
  const esperado = Buffer.from('sha256=' + createHmac('sha256', segredo).update(`${timestamp}.${corpoCru}`).digest('hex'));
  const recebido = Buffer.from(String(assinatura));
  const recente = Math.abs(Date.now() / 1000 - Number(timestamp)) <= 300;
  return recente && esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
}
```

## Respostas e repetição

- Qualquer status `2xx` conta como recebido. O corpo da resposta é ignorado.
- Redirecionamento (`3xx`) não é seguido e conta como falha.
- O envio espera no máximo 10 segundos. Em falha, o lead volta a constar como não enviado (ou com a data do envio anterior).
- **Trate `lead.id` como chave única**: depois de um tempo esgotado, o CRM pode ter recebido e o dono tentar de novo.
  `reenvio: true` marca o envio repetido de propósito, confirmado na tela.
- Não há envio automático nem nova tentativa sozinha.

## Leitura da lista de leads (tela "Leads do CRM")

Separada do envio acima. A tela `/leads-crm` chama a rota interna `GET /api/leads/crm`, que faz no servidor `GET {CRM_API_URL}Api/leads` com `Authorization: Bearer {CRM_API_TOKEN}` (`lib/leads/crm-lista.ts`). O navegador nunca vê o token.

| Variável | O que é |
|---|---|
| `CRM_API_URL` | Base do CRM, com barra final. `https://`, ou `http://` só em localhost. |
| `CRM_API_TOKEN` | O token de acesso do CRM. Nunca com o prefixo `NEXT_PUBLIC_`. |

Sem paginação: o CRM devolve todos os leads que têm responsável. A busca e o filtro por situação são feitos no navegador, sobre a lista recebida. A lista é a mesma para todas as empresas do painel.

