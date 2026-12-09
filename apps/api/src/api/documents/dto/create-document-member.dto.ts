import { IsEmail, IsEnum, IsOptional } from 'class-validator';
import { UserRole } from '@/domain/enums/user-role';

export class CreateDocumentMemberDto {
  @IsEmail()
  userEmail!: string;

  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;
}
