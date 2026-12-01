import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { Skeleton } from './skeleton';

describe('Skeleton', () => {
  it('is hidden from assistive technology', async () => {
    const { container } = render(
      <div aria-busy="true">
        <Skeleton />
      </div>,
    );
    expect(container.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders one bar per line for text', () => {
    const { container } = render(<Skeleton variant="text" lines={3} />);
    const group = container.firstElementChild!;
    expect(group).toHaveAttribute('aria-hidden', 'true');
    expect(group.children).toHaveLength(3);
  });

  it('applies width and height and forwards props for every variant', () => {
    for (const variant of ['text', 'card', 'block', 'circle'] as const) {
      const { getByTestId, unmount } = render(
        <Skeleton
          variant={variant}
          width={120}
          height="30px"
          data-testid="s"
        />,
      );
      const element = getByTestId('s');
      expect(element).toHaveStyle({ width: '120px', height: '30px' });
      expect(element).toHaveAttribute('aria-hidden', 'true');
      unmount();
    }
  });
});
