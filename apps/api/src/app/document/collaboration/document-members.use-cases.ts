import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Document } from '@/domain/entities/document.entity';
import { DocumentMember } from '@/domain/entities/document-member.entity';
import { UserRole } from '@/domain/enums/user-role';
import { DocumentRepositoryPort } from '../ports/document.repository.port';
import { DocumentMemberRepositoryPort } from '../ports/document-member.repository.port';
import { UserRepositoryPort } from '@/app/user/ports/user.repository.port';

@Injectable()
export class DocumentMembersUseCases {
  constructor(
    private readonly documentRepository: DocumentRepositoryPort,
    private readonly documentMemberRepository: DocumentMemberRepositoryPort,
    private readonly userRepository: UserRepositoryPort,
  ) {}

  async listMembers(documentId: string): Promise<DocumentMember[]> {
    await this.requireDocument(documentId);
    return this.documentMemberRepository.findByDocumentId(documentId);
  }

  async addMember(
    documentId: string,
    userEmail: string,
    role: UserRole = UserRole.VIEWER,
  ): Promise<DocumentMember> {
    const document = await this.requireDocument(documentId);
    if (role === UserRole.OWNER) {
      throw new BadRequestException('Cannot add another owner via members API');
    }
    const user = await this.userRepository.findByEmail(userEmail);
    if (!user) throw new NotFoundException('User not found');

    const existing = await this.documentMemberRepository.findByDocumentAndUser(documentId, user.id);
    if (existing) {
      throw new ConflictException('User is already a member');
    }

    const member = new DocumentMember();
    member.document = document;
    member.user = user;
    member.role = role;
    return this.documentMemberRepository.create(member);
  }

  async updateMemberRole(
    documentId: string,
    memberId: string,
    role: UserRole,
  ): Promise<DocumentMember> {
    await this.requireDocument(documentId);
    if (role === UserRole.OWNER) {
      throw new BadRequestException('Cannot promote member to owner via this API');
    }
    const member = await this.documentMemberRepository.findById(memberId);
    if (!member || member.document.id !== documentId) {
      throw new NotFoundException('Member not found');
    }
    if (member.role === UserRole.OWNER) {
      throw new BadRequestException('Cannot change the owner role');
    }
    member.role = role;
    return this.documentMemberRepository.save(member);
  }

  async removeMember(documentId: string, memberId: string): Promise<void> {
    await this.requireDocument(documentId);
    const member = await this.documentMemberRepository.findById(memberId);
    if (!member || member.document.id !== documentId) {
      throw new NotFoundException('Member not found');
    }
    if (member.role === UserRole.OWNER) {
      throw new BadRequestException('Cannot remove the document owner');
    }
    await this.documentMemberRepository.delete(member);
  }

  private async requireDocument(id: string): Promise<Document> {
    const document = await this.documentRepository.findById(id);
    if (!document) throw new NotFoundException('Document not found');
    return document;
  }
}
