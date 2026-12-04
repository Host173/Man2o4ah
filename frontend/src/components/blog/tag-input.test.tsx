import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { TagInput } from './tag-input';

function ControlledTagInput({ initial = [] }: { initial?: string[] }) {
  const [tags, setTags] = useState<string[]>(initial);
  return <TagInput value={tags} onChange={setTags} />;
}

describe('TagInput', () => {
  it('normalizes tags (trim, lowercase, dedupe, ignores whitespace-only) and removes via Backspace or button', async () => {
    const user = userEvent.setup();
    render(<ControlledTagInput />);

    const input = screen.getByLabelText('Tags');

    await user.type(input, '   {Enter}');
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);

    await user.type(input, '  Cairo {Enter}');
    expect(screen.getByText('cairo')).toBeInTheDocument();
    expect(screen.getByText('1/5')).toBeInTheDocument();

    // Duplicate after normalization is ignored
    await user.type(input, 'CAIRO,');
    expect(screen.queryAllByRole('listitem')).toHaveLength(1);
    expect(
      screen.getByText('Tag "cairo" is already added.'),
    ).toBeInTheDocument();

    // Comma adds another tag
    await user.type(input, 'Luxor,');
    expect(screen.getByText('luxor')).toBeInTheDocument();
    expect(screen.getByText('2/5')).toBeInTheDocument();

    // Backspace in empty input removes last tag
    await user.keyboard('{Backspace}');
    expect(screen.queryByText('luxor')).not.toBeInTheDocument();
    expect(screen.getByText('1/5')).toBeInTheDocument();

    // Remove button works
    await user.click(screen.getByRole('button', { name: 'Remove tag cairo' }));
    expect(screen.queryByText('cairo')).not.toBeInTheDocument();
    expect(screen.getByText('0/5')).toBeInTheDocument();
  });

  it('enforces 30 code points per tag and rejects a 6th tag', async () => {
    const user = userEvent.setup();
    render(<ControlledTagInput initial={['one', 'two', 'three', 'four']} />);

    const input = screen.getByLabelText('Tags');

    const emoji31 = '🌍'.repeat(31);
    await user.type(input, `${emoji31}{Enter}`);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Each tag must be 30 characters or fewer.',
    );
    expect(screen.queryAllByRole('listitem')).toHaveLength(4);

    // Clear and add 30 emoji tag (valid 5th tag)
    await user.clear(input);
    const emoji30 = '🌍'.repeat(30);
    await user.type(input, `${emoji30}{Enter}`);
    expect(screen.queryAllByRole('listitem')).toHaveLength(5);
    expect(screen.getByText('5/5')).toBeInTheDocument();

    // 6th tag is rejected and announced
    await user.type(input, 'sixth{Enter}');
    expect(screen.queryAllByRole('listitem')).toHaveLength(5);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'You can add up to 5 tags.',
    );
  });
});
