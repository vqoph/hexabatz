import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AbilityFactory, Action } from '@/app/common/security/ability.factory';
import { Document } from '@/domain/entities/document.entity';
import { UserRole } from '@/domain/enums/user-role';
import { DocumentMemberRepositoryPort } from '@/app/document/ports/document-member.repository.port';
import { PoliciesGuard } from './policies.guard';
import { CHECK_POLICIES_KEY } from './policies.decorator';

describe('PoliciesGuard', () => {
  const documentId = 'doc-1';
  const userId = 'user-1';

  let reflector: Reflector;
  let memberRepo: { findByDocumentAndUser: jest.Mock };
  let guard: PoliciesGuard;

  function makeContext(user: Record<string, unknown>, url = `/documents/${documentId}`) {
    return {
      getHandler: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          user,
          params: { id: documentId },
          url,
        }),
      }),
    } as never;
  }

  beforeEach(() => {
    reflector = new Reflector();
    jest.spyOn(reflector, 'get').mockImplementation((key) => {
      if (key === CHECK_POLICIES_KEY) {
        return [{ action: Action.READ, subject: Document }];
      }
      return undefined;
    });
    memberRepo = {
      findByDocumentAndUser: jest.fn(),
    };
    guard = new PoliciesGuard(
      reflector,
      new AbilityFactory(),
      memberRepo as unknown as DocumentMemberRepositoryPort,
    );
  });

  it('allows super-admin even when JWT roles omit the document', async () => {
    memberRepo.findByDocumentAndUser.mockResolvedValue(null);
    await expect(
      guard.canActivate(
        makeContext({
          userId,
          isSuperAdmin: true,
          rolesByDocumentId: {},
        }),
      ),
    ).resolves.toBe(true);
    expect(memberRepo.findByDocumentAndUser).not.toHaveBeenCalled();
  });

  it('falls back to DB membership when JWT roles are stale', async () => {
    memberRepo.findByDocumentAndUser.mockResolvedValue({
      role: UserRole.OWNER,
    });
    await expect(
      guard.canActivate(
        makeContext({
          userId,
          isSuperAdmin: false,
          rolesByDocumentId: {},
        }),
      ),
    ).resolves.toBe(true);
    expect(memberRepo.findByDocumentAndUser).toHaveBeenCalledWith(documentId, userId);
  });

  it('rejects when JWT and DB both lack membership', async () => {
    memberRepo.findByDocumentAndUser.mockResolvedValue(null);
    await expect(
      guard.canActivate(
        makeContext({
          userId,
          isSuperAdmin: false,
          rolesByDocumentId: {},
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('uses JWT role without hitting the DB when present', async () => {
    await expect(
      guard.canActivate(
        makeContext({
          userId,
          isSuperAdmin: false,
          rolesByDocumentId: { [documentId]: UserRole.OWNER },
        }),
      ),
    ).resolves.toBe(true);
    expect(memberRepo.findByDocumentAndUser).not.toHaveBeenCalled();
  });
});
