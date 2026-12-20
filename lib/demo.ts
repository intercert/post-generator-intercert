// Modo "dados de exemplo": números inventados para o dono ver o desenho das telas antes de ter os dele. Nasce desligado
// (nada é inventado sem pedir): as telas mostram o que há de verdade, ou o estado vazio com "Ver um exemplo". Ligado,
// vale em todas as telas que têm exemplo, com a faixa de aviso e sem exportação. Só a escolha fica guardada.

export const DEMO_MODE_KEY = 'post-generator:demo-mode:v1';

/** Desligado por padrão: só o valor "on" guardado liga. */
export function parseDemoMode(raw: unknown): boolean {
  return raw === 'on';
}

export function serializeDemoMode(on: boolean): 'on' | 'off' {
  return on ? 'on' : 'off';
}
