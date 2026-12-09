import { IsOptional, IsString } from 'class-validator';

export class RefreshDto {
  /**
   * Refresh token returned on login or previous refresh.
   * Optional when the httpOnly `mt_refresh` cookie is present (web).
   * @example 'a1b2c3d4e5f6...'
   */
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
