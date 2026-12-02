import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { Button } from './button';
import { ConfirmDialog, Dialog } from './dialog';

function DialogHarness({ onClose }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open details</Button>
      <Dialog
        open={open}
        onClose={() => {
          onClose?.();
          setOpen(false);
        }}
        title="Trip details"
        footer={<Button onClick={() => setOpen(false)}>Done</Button>}
      >
        <p>Sample content</p>
      </Dialog>
    </>
  );
}

describe('Dialog', () => {
  it('opens with showModal and is named by its title', async () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    const { container } = render(<DialogHarness />);
    await userEvent.click(screen.getByRole('button', { name: 'Open details' }));
    expect(showModal).toHaveBeenCalledTimes(1);
    const dialog = screen.getByRole('dialog', { name: 'Trip details' });
    expect(dialog).toHaveAttribute('open');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Trip details' }),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    showModal.mockRestore();
  });

  it('Escape calls onClose and focus returns to the opener', async () => {
    const onClose = vi.fn();
    render(<DialogHarness onClose={onClose} />);
    const opener = screen.getByRole('button', { name: 'Open details' });
    await userEvent.click(opener);
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('the close button and a backdrop click call onClose', async () => {
    const onClose = vi.fn();
    render(<DialogHarness onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Open details' }));
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: 'Open details' }));
    await userEvent.click(screen.getByRole('dialog'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('clicks inside the content do not close it', async () => {
    const onClose = vi.fn();
    render(<DialogHarness onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Open details' }));
    await userEvent.click(screen.getByText('Sample content'));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('locks body scroll while open', async () => {
    render(<DialogHarness />);
    await userEvent.click(screen.getByRole('button', { name: 'Open details' }));
    expect(document.documentElement.style.overflow).toBe('hidden');
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(document.documentElement.style.overflow).toBe('');
  });
});

function ConfirmHarness({
  destructive = false,
  loading = false,
  onConfirm = () => {},
  onCancel = () => {},
}: {
  destructive?: boolean;
  loading?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Cancel booking</Button>
      <ConfirmDialog
        open={open}
        title="Cancel this booking?"
        message="Sample message"
        confirmLabel="Cancel Booking"
        cancelLabel="Keep Booking"
        destructive={destructive}
        loading={loading}
        onConfirm={onConfirm}
        onCancel={() => {
          onCancel();
          setOpen(false);
        }}
      >
        <p>Sample refund preview</p>
      </ConfirmDialog>
    </>
  );
}

describe('ConfirmDialog', () => {
  it('shows the message, extra content and both actions', async () => {
    const { container } = render(<ConfirmHarness />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Cancel booking' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Cancel this booking?' });
    expect(dialog).toHaveTextContent('Sample message');
    expect(dialog).toHaveTextContent('Sample refund preview');
    expect(
      screen.getByRole('button', { name: 'Keep Booking' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Cancel Booking' }),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('destructive: initial focus is on Cancel', async () => {
    render(<ConfirmHarness destructive />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Cancel booking' }),
    );
    expect(screen.getByRole('button', { name: 'Keep Booking' })).toHaveFocus();
  });

  it('confirm calls onConfirm; cancel calls onCancel', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmHarness onConfirm={onConfirm} onCancel={onCancel} />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Cancel booking' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Cancel Booking' }),
    );
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Keep Booking' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('loading: spinner on confirm and Escape is ignored', async () => {
    const onCancel = vi.fn();
    render(<ConfirmHarness destructive loading onCancel={onCancel} />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Cancel booking' }),
    );
    const confirm = screen.getByRole('button', { name: 'Cancel Booking' });
    expect(confirm).toHaveAttribute('aria-busy', 'true');
    expect(confirm).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
