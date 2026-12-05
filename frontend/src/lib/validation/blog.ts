import { z } from 'zod';

export const TITLE_MAX = 150;
export const BODY_MAX = 20000;
export const TAG_MAX_LENGTH = 30;
export const MAX_TAGS = 5;

export function codePointLength(value: string): number {
  return Array.from(value).length;
}

export function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase();
}

export function normalizeTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const normalized = normalizeTag(raw);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

export const postFormSchema = z.object({
  title: z
    .string()
    .transform((val) => val.trim())
    .refine((val) => codePointLength(val) >= 1, {
      message: 'Title is required.',
    })
    .refine((val) => codePointLength(val) <= TITLE_MAX, {
      message: `Title must be ${TITLE_MAX} characters or fewer.`,
    }),
  body: z
    .string()
    .refine((val) => codePointLength(val) >= 1 && /\S/.test(val), {
      message: 'Body is required.',
    })
    .refine((val) => codePointLength(val) <= BODY_MAX, {
      message: `Body must be ${BODY_MAX.toLocaleString('en')} characters or fewer.`,
    }),
  tags: z
    .array(
      z
        .string()
        .transform((val) => normalizeTag(val))
        .refine((val) => codePointLength(val) >= 1, {
          message: 'Tag cannot be empty.',
        })
        .refine((val) => codePointLength(val) <= TAG_MAX_LENGTH, {
          message: `Each tag must be ${TAG_MAX_LENGTH} characters or fewer.`,
        }),
    )
    .max(MAX_TAGS, {
      message: `You can add up to ${MAX_TAGS} tags.`,
    }),
});

export type PostFormValues = z.infer<typeof postFormSchema>;
