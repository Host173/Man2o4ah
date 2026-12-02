import { spawnSync } from 'node:child_process';

const result = spawnSync(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'build'],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      BACKEND_URL: 'http://127.0.0.1:4100',
      ENABLE_COMPONENT_PREVIEW: '1',
    },
  },
);
if (result.error) throw result.error;
if (result.signal) throw new Error(`Next build terminated by ${result.signal}`);
process.exitCode = result.status ?? 1;
