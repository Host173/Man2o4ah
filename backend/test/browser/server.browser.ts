import { afterAll, test } from 'vitest';
import { createBrowserApp } from './browser-app.js';
import type { FullApp } from '../support/full-app.js';

let world: FullApp | undefined;
afterAll(async () => world?.t.close());

test('serve the isolated backend until Playwright shuts it down', async () => {
  world = await createBrowserApp(4100);
  console.log('Browser test backend ready on http://127.0.0.1:4100');
  await new Promise<void>((resolve) => {
    process.once('SIGINT', resolve);
    process.once('SIGTERM', resolve);
  });
});
