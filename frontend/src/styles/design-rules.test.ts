import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * DESIGN.md section 3.3: no raw colors outside src/styles/tokens.css. Scans every CSS file under
 * src/ and every TSX file under src/components/ and src/app/. `color-mix()` with tokens is fine.
 */
const SRC = join(__dirname, '..');
const TOKENS = join(SRC, 'styles', 'tokens.css');

const RULES: { name: string; pattern: RegExp }[] = [
  // `#` + exactly 3, 4, 6 or 8 hex digits, then a non-word character (or the end of the line).
  {
    name: 'hex color',
    pattern: /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?!\w)/,
  },
  { name: 'rgb()/rgba()', pattern: /\brgba?\(/i },
  { name: 'hsl()/hsla()', pattern: /\bhsla?\(/i },
];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function filesToCheck(): string[] {
  const all = walk(SRC);
  const css = all.filter((file) => file.endsWith('.css') && file !== TOKENS);
  const tsx = all.filter(
    (file) =>
      file.endsWith('.tsx') &&
      (file.startsWith(join(SRC, 'components') + sep) ||
        file.startsWith(join(SRC, 'app') + sep)),
  );
  return [...css, ...tsx];
}

function findRawColors(files: string[]): string[] {
  const problems: string[] = [];
  for (const file of files) {
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, index) => {
        for (const rule of RULES) {
          if (rule.pattern.test(line)) {
            problems.push(
              `${relative(SRC, file)}:${index + 1} uses a raw ${rule.name}: ${line.trim()}`,
            );
          }
        }
      });
  }
  return problems;
}

describe('design rules', () => {
  it('scans the component and global styles', () => {
    const files = filesToCheck().map((file) =>
      relative(SRC, file).split(sep).join('/'),
    );
    expect(files).toContain('app/globals.css');
    expect(files).toContain('components/ui/button.module.css');
    expect(files).not.toContain('styles/tokens.css');
  });

  it('uses no raw colors outside src/styles/tokens.css', () => {
    const problems = findRawColors(filesToCheck());
    expect(
      problems,
      `Use var(--color-*) tokens instead:\n${problems.join('\n')}`,
    ).toEqual([]);
  });
});
