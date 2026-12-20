import { FIELD, LABEL } from '@/styles/agencia';
import type { FieldProps } from './types';

export default function Field({ label, children, grow = 'flex-1 basis-[220px]' }: FieldProps) {
  return (
    <label className={`${FIELD} ${grow}`}>
      <span className={LABEL}>{label}</span>
      {children}
    </label>
  );
}
