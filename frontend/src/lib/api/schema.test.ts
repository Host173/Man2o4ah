// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { generateApiTypes } from '../../../scripts/api-types.mjs';

describe('schema.d.ts', () => {
  it('is up to date with docs/api/openapi.json', async () => {
    const committed = readFileSync(
      fileURLToPath(new URL('./schema.d.ts', import.meta.url)),
      'utf8',
    );
    const generated = await generateApiTypes();
    expect(
      generated === committed,
      'schema.d.ts is stale: run `npm run api:types`',
    ).toBe(true);
  });
});
