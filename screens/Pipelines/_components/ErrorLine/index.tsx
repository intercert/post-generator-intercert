'use client';

import type { ErrorLineProps } from './types';

export default function ErrorLine({ children }: ErrorLineProps) {
  return children ? (
    <p className="m-0 text-danger text-[0.875rem]" role="alert">
      {children}
    </p>
  ) : null;
}
