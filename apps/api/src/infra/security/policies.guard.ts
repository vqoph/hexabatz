import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AbilityFactory } from '@/app/common/security/ability.factory';
import { CHECK_POLICIES_KEY, Policy } from './policies.decorator';
import { CurrentUserPayload } from '@/infra/auth/types/current-user-payload.interface';
import { UserRole } from '@/domain/enums/user-role';
import { DocumentMemberRepositoryPort } from '@/app/document/ports/document-member.repository.port';

@Injectable()
export class PoliciesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private abilityFactory: AbilityFactory,
    private documentMemberRepository: DocumentMemberRepositoryPort,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const policyRequirements =
      this.reflector.get<Policy[]>(CHECK_POLICIES_KEY, context.getHandler()) || [];

    if (policyRequirements.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as CurrentUserPayload;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    // Super-admins bypass per-document JWT role embedding (which goes stale
    // after create-on-another-client until the next refresh).
    if (user.isSuperAdmin) {
      return true;
    }

    const documentId =
      request.params.documentId || (request.url.includes('/documents/') ? request.params.id : null);

    if (!documentId) {
      return this.checkPolicies(policyRequirements, null);
    }

    const role = await this.resolveRole(user, documentId);
    const ability = this.abilityFactory.createForUser(role);
    const allowed = policyRequirements.every((policy) =>
      ability.can(policy.action, policy.subject),
    );
    if (!allowed) {
      throw new ForbiddenException('Forbidden resource');
    }
    return true;
  }

  /**
   * Prefer JWT-embedded roles (fast path). When missing — e.g. document created
   * on mobile while web still holds an older access token — fall back to DB
   * membership so GET/PUT/lock keep working without forcing a re-login.
   */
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

  private checkPolicies(policies: Policy[], role: UserRole | null): boolean {
    const ability = this.abilityFactory.createForUser(role);
    const allowed = policies.every((policy) => ability.can(policy.action, policy.subject));
    if (!allowed) {
      throw new ForbiddenException('Forbidden resource');
    }
    return true;
  }
}
