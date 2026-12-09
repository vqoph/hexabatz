import { Injectable, ForbiddenException } from '@nestjs/common';
import { AbilityFactory, Action, Subjects } from './ability.factory';
import { AccessControlPort } from './access-control.port';
import { UserRole } from '@/domain/enums/user-role';

@Injectable()
export class AccessControlService implements AccessControlPort {
  constructor(private readonly abilityFactory: AbilityFactory) {}

  async authorize(
    userId: string,
    action: Action,
    resource: unknown,
    userRoles?: Record<string, UserRole>,
  ): Promise<void> {
    const documentId = this.resolveDocumentId(resource);
    const role = userRoles?.[documentId] || null;
    const ability = this.abilityFactory.createForUser(role);

    if (!ability.can(action, resource as Subjects)) {
      throw new ForbiddenException('Access denied');
    }
  }

  private resolveDocumentId(resource: unknown): string {
    if (typeof resource === 'string') return resource;
    const res = resource as Record<string, unknown>;
    if (res?.document && typeof res.document === 'object' && 'id' in res.document) {
      return (res.document as { id: string }).id;
    }
    if (res?.documentId && typeof res.documentId === 'string') {
      return res.documentId;
    }
    if (res?.id && typeof res.id === 'string' && res.constructor?.name === 'Document') {
      return res.id;
    }
    throw new Error('Unable to resolve documentId for resource');
  }
}
