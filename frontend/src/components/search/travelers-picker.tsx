'use client';

import { Minus, Plus, Users } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { useKeepInViewport, useOutsideClose } from './date-range-picker';
import {
  canDecrement,
  canIncrement,
  TRAVELER_KINDS,
  TRAVELER_LABELS,
  travelersLabel,
  type TravelerCounts,
  type TravelerKind,
} from './travelers';
import styles from './travelers-picker.module.css';

export type TravelersPickerProps = {
  value: TravelerCounts;
  onChange: (value: TravelerCounts) => void;
  label?: string;
  error?: string;
  id?: string;
  /** `bare` drops the field box (the hero search pill draws it). */
  appearance?: 'boxed' | 'bare';
  className?: string;
};

const ARTICLE: Record<TravelerKind, string> = {
  adults: 'an adult',
  children: 'a child',
  infants: 'an infant',
};

/**
 * Adults, children and infants (DESIGN.md section 15.1 `TravelersPicker`). The − and + buttons
 * stay focusable when a rule stops them (`aria-disabled`), so focus is never lost.
 */
export function TravelersPicker({
  value,
  onChange,
  label = 'Travellers',
  error,
  id,
  appearance = 'boxed',
  className,
}: TravelersPickerProps) {
  const autoId = useId();
  const baseId = id ?? `travelers-${autoId}`;
  const labelId = `${baseId}-label`;
  const valueId = `${baseId}-value`;
  const dialogId = `${baseId}-dialog`;
  const errorId = `${baseId}-error`;

  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);
  const closeFromOutside = useCallback(() => close(false), [close]);
  useOutsideClose(rootRef, open, closeFromOutside);
  useKeepInViewport(dialogRef, open);

  useEffect(() => {
    if (open) dialogRef.current?.querySelector<HTMLElement>('button')?.focus();
  }, [open]);

  const change = (kind: TravelerKind, delta: 1 | -1) => {
    const allowed =
      delta === 1 ? canIncrement(kind, value) : canDecrement(kind, value);
    if (!allowed) return;
    onChange({ ...value, [kind]: value[kind] + delta });
  };

  return (
    <div
      ref={rootRef}
      className={[styles.field, appearance === 'bare' && styles.bare, className]
        .filter(Boolean)
        .join(' ')}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault();
          event.stopPropagation();
          close(true);
        }
      }}
      onBlur={(event) => {
        if (open && !rootRef.current?.contains(event.relatedTarget as Node))
          close(false);
      }}
    >
      <span id={labelId} className={`${styles.label} type-label`}>
        {label}
      </span>
      <button
        ref={triggerRef}
        type="button"
        id={baseId}
        className={styles.trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        aria-labelledby={`${labelId} ${valueId}`}
        aria-describedby={error ? errorId : undefined}
        data-invalid={error ? '' : undefined}
        onClick={() => (open ? close(false) : setOpen(true))}
      >
        <Icon icon={Users} size={16} />
        <span id={valueId} className={`${styles.value} num`}>
          {travelersLabel(value)}
        </span>
      </button>
      {error && (
        <p id={errorId} role="alert" className={`${styles.error} type-body-sm`}>
          {error}
        </p>
      )}
      {open && (
        <div
          ref={dialogRef}
          id={dialogId}
          role="dialog"
          aria-label={label}
          className={styles.popup}
        >
          {TRAVELER_KINDS.map((kind) => {
            const text = TRAVELER_LABELS[kind];
            const canRemove = canDecrement(kind, value);
            const canAdd = canIncrement(kind, value);
            return (
              <div key={kind} className={styles.row}>
                <div className={styles.rowText}>
                  <span className={`${styles.rowTitle} type-label`}>
                    {text.title}
                  </span>
                  <span className={`${styles.age} type-caption`}>
                    {text.age}
                  </span>
                </div>
                <div className={styles.stepper}>
                  <IconButton
                    icon={Minus}
                    label={`Remove ${ARTICLE[kind]}`}
                    className={styles.step}
                    aria-disabled={!canRemove || undefined}
                    onClick={() => change(kind, -1)}
                  />
                  <span role="status" className={`${styles.count} num`}>
                    {value[kind]}
                    <span className="visually-hidden">
                      {` ${value[kind] === 1 ? text.one : text.many}`}
                    </span>
                  </span>
                  <IconButton
                    icon={Plus}
                    label={`Add ${ARTICLE[kind]}`}
                    className={styles.step}
                    aria-disabled={!canAdd || undefined}
                    onClick={() => change(kind, 1)}
                  />
                </div>
              </div>
            );
          })}
          <div className={styles.footer}>
            <Button onClick={() => close(true)}>Done</Button>
          </div>
        </div>
      )}
    </div>
  );
}
