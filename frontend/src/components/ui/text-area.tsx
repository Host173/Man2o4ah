import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import styles from './text-area.module.css';

export type TextAreaProps = Omit<
  ComponentPropsWithRef<'textarea'>,
  'children'
> & {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  /** Merged onto the wrapper; everything else goes to the `<textarea>`. */
  className?: string;
};

/** Labelled multi-line input, vertical resize only (DESIGN.md section 15.1). */
export function TextArea({
  label,
  hint,
  error,
  id,
  className,
  'aria-describedby': describedBy,
  ...rest
}: TextAreaProps) {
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
      <textarea
        id={inputId}
        className={styles.textarea}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedByIds}
        {...rest}
      />
      {error && (
        <p id={errorId} role="alert" className={`${styles.error} type-body-sm`}>
          {error}
        </p>
      )}
    </div>
  );
}
