import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { TextArea } from './text-area';

describe('TextArea', () => {
  it('ties the visible label to the textarea', async () => {
    const { container } = render(<TextArea label="Comment" name="body" />);
    const textarea = screen.getByLabelText('Comment');
    expect(textarea.tagName.toLowerCase()).toBe('textarea');
    expect(textarea).toHaveAttribute('name', 'body');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('with error: aria-invalid, an alert message, and aria-describedby includes the error id', async () => {
    const { container } = render(
      <TextArea label="Comment" hint="Be kind" error="Too long" />,
    );
    const textarea = screen.getByLabelText('Comment');
    const alert = screen.getByRole('alert');
    expect(textarea).toHaveAttribute('aria-invalid', 'true');
    expect(alert).toHaveTextContent('Too long');
    expect(textarea.getAttribute('aria-describedby')?.split(' ')).toContain(
      alert.id,
    );
    expect(textarea).toHaveAccessibleDescription('Be kind Too long');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('accepts text and can be disabled', async () => {
    const { rerender } = render(<TextArea label="Notes" />);
    await userEvent.type(screen.getByLabelText('Notes'), 'Line');
    expect(screen.getByLabelText('Notes')).toHaveValue('Line');
    rerender(<TextArea label="Notes" disabled />);
    expect(screen.getByLabelText('Notes')).toBeDisabled();
  });
});
