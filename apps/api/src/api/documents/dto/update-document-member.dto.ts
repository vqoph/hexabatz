import { IsEnum } from 'class-validator';
import { UserRole } from '@/domain/enums/user-role';

export class UpdateDocumentMemberDto {
  @IsEnum(UserRole)
  role!: UserRole;
}
