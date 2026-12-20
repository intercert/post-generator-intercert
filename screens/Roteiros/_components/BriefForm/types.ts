import type { VideoBrief } from '@/lib/video/types';

export interface ChoiceProps<T extends string | number> {
  legend: string;
  name: string;
  options: readonly { value: T; label: string }[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
}

export interface BriefFormProps {
  creating: boolean;
  error: string | null;
  canCancel: boolean;
  onSubmit: (brief: VideoBrief) => void;
  onCancel: () => void;
}
