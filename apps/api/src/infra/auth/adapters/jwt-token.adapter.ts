import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthTokenPort, TokenPayload } from '@/app/auth/ports/auth-token.port';

@Injectable()
export class JwtTokenAdapter extends AuthTokenPort {
  constructor(private readonly jwtService: JwtService) {
    super();
  }

  sign(payload: TokenPayload, secret?: string, expiresIn?: number): string {
    return this.jwtService.sign(payload, {
      secret,
      expiresIn,
    });
  }
}
