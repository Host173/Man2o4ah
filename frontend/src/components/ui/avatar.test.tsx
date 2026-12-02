import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { Avatar } from './avatar';

describe('Avatar', () => {
  it('without a photo shows initials and is named by the name', async () => {
    const { container } = render(<Avatar name="Sample Member Name" />);
    const avatar = screen.getByRole('img', { name: 'Sample Member Name' });
    expect(avatar).toHaveTextContent('SM');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('uses one initial for a single word', () => {
    render(<Avatar name="sample" size={24} />);
    expect(screen.getByRole('img', { name: 'sample' })).toHaveTextContent('S');
  });

  it('with a photo renders a lazy img with the name as alt', async () => {
    const { container } = render(
      <Avatar name="Sample Member" src="/dev/avatar.svg" ring />,
    );
    const image = screen.getByRole('img', { name: 'Sample Member' });
    expect(image.tagName.toLowerCase()).toBe('img');
    expect(image).toHaveAttribute('src', '/dev/avatar.svg');
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(await axe(container)).toHaveNoViolations();
  });
});
