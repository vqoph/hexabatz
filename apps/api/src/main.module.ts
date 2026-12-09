import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { EventEmitterModule } from '@nestjs/event-emitter';
import configuration from '@/configuration';
import { InfraModule } from '@/infra/infra.module';
import { InfraAuthModule } from '@/infra/auth/auth.module';
import { AppModule } from '@/app/app.module';
import { ApiModule } from '@/api/api.module';
import { SecurityModule } from '@/infra/security/security.module';
import { AuthCookiesInterceptor } from '@/api/common/interceptors/auth-cookies.interceptor';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['.env', '../../.env'],
    }),
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      global: true,
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('jwt.secret'),
        signOptions: {
          expiresIn: configService.get<number>('jwt.expiresIn'),
        },
      }),
      inject: [ConfigService],
    }),
    EventEmitterModule.forRoot(),
    InfraModule,
    InfraAuthModule,
    AppModule,
    ApiModule,
    SecurityModule,
  ],
  controllers: [],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: AuthCookiesInterceptor,
    },
  ],
})
export class MainModule {}
