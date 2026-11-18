// Respostas de rotas lentas (IA de texto + imagem podem levar mais de um minuto). Proxies e balanceadores na frente do
// app (HAProxy, Nginx...) cortam a conexão com "504 Gateway Time-out" quando o servidor fica calado por 30 ou 60 s.
// Aqui a resposta começa na hora e manda um espaço em branco a cada poucos segundos; espaços antes do JSON são
// válidos, então o cliente continua lendo com res.json() e o proxy vê a conexão ativa.

const PING_MS = 5000;

const encoder = new TextEncoder();

/**
 * Roda `work` e devolve o corpo dela como uma resposta que não fica em silêncio. O status HTTP já foi enviado (200)
 * quando o trabalho termina, então os erros viajam no corpo, como { "error": "..." }.
 */
export function withKeepAlive(work: () => Promise<Response>): Response {
  let timer: ReturnType<typeof setInterval> | undefined;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // o cliente já foi embora; o trabalho termina e o resultado é descartado
        }
      };

      send(' ');
      timer = setInterval(() => send(' '), PING_MS);

      let body: string;
      try {
        const res = await work();
        body = await res.text();
      } catch (error) {
        console.error('Erro na rota (keep-alive):', error);
        body = JSON.stringify({ error: 'Erro interno no servidor.' });
      }

      clearInterval(timer);
      send(body);
      try {
        controller.close();
      } catch {
        // já fechado
      }
    },
    cancel() {
      clearInterval(timer);
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      // Sem compressão nem buffer no caminho, para os espaços chegarem de fato ao proxy
      'Cache-Control': 'no-store, no-transform',
      'Content-Encoding': 'identity',
      'X-Accel-Buffering': 'no'
    }
  });
}
