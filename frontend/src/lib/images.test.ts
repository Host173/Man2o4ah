// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatBytes, IMAGE_RULES, validateImageFile } from './images';

const file = (name: string, type: string, size: number) =>
  new File([new Uint8Array(size)], name, { type });

describe('validateImageFile', () => {
  it.each([
    ['a.jpg', 'image/jpeg'],
    ['a.jpeg', 'image/jpeg'],
    ['a.png', 'image/png'],
    ['PHOTO.JPG', 'image/jpeg'],
  ])('accepts %s', (name, type) => {
    expect(validateImageFile(file(name, type, 10))).toBeNull();
  });

  it('rejects a gif by type and extension', () => {
    expect(validateImageFile(file('x.gif', 'image/gif', 10))).toBe(
      "x.gif isn't a JPG or PNG image.",
    );
  });

  it('rejects an image/png file named x.gif (extension must match too)', () => {
    expect(validateImageFile(file('x.gif', 'image/png', 10))).toBe(
      "x.gif isn't a JPG or PNG image.",
    );
  });

  it('rejects x.png whose type is image/gif', () => {
    expect(validateImageFile(file('x.png', 'image/gif', 10))).toBe(
      "x.png isn't a JPG or PNG image.",
    );
  });

  it('rejects an empty file', () => {
    expect(validateImageFile(file('a.png', 'image/png', 0))).toBe(
      'a.png is empty.',
    );
  });

  it('accepts exactly 5 MB and rejects one byte more', () => {
    expect(
      validateImageFile(file('a.png', 'image/png', IMAGE_RULES.maxBytes)),
    ).toBeNull();
    expect(
      validateImageFile(file('a.png', 'image/png', IMAGE_RULES.maxBytes + 1)),
    ).toBe('a.png is 5.0 MB; images can be at most 5 MB.');
  });

  it('shows the size with one decimal', () => {
    expect(
      validateImageFile(file('big.jpg', 'image/jpeg', 6 * 1024 * 1024)),
    ).toBe('big.jpg is 6.0 MB; images can be at most 5 MB.');
  });
});

describe('formatBytes', () => {
  it('uses B, KB and MB', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});

describe('parity with the backend rules', () => {
  const source = readFileSync(
    join(__dirname, '../../../backend/src/modules/storage/image-rules.ts'),
    'utf8',
  );

  it('has the same byte limit', () => {
    const match = /MAX_IMAGE_BYTES\s*=\s*(\d+)\s*\*\s*1024\s*\*\s*1024/.exec(
      source,
    );
    expect(match).not.toBeNull();
    expect(Number(match?.[1]) * 1024 * 1024).toBe(IMAGE_RULES.maxBytes);
  });

  it('has the same MIME types', () => {
    const block =
      /ALLOWED_IMAGE_TYPES\s*=\s*\{([^}]*)\}/.exec(source)?.[1] ?? '';
    const types = [...block.matchAll(/'([a-z]+\/[a-z]+)'\s*:/g)].map(
      (m) => m[1],
    );
    expect(types.sort()).toEqual([...IMAGE_RULES.types].sort());
  });

  it('has the same image limit per item', () => {
    const match = /MAX_IMAGES_PER_ITEM\s*=\s*(\d+)/.exec(source);
    expect(Number(match?.[1])).toBe(IMAGE_RULES.maxPerItem);
  });
});
