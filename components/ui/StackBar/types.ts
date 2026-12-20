export interface StackBarProps {
  parts: readonly { value: number;
  color: 'brand' | 'pop' | 'muted' }[];
  max?: number;
}
