export interface ApproveButtonProps {
  approved: boolean;
  disabled?: boolean;
  onApprove: (aprovado: boolean) => void;
}
