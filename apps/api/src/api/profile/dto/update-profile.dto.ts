import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateProfileDto {
  /**
   * User email
   * @example 'user@example.com'
   */
  @IsOptional()
  @IsEmail()
  email?: string;

  /**
   * User name
   * @example 'John Doe'
   */
  @IsOptional()
  @IsString()
  name?: string;

  /**
   * User password
   * @example 'newpassword123'
   */
  @IsOptional()
  @IsString()
  @MinLength(8)
  password?: string;
}
