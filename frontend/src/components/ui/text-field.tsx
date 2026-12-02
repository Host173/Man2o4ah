import type { LucideIcon } from 'lucide-react';
import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Icon } from './icon';
import styles from './text-field.module.css';

export type TextFieldProps = Omit<
  ComponentPropsWithRef<'input'>,
  'children'
> & {
  /** Visible label, tied to the input. */
  label: ReactNode;
  /** Helper text under the label. */
  hint?: ReactNode;
  /** Error message; marks the input invalid and announces the message. */
  error?: string;
  iconStart?: LucideIcon;
  /** Merged onto the wrapper (for layout); everything else goes to the `<input>`. */
  className?: string;
};

/** Labelled 44px text input (DESIGN.md section 15.1). `required` uses the native attribute. */
export function TextField({
  label,
  hint,
  error,
  iconStart,
  id,
  className,
  type = 'text',
  'aria-describedby': describedBy,
  ...rest
}: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? `field-${autoId}`;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedByIds =
    [describedBy, hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={[styles.field, className].filter(Boolean).join(' ')}>
      <label htmlFor={inputId} className={`${styles.label} type-label`}>
        {label}
      </label>
      {hint && (
        <p id={hintId} className={`${styles.hint} type-body-sm`}>
          {hint}
        </p>
      )}
      <div className={styles.control}>
        {iconStart && (
          <span className={styles.iconStart}>
            <Icon icon={iconStart} size={16} />
          </span>
        )}
        <input
          id={inputId}
          type={type}
          className={[styles.input, iconStart && styles.withIcon]
            .filter(Boolean)
            .join(' ')}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedByIds}
          {...rest}
        />
      </div>
      {error && (
        <p id={errorId} role="alert" className={`${styles.error} type-body-sm`}>
          {error}
        </p>
      )}
    </div>
  );
}
