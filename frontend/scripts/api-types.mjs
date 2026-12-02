// Generates src/lib/api/schema.d.ts from the committed docs/api/openapi.json.
// Used by `npm run api:types` and by src/lib/api/schema.test.ts (the "types are up to date" check).
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import openapiTS, { astToString } from 'openapi-typescript';

const SPEC = new URL('../../docs/api/openapi.json', import.meta.url);
const OUT = new URL('../src/lib/api/schema.d.ts', import.meta.url);

const HEADER = [
  '// Generated from docs/api/openapi.json by `npm run api:types`.',
  '// Do not edit: change the backend DTOs, export the spec, then regenerate.',
  '// Source of truth: docs/ai/skills/travel-platform/references/api-contract.md §4.',
].join('\n');

export async function generateApiTypes() {
  const spec = JSON.parse(await readFile(SPEC, 'utf8'));
  const ast = await openapiTS(spec);
  return `${HEADER}\n\n${astToString(ast)}`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await writeFile(OUT, await generateApiTypes());
  console.log(`Wrote ${fileURLToPath(OUT)}`);
}
