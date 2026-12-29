/** A marca de "não precisa responder" vale até chegar mensagem nova: a chave inclui a última mensagem. */
export function conversationMarkKey(conversation: { id: string; mensagens: Array<{ id: string }> }): string {
  return `${conversation.id}:${conversation.mensagens.at(-1)?.id ?? ''}`;
}
