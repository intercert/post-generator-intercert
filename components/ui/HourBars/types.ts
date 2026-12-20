export interface HourBarsProps {
  hours: readonly { label: string;
  level: number;
  highlight: 'none' | 'brand' | 'pop' }[];
  ariaLabel: string;
}
