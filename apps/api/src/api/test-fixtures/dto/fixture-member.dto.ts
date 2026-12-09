import { IsEmail, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { UserRole } from '@/domain/enums/user-role';
import type { FixtureMember } from 'ts-shared';

export class FixtureMemberDto implements FixtureMember {
  @IsUUID()
  documentId!: string;

  @IsEmail()
  userEmail!: string;

  @IsOptional()
  @IsEnum(UserRole)
  role?: FixtureMember['role'];
}
