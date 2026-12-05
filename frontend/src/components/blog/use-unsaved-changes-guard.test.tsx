import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUnsavedChangesGuard } from './use-unsaved-changes-guard';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

function Harness({ initialDirty = false }: { initialDirty?: boolean }) {
  const [dirty, setDirty] = useState(initialDirty);
  const { dialogOpen, confirmLeave, cancelLeave, allowNextNavigation } =
    useUnsavedChangesGuard({ dirty });

  return (
    <div>
      <a href="/blog/mine">My posts</a>
      <button type="button" onClick={() => setDirty(true)}>
        Make dirty
      </button>
      <button type="button" onClick={() => allowNextNavigation()}>
        Allow save navigation
      </button>
      {dialogOpen && (
        <div role="dialog">
          <button type="button" onClick={cancelLeave}>
            Stay
          </button>
          <button type="button" onClick={confirmLeave}>
            Leave page
          </button>
        </div>
      )}
    </div>
  );
}

describe('useUnsavedChangesGuard', () => {
  beforeEach(() => {
    pushMock.mockReset();
  });

  it('prevents beforeunload only when dirty, allows after save, and cleans up on unmount', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Harness initialDirty={false} />);

    const cleanEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(cleanEvent);
    expect(cleanEvent.defaultPrevented).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Make dirty' }));
    const dirtyEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirtyEvent);
    expect(dirtyEvent.defaultPrevented).toBe(true);

    await user.click(
      screen.getByRole('button', { name: 'Allow save navigation' }),
    );
    const afterSaveEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(afterSaveEvent);
    expect(afterSaveEvent.defaultPrevented).toBe(false);

    unmount();
    const afterUnmountEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(afterUnmountEvent);
    expect(afterUnmountEvent.defaultPrevented).toBe(false);
  });

  it('intercepts internal link clicks and navigates only when confirmed', async () => {
    const user = userEvent.setup();
    render(<Harness initialDirty={true} />);

    const link = screen.getByRole('link', { name: 'My posts' });
    fireEvent.click(link);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Stay' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();

    fireEvent.click(link);
    await user.click(screen.getByRole('button', { name: 'Leave page' }));
    expect(pushMock).toHaveBeenCalledWith('/blog/mine');
  });
});
