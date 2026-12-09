import {
  AbilityBuilder,
  PureAbility,
  AbilityClass,
  ExtractSubjectType,
  InferSubjects,
} from '@casl/ability';
import { Injectable } from '@nestjs/common';
import { UserRole } from '@/domain/enums/user-role';
import { Document } from '@/domain/entities/document.entity';

export enum Action {
  MANAGE = 'manage',
  CREATE = 'create',
  READ = 'read',
  UPDATE = 'update',
  DELETE = 'delete',
}

export type Subjects = InferSubjects<typeof Document> | 'all';

export type AppAbility = PureAbility<[Action, Subjects]>;

@Injectable()
export class AbilityFactory {
  createForUser(role: UserRole | null): AppAbility {
    const { can, build } = new AbilityBuilder<AppAbility>(PureAbility as AbilityClass<AppAbility>);

    if (role === UserRole.OWNER) {
      can(Action.MANAGE, 'all');
    } else if (role === UserRole.EDITOR) {
      can(Action.READ, Document);
      can(Action.UPDATE, Document);
    } else if (role === UserRole.VIEWER) {
      can(Action.READ, Document);
    }

    return build({
      detectSubjectType: (item) => item.constructor as ExtractSubjectType<Subjects>,
    });
  }
}
