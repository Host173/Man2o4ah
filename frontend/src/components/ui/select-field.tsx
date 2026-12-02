import { ChevronDown } from 'lucide-react';
import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Icon } from './icon';
import styles from './select-field.module.css';

export type SelectOption = { value: string; label: string; disabled?: boolean };

type LabelProps =
  | {
      /** Visible label above the control (full-width `SelectField`). */
      label: ReactNode;
      inlineLabel?: undefined;
    }
  | {
      label?: undefined;
      /** Label text shown inside the control ("Sort by:"), still its accessible label (`SortSelect`). */
      inlineLabel: string;
    };

export type SelectFieldProps = Omit<
  ComponentPropsWithRef<'select'>,
  'children'
> &
  LabelProps & {
    options: SelectOption[];
    hint?: ReactNode;
    error?: string;
    /** Merged onto the wrapper; everything else goes to the `<select>`. */
    className?: string;
  };

/** Native `<select>` styled per DESIGN.md section 15.1 (SelectField, SortSelect). */
export function SelectField({
  label,
  inlineLabel,
  options,
  hint,
  error,
  id,
  className,
  'aria-describedby': describedBy,
  ...rest
}: SelectFieldProps) {
  const autoId = useId();
  const selectId = id ?? `field-${autoId}`;
  const hintId = hint ? `${selectId}-hint` : undefined;
  const errorId = error ? `${selectId}-error` : undefined;
  const describedByIds =
    [describedBy, hintId, errorId].filter(Boolean).join(' ') || undefined;
  const inline = inlineLabel !== undefined;

  return (
    <div
      className={[
        styles.field,
        inline ? styles.inline : styles.block,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {!inline && (
        <label htmlFor={selectId} className={`${styles.label} type-label`}>
          {label}
        </label>
      )}
      {hint && (
        <p id={hintId} className={`${styles.hint} type-body-sm`}>
          {hint}
        </p>
      )}
      <div className={styles.control} data-invalid={error ? '' : undefined}>
        {inline && (
          <label
            htmlFor={selectId}
            className={`${styles.inlineLabel} type-body-sm`}
          >
            {inlineLabel}
          </label>
        )}
        <select
          id={selectId}
          className={styles.select}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedByIds}
          {...rest}
        >
          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              disabled={option.disabled}
            >
              {option.label}
            </option>
          ))}
        </select>
        <span className={styles.chevron}>
          <Icon icon={ChevronDown} size={16} />
        </span>
      </div>
      {error && (
        <p id={errorId} role="alert" className={`${styles.error} type-body-sm`}>
          {error}
        </p>
      )}
    </div>
  );
}
