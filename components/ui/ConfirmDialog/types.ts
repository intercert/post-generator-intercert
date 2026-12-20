export interface ConfirmOptions {
  title: string;
  text: string;
  /** O verbo do botão que confirma ("Excluir", "Publicar"). */
  confirmLabel: string;
  cancelLabel?: string;
  /** Ação que apaga ou desfaz algo: botão na cor de perigo. */
  danger?: boolean;
}
