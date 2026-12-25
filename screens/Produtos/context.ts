'use client';

import { createContext, useContext } from 'react';
import type { AccountData } from '@/hooks/use-account-data';
import type { Product } from '@/lib/products/chat';

export interface ProductsContextValue {
  state: AccountData<{ produtos: Product[] }>;
  reload: () => void;
  /** Abre o formulário de produto novo no painel principal. */
  startCreating: () => void;
}

export const ProductsContext = createContext<ProductsContextValue | null>(null);

export function useProducts(): ProductsContextValue {
  const value = useContext(ProductsContext);
  if (!value) throw new Error('useProducts fora da tela de Produtos.');
  return value;
}
