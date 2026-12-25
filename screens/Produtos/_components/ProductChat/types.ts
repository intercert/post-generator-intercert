import type { Message, Product } from '@/lib/products/chat';

export interface ProductChatProps {
  id: string;
}

export type ChatData = { produto: Product; mensagens: Message[] };
