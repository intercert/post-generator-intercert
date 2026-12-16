// Modo "dados de exemplo". Enquanto os números reais da conta não chegam da Meta (épicos 9, 10 e 14), as telas
// novas mostram dados de mentira para o dono ver o desenho pronto. Ligado, vale em todas as telas que têm exemplo;
// desligado, elas mostram o que há de verdade (ou o estado vazio). Só a escolha fica guardada.

export const DEMO_MODE_KEY = 'post-generator:demo-mode:v1';

/** Ligado por padrão: só o valor "off" guardado desliga. */
export function parseDemoMode(raw: unknown): boolean {
  return raw !== 'off';
}

export function serializeDemoMode(on: boolean): 'on' | 'off' {
  return on ? 'on' : 'off';
}
