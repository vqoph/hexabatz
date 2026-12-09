import { Expose } from 'class-transformer';
import { UserRole } from '@/domain/enums/user-role';

export class DocumentMemberResponseDto {
  @Expose()
  id!: string;

  @Expose()
  role!: UserRole;

  @Expose()
  userId!: string;

  @Expose()
  userEmail!: string;

  @Expose()
  userName?: string;
}
