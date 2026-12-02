import styles from './stepper.module.css';

export type StepperProps = {
  'aria-label': string;
  steps: readonly { id: string; label: string }[];
  currentStepId: string;
  className?: string;
};

/** Informational progress only; the booking form owns Back/Continue and retained form data. */
export function Stepper({
  steps,
  currentStepId,
  'aria-label': label,
  className,
}: StepperProps) {
  const current = steps.findIndex((step) => step.id === currentStepId);
  if (
    current < 0 ||
    new Set(steps.map((step) => step.id)).size !== steps.length
  ) {
    throw new RangeError(
      'Stepper needs unique steps and an existing currentStepId.',
    );
  }

  return (
    <ol
      aria-label={label}
      className={[styles.steps, className].filter(Boolean).join(' ')}
    >
      {steps.map((step, index) => {
        const state =
          index < current
            ? 'completed'
            : index === current
              ? 'current'
              : 'upcoming';
        return (
          <li
            key={step.id}
            className={styles.step}
            data-state={state}
            aria-current={state === 'current' ? 'step' : undefined}
          >
            <span className={`${styles.number} num`} aria-hidden="true">
              {index + 1}
            </span>
            <span className={styles.copy}>
              <span className="type-label">{step.label}</span>
              <span className={`${styles.status} type-caption`}>
                {state === 'completed'
                  ? 'Completed'
                  : state === 'current'
                    ? 'Current step'
                    : 'Upcoming'}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
