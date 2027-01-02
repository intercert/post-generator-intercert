# Avisar o Studio das vendas do site

1. O anúncio leva ao link rastreado (`/c/<código>`, destino "Vai para o seu site"), que abre a página de compra com `?ic=<código>`.
2. O site guarda o `ic` (cookie ou sessão) até o fim da compra e grava no pedido.
3. Com o pagamento confirmado, o servidor do site faz `POST https://<studio>/api/public/vendas`.

Corpo: `{"ic":"<código>","pedido":"<número do pedido>","valorCentavos":21000}`. Cancelamento: mesmo `pedido` com `"cancelada":true`.
Não envie nome, e-mail nem CPF.

Cabeçalhos:

- `X-InterCert-Timestamp`: hora atual em segundos (Unix).
- `X-InterCert-Assinatura`: `sha256=` + HMAC-SHA256 de `<timestamp>.<corpo>` com o `SITE_WEBHOOK_SECRET`.

Exemplo em PHP:

```php
$corpo = json_encode(['ic' => $ic, 'pedido' => (string) $pedido, 'valorCentavos' => $centavos]);
$ts = (string) time();
$assinatura = 'sha256=' . hash_hmac('sha256', $ts . '.' . $corpo, $segredo);
```

O segredo é criado por você, fica só no `.env` do site e no do Studio (`SITE_WEBHOOK_SECRET`) e nunca vai para o navegador.
Resposta 200 é venda registrada; com erro 500, envie de novo (o mesmo pedido não conta duas vezes).
