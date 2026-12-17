// Limite simples de tentativas em memória, para as rotas públicas (sem login). Janela deslizante por chave, relógio
// injetado para os testes.
//
// LIMITAÇÃO: o contador mora na memória deste processo. Com várias instâncias do app (ou depois de reiniciar) cada uma
// conta só o que viu, então o limite real é "por instância". Para um único servidor (o caso de hoje) basta; se o app
// passar a rodar em mais de uma instância, troque por um contador compartilhado (banco ou Redis). O limite é um freio contra
// tentativas em massa de adivinhar um código, não a defesa principal: o código tem 256 bits e não se adivinha.

export interface RateLimiter {
  /** Registra uma tentativa para `key`. Devolve false quando a chave já passou do limite na janela. */
  hit(key: string): boolean;
  /** Quantas tentativas a chave já fez na janela (sem registrar uma nova). */
  count(key: string): number;
}

export interface RateLimiterOptions {
  windowMs: number;
  max: number;
  now?: () => number;
  /** Teto de chaves guardadas; passando dele, as janelas vencidas saem e, se ainda assim estiver cheio, as mais antigas. */
  maxKeys?: number;
}

export function createRateLimiter({ windowMs, max, now = Date.now, maxKeys = 10_000 }: RateLimiterOptions): RateLimiter {
  const hits = new Map<string, number[]>();

  const recent = (key: string, t: number): number[] => {
    const list = (hits.get(key) ?? []).filter((at) => t - at < windowMs);
    if (list.length > 0) hits.set(key, list);
    else hits.delete(key);
    return list;
  };

  function prune(t: number) {
    for (const key of [...hits.keys()]) recent(key, t);
    // Ainda cheio (muitas chaves vivas): descarta as mais antigas, para a memória não crescer sem limite
    while (hits.size >= maxKeys) {
      const oldest = hits.keys().next().value;
      if (oldest === undefined) break;
      hits.delete(oldest);
    }
  }

  return {
    hit(key) {
      const t = now();
      if (!hits.has(key) && hits.size >= maxKeys) prune(t);
      const list = recent(key, t);
      list.push(t);
      hits.set(key, list);
      return list.length <= max;
    },
    count(key) {
      return recent(key, now()).length;
    }
  };
}
