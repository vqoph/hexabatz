import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Req,
  Res,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AuthUseCases } from '@/app/auth/auth.use-cases';
import { AuthConfigPort } from '@/app/auth/ports/auth-config.port';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { AuthResponseDto, UserResponseDto } from './dto/auth-response.dto';
import { InvitationPublicResponseDto } from './dto/invitation-public-response.dto';
import { TransformTo, TransformInterceptor } from '@/api/common/interceptors/transform.interceptor';
import { ClearAuthCookies, SetAuthCookies } from '@/api/common/decorators/auth-cookies.decorator';
import { JwtAuthGuard } from '@/infra/auth/jwt-auth.guard';
import { GoogleAuthGuard } from '@/infra/auth/google-auth.guard';
import { GoogleLinkAuthGuard } from '@/infra/auth/google-link-auth.guard';
import { CurrentUser } from '@/infra/auth/current-user.decorator';
import { CurrentUserPayload } from '@/infra/auth/types/current-user-payload.interface';
import { GoogleProfilePayload } from '@/infra/auth/types/google-profile.interface';
import { readRefreshCookie } from '@/infra/auth/auth-cookies';
import { requireRefreshToken } from '@/infra/auth/resolve-refresh-token';
import {
  buildGoogleLinkRedirect,
  buildGoogleLoginRedirect,
} from '@/infra/auth/google-oauth-redirect';
import { AuthCookiesService } from '@/infra/auth/auth-cookies.service';
import { User } from '@/domain/entities/user.entity';

@ApiTags('auth')
@Controller('auth')
@UseInterceptors(TransformInterceptor)
export class AuthController {
  constructor(
    private readonly authUseCases: AuthUseCases,
    private readonly authConfig: AuthConfigPort,
    private readonly authCookies: AuthCookiesService,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @TransformTo(UserResponseDto)
  @ApiOperation({ summary: 'Register a new user with an invitation', operationId: 'register' })
  @ApiResponse({ status: 201, type: UserResponseDto })
  @ApiResponse({ status: 403, description: 'Missing or invalid invitation' })
  async register(@Body() dto: RegisterDto): Promise<User> {
    return this.authUseCases.register(dto);
  }

  @Get('invitations/:token')
  @TransformTo(InvitationPublicResponseDto)
  @ApiOperation({
    summary: 'Validate an invitation token (public)',
    operationId: 'getInvitation',
  })
  @ApiParam({ name: 'token', description: 'Raw invitation token from the invite link' })
  @ApiResponse({ status: 200, type: InvitationPublicResponseDto })
  @ApiResponse({ status: 404, description: 'Invitation not found' })
  @ApiResponse({ status: 410, description: 'Invitation expired, used, or revoked' })
  async getInvitation(@Param('token') token: string): Promise<{ expiresAt: Date }> {
    return this.authUseCases.getInvitation(token);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @SetAuthCookies()
  @TransformTo(AuthResponseDto)
  @ApiOperation({ summary: 'Login user', operationId: 'login' })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  async login(
    @Body() dto: LoginDto,
  ): Promise<{ accessToken: string; refreshToken: string; user: User }> {
    return this.authUseCases.login(dto);
  }

  @Get('google')
  @UseGuards(GoogleAuthGuard)
  @ApiQuery({
    name: 'client',
    required: false,
    enum: ['web', 'mobile'],
    description: 'Redirect target after OAuth (default web)',
  })
  @ApiQuery({
    name: 'invite',
    required: false,
    description: 'Invitation token required when creating a new account via Google',
  })
  @ApiOperation({
    summary: 'Start Google OAuth login',
    operationId: 'googleAuth',
  })
  @ApiResponse({
    status: 302,
    description: 'Redirects to Google consent screen',
  })
  googleAuth(): void {
    // Passport GoogleAuthGuard redirects to Google
  }

  @Get('google/link')
  @UseGuards(JwtAuthGuard, GoogleLinkAuthGuard)
  @ApiBearerAuth()
  @ApiQuery({
    name: 'client',
    required: false,
    enum: ['web', 'mobile'],
    description: 'Redirect target after link (default web)',
  })
  @ApiQuery({
    name: 'accessToken',
    required: false,
    description:
      'JWT access token (alternative to Authorization header for mobile ASWebAuthenticationSession)',
  })
  @ApiQuery({
    name: 'returnPath',
    required: false,
    description:
      'Web only: where to land after linking (default /profile/integrations). Also `/documents/{uuid}` for document settings.',
  })
  @ApiOperation({
    summary: 'Start Google OAuth to link Drive/Docs to the current user',
    operationId: 'googleLink',
  })
  @ApiResponse({
    status: 302,
    description: 'Redirects to Google consent screen',
  })
  googleLink(): void {
    // JwtAuthGuard validates user; GoogleLinkAuthGuard redirects to Google with link state
  }

  @Get('google/callback')
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({
    summary: 'Google OAuth callback (login or link)',
    operationId: 'googleAuthCallback',
  })
  @ApiResponse({
    status: 302,
    description: 'Redirects to frontend or mobile deep link',
  })
  async googleAuthCallback(
    @Req() req: Request & { user: GoogleProfilePayload },
    @Res() res: Response,
  ): Promise<void> {
    const profile = req.user;
    const state = profile.oauthState;
    const purpose = state?.purpose ?? 'login';
    const client = state?.client ?? 'web';

    if (purpose === 'link') {
      if (!state?.userId) {
        throw new BadRequestException('Invalid Google link state');
      }
      await this.authUseCases.linkGoogleAccount(state.userId, {
        googleId: profile.googleId,
        email: profile.email,
        name: profile.name,
        refreshToken: profile.refreshToken,
        scopes: profile.scopes,
      });
      res.redirect(
        buildGoogleLinkRedirect(
          client,
          true,
          this.authConfig.getFrontBaseUrl(),
          this.authConfig.getMobileGoogleLinkRedirectUrl(),
          state.returnPath,
        ),
      );
      return;
    }

    const result = await this.authUseCases.loginWithGoogle({
      googleId: profile.googleId,
      email: profile.email,
      name: profile.name,
      refreshToken: profile.refreshToken,
      scopes: profile.scopes,
      invitationToken: state?.invitationToken,
    });

    const redirect = buildGoogleLoginRedirect(client, result, this.authConfig.getFrontBaseUrl());
    // Web: httpOnly cookies only — never put JWTs in the URL fragment.
    // Manual setPair: @Res() redirect bypasses the JSON interceptor pipeline.
    if (redirect.delivery === 'cookies') {
      this.authCookies.setPair(res, result);
    }
    res.redirect(redirect.url);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @SetAuthCookies()
  @TransformTo(AuthResponseDto)
  @ApiOperation({
    summary: 'Renew access token using refresh token',
    operationId: 'refresh',
  })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  async refresh(
    @Body() dto: RefreshDto,
    @Req() req: Request,
  ): Promise<{ accessToken: string; refreshToken: string; user: User }> {
    const refreshToken = requireRefreshToken(dto.refreshToken, readRefreshCookie(req));
    return this.authUseCases.refresh(refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  @ClearAuthCookies()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout and invalidate current session' })
  async logout(@CurrentUser() user: CurrentUserPayload): Promise<void> {
    const { jti } = user;
    await this.authUseCases.logout(jti);
  }
}
