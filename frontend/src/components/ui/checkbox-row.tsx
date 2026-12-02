import { Check } from 'lucide-react';
import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Icon } from './icon';
import styles from './checkbox-row.module.css';

export type CheckboxRowProps = Omit<
  ComponentPropsWithRef<'input'>,
  'type' | 'children'
> & {
  label: ReactNode;
  /** Secondary line under the label. */
  description?: ReactNode;
  error?: string;
  /** Merged onto the row (`<label>`); everything else goes to the `<input>`. */
  className?: string;
};

/** A native checkbox drawn as an 18px box; the whole row is the label (DESIGN.md section 15.1). */
export function CheckboxRow({
  label,
  description,
  error,
  id,
  className,
  'aria-describedby': describedBy,
  ...rest
}: CheckboxRowProps) {
  const autoId = useId();
  const inputId = id ?? `checkbox-${autoId}`;
  const descriptionId = description ? `${inputId}-description` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedByIds =
    [describedBy, descriptionId, errorId].filter(Boolean).join(' ') ||
    undefined;

  return (
    <div className={styles.wrapper}>
      <label
        htmlFor={inputId}
        className={[styles.row, className].filter(Boolean).join(' ')}
      >
        <input
          id={inputId}
          type="checkbox"
          className={styles.input}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedByIds}
          {...rest}
        />
        <span className={styles.box} aria-hidden="true">
          <span className={styles.check}>
            <Icon icon={Check} size={16} />
          </span>
        </span>
        <span className={`${styles.label} type-body-sm`}>{label}</span>
      </label>
      {/* Outside the <label> so it describes the checkbox instead of joining its name. */}
      {description && (
        <p id={descriptionId} className={`${styles.description} type-caption`}>
          {description}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className={`${styles.error} type-body-sm`}>
          {error}
        </p>
      )}
    </div>
  );
}
