import { Module } from '@nestjs/common';
import type { INestApplicationContext } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { upgradeFlightChangeIndexes } from './flight-change-indexes.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGODB_URI'),
        autoIndex: false,
        autoCreate: false,
      }),
    }),
  ],
})
class FlightChangeIndexUpgradeModule {}

let app: INestApplicationContext | undefined;
try {
  app = await NestFactory.createApplicationContext(
    FlightChangeIndexUpgradeModule,
    { logger: false, abortOnError: false },
  );
  await upgradeFlightChangeIndexes(app.get<Connection>(getConnectionToken()));
  console.log('FLT-27 payment and refund indexes upgraded.');
} catch {
  console.error(
    'FLT-27 index upgrade failed. Keep writers stopped and inspect database indexes before retrying.',
  );
  process.exitCode = 1;
} finally {
  await app?.close();
}
