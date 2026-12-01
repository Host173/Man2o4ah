import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { SelectField } from './select-field';

const options = [
  { value: 'any', label: 'Any duration' },
  { value: 'short', label: 'Up to 3 days' },
  { value: 'long', label: 'More than a week', disabled: true },
];

describe('SelectField', () => {
  it('is a native select tied to its visible label', async () => {
    const { container } = render(
      <SelectField label="Duration" options={options} />,
    );
    const select = screen.getByLabelText('Duration');
    expect(select.tagName.toLowerCase()).toBe('select');
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(
      screen.getByRole('option', { name: 'More than a week' }),
    ).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('with error: aria-invalid, an alert message, and aria-describedby includes the error id', async () => {
    const { container } = render(
      <SelectField
        label="Duration"
        options={options}
        error="Choose a duration"
      />,
    );
    const select = screen.getByLabelText('Duration');
    const alert = screen.getByRole('alert');
    expect(select).toHaveAttribute('aria-invalid', 'true');
    expect(alert).toHaveTextContent('Choose a duration');
    expect(select.getAttribute('aria-describedby')?.split(' ')).toContain(
      alert.id,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('inline label is still the accessible label', async () => {
    const { container } = render(
      <SelectField
        inlineLabel="Sort by:"
        options={[
          { value: 'popular', label: 'Most Popular' },
          { value: 'price', label: 'Lowest price' },
        ]}
      />,
    );
    expect(screen.getByLabelText('Sort by:')).toHaveDisplayValue(
      'Most Popular',
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('changes value with onChange and supports hint and disabled', async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <SelectField
        label="Duration"
        options={options}
        hint="Trip length"
        onChange={onChange}
      />,
    );
    const select = screen.getByLabelText('Duration');
    expect(select).toHaveAccessibleDescription('Trip length');
    await userEvent.selectOptions(select, 'short');
    expect(onChange).toHaveBeenCalled();
    expect(select).toHaveValue('short');
    rerender(<SelectField label="Duration" options={options} disabled />);
    expect(screen.getByLabelText('Duration')).toBeDisabled();
  });
});
