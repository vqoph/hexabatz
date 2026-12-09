import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { getOrmConfig } from '@/orm.config';
import { RepositoriesModule } from '@/infra/repositories/repositories.module';
import { EventsModule } from '@/infra/events/events.module';

@Module({
  imports: [
    ConfigModule,
    MikroOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => getOrmConfig(configService),
      inject: [ConfigService],
    }),
    RepositoriesModule,
    EventsModule,
  ],
  exports: [RepositoriesModule, EventsModule],
})
export class InfraModule {}
