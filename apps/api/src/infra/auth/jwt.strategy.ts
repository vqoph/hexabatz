import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { JwtPayload } from './types/jwt-payload.interface';
import { CurrentUserPayload } from './types/current-user-payload.interface';
import { SessionRepositoryPort } from '@/app/session/ports/session.repository.port';
import { jwtFromRequestOrQuery } from './jwt-auth.guard';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly sessionRepository: SessionRepositoryPort,
  ) {
    super({
      jwtFromRequest: jwtFromRequestOrQuery,
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('jwt.secret'),
    });
  }

  async validate(payload: JwtPayload): Promise<CurrentUserPayload> {
    if (!payload.sub || !payload.email || !payload.jti) {
      throw new UnauthorizedException('Invalid token payload');
    }

    const session = await this.sessionRepository.findByJti(payload.jti);
    if (!session) {
      throw new UnauthorizedException('Session expired or invalidated');
    }

    return {
      userId: payload.sub,
      email: payload.email,
      jti: payload.jti,
      rolesByDocumentId: payload.rolesByDocumentId || {},
      isSuperAdmin: payload.isSuperAdmin === true,
    };
  }
}
