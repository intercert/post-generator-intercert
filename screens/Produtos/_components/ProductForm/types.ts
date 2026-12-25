import type { ProductData } from '@/lib/products/chat';

export interface ProductFormProps {
  initial?: ProductData;
  submitLabel: string;
  onSubmit: (data: ProductData) => Promise<void>;
  onCancel: () => void;
}
