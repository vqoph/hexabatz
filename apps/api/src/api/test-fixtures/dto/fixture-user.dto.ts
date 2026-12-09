import { IsEmail, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import type { FixtureUser } from 'ts-shared';

export class FixtureUserDto implements FixtureUser {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsOptional()
  @IsString()
  name?: string;
}
