import { IsEmail, IsString, MinLength, IsOptional } from 'class-validator';

export class RegisterDto {
  /**
   * User email address
   * @example 'user@example.com'
   */
  @IsEmail()
  email!: string;

  /**
   * User password (min 8 characters)
   * @example 'password123'
   */
  @IsString()
  @MinLength(8)
  password!: string;

  /**
   * User name
   * @example 'John Doe'
   */
  @IsString()
  @IsOptional()
  name?: string;

  /**
   * One-time invitation token required to create an account
   * @example 'xY7kQp...'
   */
  @IsString()
  @MinLength(1)
  invitationToken!: string;
}
