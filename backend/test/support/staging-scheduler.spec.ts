import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Cron,
  Interval,
  ScheduleModule,
  SchedulerRegistry,
  Timeout,
} from '@nestjs/schedule';
import { schedulingOptions } from '../../src/config/validate.js';
import { createTestApp } from './test-app.js';
import { TEST_CONFIG } from './test-config.js';
import { HOOK_TIMEOUT } from './mongo-memory.js';

@Injectable()
class ScheduledProbe {
  @Cron('0 0 1 1 *', { name: 'probe-cron' })
  cron() {}

  @Interval('probe-interval', 3_600_000)
  interval() {}

  @Timeout('probe-timeout', 3_600_000)
  timeout() {}
}

describe.each(['true', 'false'])('STAGING_MODE=%s scheduler', (mode) => {
  it(
    'only registers background work in the live runtime',
    async () => {
      const app = await createTestApp({
        imports: [
          ScheduleModule.forRootAsync({
            inject: [ConfigService],
            useFactory: schedulingOptions,
          }),
        ],
        providers: [ScheduledProbe],
        override: (builder) =>
          builder
            .overrideProvider(ConfigService)
            .useValue(
              new ConfigService({ ...TEST_CONFIG, STAGING_MODE: mode }),
            ),
      });
      try {
        const registry = app.moduleRef.get(SchedulerRegistry);
        if (mode === 'true') {
          expect([...registry.getCronJobs().keys()]).toEqual([]);
          expect(registry.getIntervals()).toEqual([]);
          expect(registry.getTimeouts()).toEqual([]);
        } else {
          expect([...registry.getCronJobs().keys()]).toContain('probe-cron');
          expect(registry.getIntervals()).toContain('probe-interval');
          expect(registry.getTimeouts()).toContain('probe-timeout');
        }
      } finally {
        await app.close();
      }
    },
    HOOK_TIMEOUT,
  );
});
