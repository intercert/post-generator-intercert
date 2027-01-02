export interface AdsStepProps {
  focus: string;
  onShow: (strategyId: string) => void;
  /** O endereço pediu a calculadora: ela já vem aberta. */
  calculator: boolean;
}
