import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { createTestApp } from '../../test/support/test-app.js';
import type { TestApp } from '../../test/support/test-app.js';
import { HOOK_TIMEOUT } from '../../test/support/mongo-memory.js';
import { HealthModule } from './health.module.js';

describe('Health deployment headers', () => {
  it.each(['true', 'false'])(
    'reports staging=%s and the release from an env file loaded after controller import',
    async (mode) => {
      const directory = mkdtempSync(join(tmpdir(), 'health-config-'));
      const envFilePath = join(directory, 'runtime.env');
      const release = 'a'.repeat(40);
      let testApp: TestApp | undefined;
      vi.stubEnv('STAGING_MODE', undefined);
      vi.stubEnv('APP_RELEASE_SHA', undefined);
      try {
        writeFileSync(
          envFilePath,
          `STAGING_MODE=${mode}\nAPP_RELEASE_SHA=${release}\n`,
        );
        const configModule = await ConfigModule.forRoot({ envFilePath });
        testApp = await createTestApp({
          imports: [configModule, HealthModule],
        });
        const config = testApp.moduleRef.get(ConfigService);
        expect(config.get('STAGING_MODE')).toBe(mode);
        expect(config.get('APP_RELEASE_SHA')).toBe(release);

        await testApp
          .http()
          .get('/api/health')
          .expect(200)
          .expect('X-Staging-Mode', mode)
          .expect('X-Backend-Release', release)
          .expect({ status: 'ok', database: 'up' });
      } finally {
        try {
          await testApp?.close();
        } finally {
          vi.unstubAllEnvs();
          rmSync(directory, { recursive: true, force: true });
        }
      }
    },
    HOOK_TIMEOUT,
  );
});
