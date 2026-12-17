export interface FunnelAgendaProps {
  year: number;
  /** 0 a 11. */
  month: number;
  /** Hoje no fuso do navegador (YYYY-MM-DD); o servidor usa o dia do dono para marcar o atraso. */
  today: string;
}
