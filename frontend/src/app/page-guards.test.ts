// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { isPublicPath } from '../lib/routes';

// Rule: every page.(tsx|ts|jsx|js) that is not public must call requireUser( or requireRole( (frontend.md §5).

type PageFile = { file: string; source: string };

/** `src/app/(auth)/blog/[id]/edit/page.tsx` → `/blog/abc/edit`. */
export function pageUrl(file: string): string {
  const segments = file
    .split('/')
    .slice(0, -1)
    .filter((s) => !/^\(.+\)$/.test(s) && !s.startsWith('@'))
    .map((s) => (/^\[.+\]$/.test(s) ? 'abc' : s));
  return '/' + segments.join('/');
}

export function unguardedPages(pages: PageFile[]): string[] {
  return pages
    .filter((p) => !isPublicPath(pageUrl(p.file)))
    .filter((p) => !/\brequire(User|Role)\(/.test(p.source))
    .map((p) => p.file);
}

const APP_DIR = fileURLToPath(new URL('.', import.meta.url));

function appPages(): PageFile[] {
  return readdirSync(APP_DIR, { recursive: true, encoding: 'utf8' })
    .filter((f) => /^page\.[jt]sx?$/.test(f.split(sep).at(-1) ?? ''))
    .map((f) => ({
      file: relative(APP_DIR, join(APP_DIR, f)).split(sep).join('/'),
      source: readFileSync(join(APP_DIR, f), 'utf8'),
    }));
}

describe('page guards', () => {
  it('every protected page.tsx calls requireUser( or requireRole(', () => {
    const offenders = unguardedPages(appPages());
    expect(
      offenders,
      `Protected pages without a guard:\n${offenders.join('\n')}`,
    ).toEqual([]);
  });

  it('maps folders to URLs (route groups dropped, params replaced)', () => {
    expect(pageUrl('page.tsx')).toBe('/');
    expect(pageUrl('(auth)/login/page.tsx')).toBe('/login');
    expect(pageUrl('blog/[id]/edit/page.tsx')).toBe('/blog/abc/edit');
    expect(pageUrl('flights/[...slug]/page.tsx')).toBe('/flights/abc');
  });

  it('reports a protected page without a guard, passes guarded and public pages', () => {
    const pages: PageFile[] = [
      {
        file: 'bookings/page.tsx',
        source: 'export default async function P() { return null; }',
      },
      { file: 'account/page.tsx', source: 'await requireUser();' },
      {
        file: 'admin/accounts/page.tsx',
        source: "await requireRole('admin');",
      },
      {
        file: 'blog/[id]/page.tsx',
        source: 'export default function P() { return null; }',
      },
      {
        file: '(auth)/login/page.tsx',
        source: 'export default function P() { return null; }',
      },
    ];
    expect(unguardedPages(pages)).toEqual(['bookings/page.tsx']);
  });
});
