import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { CheckboxRow } from './checkbox-row';

describe('CheckboxRow', () => {
  it('is a native checkbox named by its label', async () => {
    const { container } = render(<CheckboxRow label="Travel insurance" />);
    const checkbox = screen.getByRole('checkbox', { name: 'Travel insurance' });
    expect(checkbox).not.toBeChecked();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('toggles when the row text is clicked', async () => {
    render(<CheckboxRow label="Travel insurance" />);
    await userEvent.click(screen.getByText('Travel insurance'));
    expect(
      screen.getByRole('checkbox', { name: 'Travel insurance' }),
    ).toBeChecked();
    await userEvent.click(screen.getByText('Travel insurance'));
    expect(
      screen.getByRole('checkbox', { name: 'Travel insurance' }),
    ).not.toBeChecked();
  });

  it('toggles with Space when focused', async () => {
    render(<CheckboxRow label="Airport transfer" />);
    await userEvent.tab();
    const checkbox = screen.getByRole('checkbox', { name: 'Airport transfer' });
    expect(checkbox).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(checkbox).toBeChecked();
  });

  it('describes the checkbox with its description', async () => {
    const { container } = render(
      <CheckboxRow
        label="Breakfast"
        description="Served 7 to 10"
        defaultChecked
      />,
    );
    const checkbox = screen.getByRole('checkbox', { name: 'Breakfast' });
    expect(checkbox).toBeChecked();
    expect(checkbox).toHaveAccessibleDescription('Served 7 to 10');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('disabled does not toggle', async () => {
    render(<CheckboxRow label="Locked" disabled />);
    await userEvent.click(screen.getByText('Locked'));
    const checkbox = screen.getByRole('checkbox', { name: 'Locked' });
    expect(checkbox).toBeDisabled();
    expect(checkbox).not.toBeChecked();
  });

  it('with error: aria-invalid and an alert', () => {
    render(
      <CheckboxRow
        label="I accept the terms"
        error="Accept the terms to continue"
      />,
    );
    const checkbox = screen.getByRole('checkbox', {
      name: 'I accept the terms',
    });
    expect(checkbox).toHaveAttribute('aria-invalid', 'true');
    expect(checkbox.getAttribute('aria-describedby')).toContain(
      screen.getByRole('alert').id,
    );
  });
});
