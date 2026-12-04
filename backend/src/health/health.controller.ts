import { Controller, Get, Header } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { Public } from '../modules/accounts/auth/decorators.js';

/** Open to everyone: uptime checks don't log in. */
@Public()
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  @Get()
  @Header('X-Backend-Release', process.env.APP_RELEASE_SHA ?? 'local')
  @Header(
    'X-Staging-Mode',
    process.env.STAGING_MODE === 'true' ? 'true' : 'false',
  )
  check() {
    return {
      status: 'ok',
      database: this.connection.readyState === 1 ? 'up' : 'down',
    };
  }
}
