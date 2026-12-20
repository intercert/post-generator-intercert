export interface ConfirmDeleteProps {
  title: string;
  text: string;
  onClose: () => void;
  onConfirm: () => Promise<unknown>;
}
