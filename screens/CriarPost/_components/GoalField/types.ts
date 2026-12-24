export interface GoalFieldProps {
  id: string;
  value: string;
  disabled?: boolean;
  hint?: string;
  onChange: (value: string) => void;
}
