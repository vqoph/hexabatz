import { Expose, Type } from 'class-transformer';

export class UserResponseDto {
  /**
   * User ID
   * @example '123e4567-e89b-12d3-a456-426614174000'
   */
  @Expose()
  id!: string;

  /**
   * User email
   * @example 'user@example.com'
   */
  @Expose()
  email!: string;

  /**
   * User name
   * @example 'John Doe'
   */
  @Expose()
  name?: string;

  /**
   * Whether a super admin has approved this account
   */
  @Expose()
  isApproved!: boolean;

  /**
   * Platform super admin (can approve pending users)
   */
  @Expose()
  isSuperAdmin!: boolean;
}

export class AuthResponseDto {
  /**
   * JWT Access Token
   * @example 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
   */
  @Expose()
  accessToken!: string;

  /**
   * Long-lived refresh token; use POST /auth/refresh to renew access token
   * @example 'a1b2c3d4e5f6...'
   */
  @Expose()
  refreshToken!: string;

  /** User profile details */
  @Expose()
  @Type(() => UserResponseDto)
  user!: UserResponseDto;
}
