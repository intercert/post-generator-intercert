import { CP_FIELD, CP_HINT, CP_INPUT, CP_LABEL, CP_OPTIONAL } from '@/styles/criar-post';
import { SUBJECT_LIMITS } from '../../modes';
import type { GoalFieldProps } from './types';

/** O objetivo, o mesmo campo nos três modos. */
export default function GoalField({ id, value, disabled, hint, onChange }: GoalFieldProps) {
  return (
    <div className={CP_FIELD}>
      <label className={CP_LABEL} htmlFor={id}>
        Objetivo <span className={CP_OPTIONAL}>(opcional)</span>
      </label>
      <input
        id={id}
        className={CP_INPUT}
        type="text"
        value={value}
        maxLength={SUBJECT_LIMITS.objetivo}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Ex.: gerar contatos, engajar os seguidores"
      />
      {hint && <p className={CP_HINT}>{hint}</p>}
    </div>
  );
}
