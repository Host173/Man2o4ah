import { describe, expect, it } from 'vitest';
import {
  BODY_MAX,
  TAG_MAX_LENGTH,
  TITLE_MAX,
  normalizeTags,
  postFormSchema,
} from './blog';

describe('postFormSchema', () => {
  it('validates title boundaries in code points including emoji', () => {
    expect(
      postFormSchema.safeParse({ title: '', body: 'Valid body', tags: [] })
        .success,
    ).toBe(false);

    expect(
      postFormSchema.safeParse({
        title: '   \n\t  ',
        body: 'Valid body',
        tags: [],
      }).success,
    ).toBe(false);

    expect(
      postFormSchema.safeParse({ title: 'A', body: 'Valid body', tags: [] })
        .success,
    ).toBe(true);

    const emoji150 = '🌍'.repeat(TITLE_MAX);
    expect(emoji150.length).toBe(300); // UTF-16 length is 300, code point count is 150
    expect(
      postFormSchema.safeParse({
        title: emoji150,
        body: 'Valid body',
        tags: [],
      }).success,
    ).toBe(true);

    const emoji151 = '🌍'.repeat(TITLE_MAX + 1);
    expect(
      postFormSchema.safeParse({
        title: emoji151,
        body: 'Valid body',
        tags: [],
      }).success,
    ).toBe(false);
  });

  it('validates body boundaries in code points and rejects whitespace-only', () => {
    expect(
      postFormSchema.safeParse({ title: 'Title', body: '', tags: [] }).success,
    ).toBe(false);

    expect(
      postFormSchema.safeParse({ title: 'Title', body: '   \n ', tags: [] })
        .success,
    ).toBe(false);

    expect(
      postFormSchema.safeParse({ title: 'Title', body: 'x', tags: [] }).success,
    ).toBe(true);

    expect(
      postFormSchema.safeParse({
        title: 'Title',
        body: 'a'.repeat(BODY_MAX),
        tags: [],
      }).success,
    ).toBe(true);

    expect(
      postFormSchema.safeParse({
        title: 'Title',
        body: 'a'.repeat(BODY_MAX + 1),
        tags: [],
      }).success,
    ).toBe(false);
  });

  it('normalizes tags and enforces 30 code points and max 5 tags', () => {
    expect(
      normalizeTags(['  Cairo ', 'cairo', '   ', 'Egypt', 'EGYPT']),
    ).toEqual(['cairo', 'egypt']);

    const tag30 = '🧭'.repeat(TAG_MAX_LENGTH);
    expect(
      postFormSchema.safeParse({
        title: 'Title',
        body: 'Body',
        tags: [tag30],
      }).success,
    ).toBe(true);

    const tag31 = '🧭'.repeat(TAG_MAX_LENGTH + 1);
    expect(
      postFormSchema.safeParse({
        title: 'Title',
        body: 'Body',
        tags: [tag31],
      }).success,
    ).toBe(false);

    expect(
      postFormSchema.safeParse({
        title: 'Title',
        body: 'Body',
        tags: ['a', 'b', 'c', 'd', 'e', 'f'],
      }).success,
    ).toBe(false);
  });
});
