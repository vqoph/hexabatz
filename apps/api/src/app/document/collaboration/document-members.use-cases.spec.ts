import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { DocumentMembersUseCases } from './document-members.use-cases';
import { DocumentRepositoryPort } from '../ports/document.repository.port';
import { DocumentMemberRepositoryPort } from '../ports/document-member.repository.port';
import { UserRepositoryPort } from '@/app/user/ports/user.repository.port';
import { DocumentMember } from '@/domain/entities/document-member.entity';
import type { Document } from '@/domain/entities/document.entity';
import type { User } from '@/domain/entities/user.entity';
import { UserRole } from '@/domain/enums/user-role';

describe('DocumentMembersUseCases', () => {
  let useCases: DocumentMembersUseCases;
  let documentRepository: { findById: jest.Mock };
  let documentMemberRepository: {
    findByDocumentId: jest.Mock;
    findByDocumentAndUser: jest.Mock;
    findById: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    delete: jest.Mock;
  };
  let userRepository: { findByEmail: jest.Mock };

  const documentId = 'doc-members-1';
  const document = { id: documentId } as Document;
  const user = { id: 'user-1', email: 'a@example.com' } as User;

  beforeEach(() => {
    documentRepository = {
      findById: jest.fn().mockResolvedValue(document),
    };
    documentMemberRepository = {
      findByDocumentId: jest.fn().mockResolvedValue([]),
      findByDocumentAndUser: jest.fn().mockResolvedValue(null),
      findById: jest.fn(),
      create: jest.fn().mockImplementation(async (member: DocumentMember) => {
        member.id = 'member-1';
        return member;
      }),
      save: jest.fn().mockImplementation(async (member: DocumentMember) => member),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    userRepository = {
      findByEmail: jest.fn().mockResolvedValue(user),
    };
    useCases = new DocumentMembersUseCases(
      documentRepository as unknown as DocumentRepositoryPort,
      documentMemberRepository as unknown as DocumentMemberRepositoryPort,
      userRepository as unknown as UserRepositoryPort,
    );
  });

  it('listMembers returns repository results after document check', async () => {
    const members = [{ id: 'm1' } as DocumentMember];
    documentMemberRepository.findByDocumentId.mockResolvedValue(members);

    await expect(useCases.listMembers(documentId)).resolves.toBe(members);
  });

  it('listMembers throws when document is missing', async () => {
    documentRepository.findById.mockResolvedValue(null);
    await expect(useCases.listMembers(documentId)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('addMember creates a viewer by default', async () => {
    const member = await useCases.addMember(documentId, user.email);

    expect(member.role).toBe(UserRole.VIEWER);
    expect(member.user).toBe(user);
    expect(member.document).toBe(document);
    expect(documentMemberRepository.create).toHaveBeenCalled();
  });

  it('addMember rejects owner role and missing user / duplicates', async () => {
    await expect(useCases.addMember(documentId, user.email, UserRole.OWNER)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    userRepository.findByEmail.mockResolvedValueOnce(null);
    await expect(useCases.addMember(documentId, 'missing@example.com')).rejects.toBeInstanceOf(
      NotFoundException,
    );

    documentMemberRepository.findByDocumentAndUser.mockResolvedValueOnce({
      id: 'existing',
    });
    await expect(useCases.addMember(documentId, user.email)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('updateMemberRole updates non-owner members', async () => {
    const member = {
      id: 'member-1',
      role: UserRole.VIEWER,
      document,
    } as DocumentMember;
    documentMemberRepository.findById.mockResolvedValue(member);

    const updated = await useCases.updateMemberRole(documentId, member.id, UserRole.EDITOR);

    expect(updated.role).toBe(UserRole.EDITOR);
    expect(documentMemberRepository.save).toHaveBeenCalledWith(member);
  });

  it('updateMemberRole throws not found / owner / promote-to-owner errors', async () => {
    documentMemberRepository.findById.mockResolvedValue(null);
    await expect(
      useCases.updateMemberRole(documentId, 'missing', UserRole.EDITOR),
    ).rejects.toBeInstanceOf(NotFoundException);

    documentMemberRepository.findById.mockResolvedValue({
      id: 'm',
      role: UserRole.OWNER,
      document,
    });
    await expect(
      useCases.updateMemberRole(documentId, 'm', UserRole.EDITOR),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(useCases.updateMemberRole(documentId, 'm', UserRole.OWNER)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('removeMember deletes non-owner members', async () => {
    const member = {
      id: 'member-1',
      role: UserRole.EDITOR,
      document,
    } as DocumentMember;
    documentMemberRepository.findById.mockResolvedValue(member);

    await useCases.removeMember(documentId, member.id);

    expect(documentMemberRepository.delete).toHaveBeenCalledWith(member);
  });

  it('removeMember throws when member missing or owner', async () => {
    documentMemberRepository.findById.mockResolvedValue(null);
    await expect(useCases.removeMember(documentId, 'missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );

    documentMemberRepository.findById.mockResolvedValue({
      id: 'owner-member',
      role: UserRole.OWNER,
      document,
    });
    await expect(useCases.removeMember(documentId, 'owner-member')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
