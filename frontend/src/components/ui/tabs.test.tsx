import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { Tabs, tabPanelProps } from './tabs';

const TABS = [
  { id: 'upcoming', label: 'Upcoming', count: 2 },
  { id: 'past', label: 'Past' },
  { id: 'cancelled', label: 'Cancelled' },
];

function Harness({ onSelect }: { onSelect?: (id: string) => void }) {
  const [selected, setSelected] = useState('upcoming');
  return (
    <>
      <Tabs
        aria-label="Bookings"
        tabs={TABS}
        selectedId={selected}
        onSelect={(id) => {
          onSelect?.(id);
          setSelected(id);
        }}
      />
      {TABS.map((tab) => (
        <div
          key={tab.id}
          {...tabPanelProps(tab.id)}
          hidden={tab.id !== selected}
        >
          Panel {tab.label}
        </div>
      ))}
    </>
  );
}

describe('Tabs', () => {
  it('follows the tabs pattern and links tabs to panels', async () => {
    const { container } = render(<Harness />);
    expect(
      screen.getByRole('tablist', { name: 'Bookings' }),
    ).toBeInTheDocument();
    const upcoming = screen.getByRole('tab', { name: 'Upcoming 2' });
    expect(upcoming).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Past' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
    const panel = screen.getByRole('tabpanel', { name: 'Upcoming 2' });
    expect(upcoming).toHaveAttribute('aria-controls', panel.id);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('only the selected tab is in the tab order', async () => {
    render(<Harness />);
    await userEvent.tab();
    expect(screen.getByRole('tab', { name: 'Upcoming 2' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('tabpanel')).toHaveFocus();
    expect(screen.getByRole('tab', { name: 'Past' })).toHaveAttribute(
      'tabindex',
      '-1',
    );
  });

  it('ArrowRight, ArrowLeft, Home and End move focus and call onSelect', async () => {
    const onSelect = vi.fn();
    render(<Harness onSelect={onSelect} />);
    await userEvent.tab();

    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Past' })).toHaveFocus();
    expect(onSelect).toHaveBeenLastCalledWith('past');

    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Upcoming 2' })).toHaveFocus();
    expect(onSelect).toHaveBeenLastCalledWith('upcoming');

    await userEvent.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Cancelled' })).toHaveFocus();
    expect(onSelect).toHaveBeenLastCalledWith('cancelled');

    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Upcoming 2' })).toHaveFocus();

    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Cancelled' })).toHaveFocus();

    await userEvent.keyboard('{Home}');
    expect(screen.getByRole('tab', { name: 'Upcoming 2' })).toHaveFocus();
    expect(onSelect).toHaveBeenLastCalledWith('upcoming');
    expect(screen.getByRole('tab', { name: 'Upcoming 2' })).toHaveAttribute(
      'tabindex',
      '0',
    );
  });

  it('clicking a tab selects it', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('tab', { name: 'Cancelled' }));
    expect(screen.getByRole('tab', { name: 'Cancelled' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel Cancelled');
  });

  it('tabPanelProps returns matching ids', () => {
    expect(tabPanelProps('rooms')).toEqual({
      id: 'tabpanel-rooms',
      role: 'tabpanel',
      'aria-labelledby': 'tab-rooms',
      tabIndex: 0,
    });
  });
});
