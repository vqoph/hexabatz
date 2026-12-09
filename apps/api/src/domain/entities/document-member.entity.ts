import { Entity, PrimaryKey, ManyToOne, Enum, Unique } from '@mikro-orm/core';
import { User } from './user.entity';
import { Document } from './document.entity';
import { UserRole } from '../enums/user-role';

@Entity({ tableName: 'document_members' })
@Unique({ properties: ['document', 'user'] })
export class DocumentMember {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @ManyToOne(() => Document, { deleteRule: 'cascade' })
  document!: Document;

  @ManyToOne(() => User, { deleteRule: 'cascade' })
  user!: User;

  @Enum(() => UserRole)
  role: UserRole = UserRole.VIEWER;
}
