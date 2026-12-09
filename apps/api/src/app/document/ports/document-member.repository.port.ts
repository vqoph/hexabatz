import { DocumentMember } from '@/domain/entities/document-member.entity';

export abstract class DocumentMemberRepositoryPort {
  abstract findByDocumentAndUser(
    documentId: string,
    userId: string,
  ): Promise<DocumentMember | null>;

  abstract findByUserId(userId: string): Promise<DocumentMember[]>;

  abstract findByDocumentId(documentId: string): Promise<DocumentMember[]>;

  abstract findById(id: string): Promise<DocumentMember | null>;

  abstract create(member: DocumentMember): Promise<DocumentMember>;

  abstract save(member: DocumentMember): Promise<DocumentMember>;

  abstract delete(member: DocumentMember): Promise<void>;
}
