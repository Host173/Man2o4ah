import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

function ExampleForm() {
  const [submitted, setSubmitted] = useState(false);
  return (
    <form
      aria-label="Example"
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
      }}
    >
      <label htmlFor="name">Name</label>
      <input id="name" required disabled={submitted} />
      <button disabled={submitted}>Continue</button>
      {submitted && <p role="status">Saved</p>}
    </form>
  );
}

it('supports labelled fields, keyboard submission and success feedback', async () => {
  const user = userEvent.setup();
  render(<ExampleForm />);
  await user.tab();
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
  await user.keyboard('Traveller');
  await user.tab();
  await user.keyboard('{Enter}');
  expect(screen.getByRole('status')).toHaveTextContent('Saved');
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
});
