import { Controller, Get, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { InjectConnection } from '@nestjs/mongoose';
import type { Response } from 'express';
import type { Connection } from 'mongoose';
import { Public } from '../modules/accounts/auth/decorators.js';

/** Open to everyone: uptime checks don't log in. */
@Public()
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly config: ConfigService,
  ) {}

  @Get()
  check(@Res({ passthrough: true }) res: Pick<Response, 'setHeader'>) {
    res.setHeader(
      'X-Backend-Release',
      this.config.get<string>('APP_RELEASE_SHA') ?? 'local',
    );
    res.setHeader(
      'X-Staging-Mode',
      this.config.get<string>('STAGING_MODE') === 'true' ? 'true' : 'false',
    );
    return {
      status: 'ok',
      database: this.connection.readyState === 1 ? 'up' : 'down',
    };
  }
}
