import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { Stepper } from './stepper';

const steps = [
  { id: 'passengers', label: 'Passengers' },
  { id: 'bags', label: 'Extra bags' },
  { id: 'review', label: 'Review' },
];

describe('Stepper', () => {
  it('communicates progress without turning steps into navigation', async () => {
    const { container, rerender } = render(
      <Stepper
        aria-label="Flight booking"
        steps={steps}
        currentStepId="bags"
      />,
    );
    const items = within(
      screen.getByRole('list', { name: 'Flight booking' }),
    ).getAllByRole('listitem');
    expect(within(items[0]).getByText('Completed')).toBeVisible();
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(within(items[1]).getByText('Current step')).toBeVisible();
    expect(within(items[2]).getByText('Upcoming')).toBeVisible();
    expect(container.querySelector('button, a, [tabindex]')).toBeNull();
    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <Stepper
        aria-label="Hotel booking"
        steps={[{ id: 'guests', label: 'Guests' }, steps[2]]}
        currentStepId="review"
      />,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Review').closest('li')).toHaveAttribute(
      'aria-current',
      'step',
    );
    expect(screen.queryByText('Upcoming')).not.toBeInTheDocument();
  });

  it('rejects a missing current step instead of showing misleading progress', () => {
    expect(() =>
      render(
        <Stepper aria-label="Booking" steps={steps} currentStepId="payment" />,
      ),
    ).toThrow(/currentStepId/);
  });
});
