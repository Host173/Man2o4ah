import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import type { TravelerCounts } from './travelers';
import { TravelersPicker } from './travelers-picker';

function Harness({
  initial,
  onChange,
}: {
  initial: TravelerCounts;
  onChange?: (value: TravelerCounts) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <TravelersPicker
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

async function open(initial: TravelerCounts, onChange = vi.fn()) {
  const user = userEvent.setup();
  const utils = render(<Harness initial={initial} onChange={onChange} />);
  const trigger = screen.getByRole('button', { name: /Travellers/ });
  await user.click(trigger);
  return { user, trigger, onChange, ...utils };
}

const button = (name: string) => screen.getByRole('button', { name });

describe('TravelersPicker', () => {
  it('opens a dialog with three rows and moves focus into it', async () => {
    const { trigger } = await open({ adults: 1, children: 0, infants: 0 });
    expect(trigger).toHaveAccessibleName('Travellers 1 adult');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const dialog = screen.getByRole('dialog', { name: 'Travellers' });
    expect(dialog).toHaveTextContent('Adults12+');
    expect(dialog).toHaveTextContent('Children2–11');
    expect(dialog).toHaveTextContent('InfantsUnder 2');
    expect(button('Remove an adult')).toHaveFocus();
  });

  it('stops adults and children at 9', async () => {
    const { user, onChange } = await open({
      adults: 5,
      children: 4,
      infants: 0,
    });
    expect(button('Add an adult')).toHaveAttribute('aria-disabled', 'true');
    expect(button('Add a child')).toHaveAttribute('aria-disabled', 'true');
    await user.click(button('Add an adult'));
    expect(onChange).not.toHaveBeenCalled();
    await user.click(button('Remove a child'));
    expect(button('Add an adult')).not.toHaveAttribute('aria-disabled');
  });

  it('counts infants towards the 9', async () => {
    await open({ adults: 5, children: 0, infants: 4 });
    expect(button('Add an infant')).toHaveAttribute('aria-disabled', 'true');
    expect(button('Add an adult')).toHaveAttribute('aria-disabled', 'true');
    expect(button('Add a child')).toHaveAttribute('aria-disabled', 'true');
  });

  it('stops infants at the number of adults', async () => {
    const { user, onChange } = await open({
      adults: 2,
      children: 0,
      infants: 2,
    });
    expect(button('Add an infant')).toHaveAttribute('aria-disabled', 'true');
    await user.click(button('Add an infant'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps one adult, and never fewer adults than infants', async () => {
    await open({ adults: 1, children: 0, infants: 0 });
    expect(button('Remove an adult')).toHaveAttribute('aria-disabled', 'true');
  });

  it('blocks removing an adult that an infant needs', async () => {
    const { user } = await open({ adults: 2, children: 0, infants: 2 });
    expect(button('Remove an adult')).toHaveAttribute('aria-disabled', 'true');
    await user.click(button('Remove an infant'));
    expect(button('Remove an adult')).not.toHaveAttribute('aria-disabled');
  });

  it('updates the counts and the trigger label', async () => {
    const { user, trigger, onChange } = await open({
      adults: 1,
      children: 0,
      infants: 0,
    });
    await user.click(button('Add an adult'));
    await user.click(button('Add a child'));
    await user.click(button('Add an infant'));
    expect(onChange).toHaveBeenLastCalledWith({
      adults: 2,
      children: 1,
      infants: 1,
    });
    expect(screen.getAllByRole('status').map((s) => s.textContent)).toEqual([
      '2 adults',
      '1 child',
      '1 infant',
    ]);
    await user.click(button('Done'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAccessibleName(
      'Travellers 2 adults, 1 child, 1 infant',
    );
  });

  it('closes on Escape and returns focus', async () => {
    const { user, trigger } = await open({
      adults: 1,
      children: 0,
      infants: 0,
    });
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('shows an error under the trigger', () => {
    render(
      <TravelersPicker
        value={{ adults: 1, children: 0, infants: 0 }}
        onChange={() => {}}
        error="Each infant needs an adult"
      />,
    );
    expect(
      screen.getByRole('button', { name: /Travellers/ }),
    ).toHaveAccessibleDescription('Each infant needs an adult');
  });

  it('has no axe violations when open', async () => {
    const { container } = await open({ adults: 1, children: 0, infants: 0 });
    expect(await axe(container)).toHaveNoViolations();
  });
});
