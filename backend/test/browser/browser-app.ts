import {
  BadRequestException,
  Controller,
  Get,
  Inject,
  Injectable,
  Param,
  Post,
  Res,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../../src/modules/accounts/auth/decorators.js';
import { ErrorCode } from '../../src/common/errors/error-codes.js';
import { createFullApp } from '../support/full-app.js';
import type { FullApp } from '../support/full-app.js';

@Injectable()
class BrowserTestState {
  world?: FullApp;

  current(): FullApp {
    if (!this.world) {
      throw new ServiceUnavailableException({
        code: ErrorCode.RequestFailed,
        message: 'Browser test seed is not ready',
      });
    }
    return this.world;
  }
}

// Registered only by this test harness, never by AppModule or production config.
@Controller('__test')
@Public()
class BrowserTestController {
  constructor(
    @Inject(BrowserTestState) private readonly state: BrowserTestState,
  ) {}

  @Get('ready')
  ready(@Res({ passthrough: true }) response: Response): { ready: boolean } {
    const ready = Boolean(this.state.world);
    response.status(ready ? 200 : 503);
    return { ready };
  }

  @Post('payments/:intentId/:outcome')
  async payment(
    @Param('intentId') intentId: string,
    @Param('outcome') outcome: string,
  ): Promise<{ received: true }> {
    if (
      !/^pi_fake_[1-9]\d*$/.test(intentId) ||
      (outcome !== 'succeeded' && outcome !== 'failed')
    ) {
      throw new BadRequestException({
        code: ErrorCode.ValidationFailed,
        message:
          'Expected a fake PaymentIntent and succeeded or failed outcome',
      });
    }
    const world = this.state.current();
    const response = await (outcome === 'succeeded'
      ? world.webhook.paymentSucceeded(intentId)
      : world.webhook.paymentFailed(intentId));
    if (response.status !== 200) {
      throw new Error(`Test payment webhook returned ${response.status}`);
    }
    return { received: true };
  }
}

export async function createBrowserApp(listenPort = 0): Promise<FullApp> {
  const world = await createFullApp({
    listenPort,
    controllers: [BrowserTestController],
    providers: [BrowserTestState],
  });
  world.t.moduleRef.get(BrowserTestState).world = world;
  return world;
}
