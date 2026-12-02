import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Search } from 'lucide-react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { TextField } from './text-field';

describe('TextField', () => {
  it('ties the visible label to the input', async () => {
    const { container } = render(
      <TextField label="Email" type="email" name="email" />,
    );
    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('type', 'email');
    expect(input).toHaveAttribute('name', 'email');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('uses a given id and forwards the ref', () => {
    const ref = createRef<HTMLInputElement>();
    render(<TextField label="City" id="city" ref={ref} />);
    expect(screen.getByLabelText('City')).toHaveAttribute('id', 'city');
    expect(ref.current).toBe(screen.getByLabelText('City'));
  });

  it('describes the input with its hint', () => {
    render(<TextField label="Password" hint="At least 8 characters" />);
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(
      'At least 8 characters',
    );
  });

  it('with error: aria-invalid, an alert message, and aria-describedby includes the error id', async () => {
    const { container } = render(
      <TextField
        label="Email"
        hint="We send the ticket here"
        error="Enter a valid email"
      />,
    );
    const input = screen.getByLabelText('Email');
    const alert = screen.getByRole('alert');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(alert).toHaveTextContent('Enter a valid email');
    expect(input.getAttribute('aria-describedby')?.split(' ')).toContain(
      alert.id,
    );
    expect(input).toHaveAccessibleDescription(
      'We send the ticket here Enter a valid email',
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('keeps a caller aria-describedby', () => {
    render(
      <>
        <p id="extra">Extra</p>
        <TextField label="Name" aria-describedby="extra" error="Required" />
      </>,
    );
    const ids = screen
      .getByLabelText('Name')
      .getAttribute('aria-describedby')
      ?.split(' ');
    expect(ids).toContain('extra');
    expect(ids).toHaveLength(2);
  });

  it('supports required, disabled and typing', async () => {
    const { rerender } = render(<TextField label="Name" required />);
    const input = screen.getByLabelText('Name');
    expect(input).toBeRequired();
    await userEvent.type(input, 'Sample');
    expect(input).toHaveValue('Sample');
    rerender(<TextField label="Name" disabled />);
    expect(screen.getByLabelText('Name')).toBeDisabled();
  });

  it('renders a decorative start icon', async () => {
    const { container } = render(
      <TextField label="Search" iconStart={Search} />,
    );
    expect(container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
