import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { AbilityFactory, Action } from '@/app/common/security/ability.factory';
import { Document } from '@/domain/entities/document.entity';
import { UserRole } from '@/domain/enums/user-role';
import { DocumentMemberRepositoryPort } from '@/app/document/ports/document-member.repository.port';
import { CurrentUserPayload } from '@/infra/auth/types/current-user-payload.interface';

/** Ensures the caller may read the document referenced by `:id`. */
@Injectable()
export class DocumentAccessGuard implements CanActivate {
  constructor(
    private readonly abilityFactory: AbilityFactory,
    private readonly documentMemberRepository: DocumentMemberRepositoryPort,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user as CurrentUserPayload | undefined;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    if (user.isSuperAdmin) {
      return true;
    }

    const documentId = request.params.id as string | undefined;
    if (!documentId) {
      throw new ForbiddenException('Document not specified');
    }

    const role = await this.resolveRole(user, documentId);
    const ability = this.abilityFactory.createForUser(role);
    if (!ability.can(Action.READ, Document)) {
      throw new ForbiddenException('Forbidden resource');
    }

    return true;
  }

  private async resolveRole(
    user: CurrentUserPayload,
    documentId: string,
  ): Promise<UserRole | null> {
    const fromJwt = user.rolesByDocumentId?.[documentId];
    if (fromJwt) {
      return fromJwt;
    }

    const member = await this.documentMemberRepository.findByDocumentAndUser(
      documentId,
      user.userId,
    );
    return member?.role ?? null;
  }
}
