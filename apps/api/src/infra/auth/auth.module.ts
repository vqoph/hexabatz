import { Module } from '@nestjs/common';
import { InfraModule } from '@/infra/infra.module';
import { JwtStrategy } from './jwt.strategy';
import { JwtAuthGuard } from './jwt-auth.guard';
import { GoogleStrategy } from './google.strategy';
import { GoogleAuthGuard } from './google-auth.guard';
import { SuperAdminGuard } from './super-admin.guard';
import { SuperAdminBootstrapService } from './super-admin-bootstrap.service';
import { AuthTokenPort } from '@/app/auth/ports/auth-token.port';
import { JwtTokenAdapter } from './adapters/jwt-token.adapter';
import { PasswordHasherPort } from '@/app/common/ports/password-hasher.port';
import { BcryptPasswordHasherAdapter } from './adapters/bcrypt-password-hasher.adapter';
import { AuthConfigPort } from '@/app/auth/ports/auth-config.port';
import { NestAuthConfigAdapter } from './adapters/nest-auth-config.adapter';
import { GoogleTokenCipherPort } from '@/app/auth/ports/google-token-cipher.port';
import { AesGoogleTokenCipherAdapter } from './adapters/aes-google-token-cipher.adapter';
import { GoogleLinkAuthGuard } from './google-link-auth.guard';
import { AuthCookiesService } from './auth-cookies.service';

@Module({
  imports: [InfraModule],
  providers: [
    JwtStrategy,
    JwtAuthGuard,
    GoogleStrategy,
    GoogleAuthGuard,
    GoogleLinkAuthGuard,
    SuperAdminGuard,
    SuperAdminBootstrapService,
    AuthCookiesService,
    {
      provide: AuthTokenPort,
      useClass: JwtTokenAdapter,
    },
    {
      provide: PasswordHasherPort,
      useClass: BcryptPasswordHasherAdapter,
    },
    {
      provide: AuthConfigPort,
      useClass: NestAuthConfigAdapter,
    },
    {
      provide: GoogleTokenCipherPort,
      useClass: AesGoogleTokenCipherAdapter,
    },
  ],
  exports: [
    JwtAuthGuard,
    GoogleAuthGuard,
    GoogleLinkAuthGuard,
    SuperAdminGuard,
    AuthTokenPort,
    PasswordHasherPort,
    AuthConfigPort,
    GoogleTokenCipherPort,
    AuthCookiesService,
  ],
})
export class InfraAuthModule {}
