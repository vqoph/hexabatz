import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { DocumentMember } from '@/domain/entities/document-member.entity';
import { DocumentMemberRepositoryPort } from '@/app/document/ports/document-member.repository.port';

@Injectable()
export class DocumentMemberRepository extends DocumentMemberRepositoryPort {
  constructor(
    @InjectRepository(DocumentMember)
    private readonly memberRepository: EntityRepository<DocumentMember>,
  ) {
    super();
  }

  async findByDocumentAndUser(documentId: string, userId: string): Promise<DocumentMember | null> {
    return this.memberRepository.findOne({
      document: documentId,
      user: userId,
    });
  }

  async findByUserId(userId: string): Promise<DocumentMember[]> {
    return this.memberRepository.find({ user: userId }, { populate: ['document'] });
  }

  async findByDocumentId(documentId: string): Promise<DocumentMember[]> {
    return this.memberRepository.find({ document: documentId }, { populate: ['user'] });
  }

  async findById(id: string): Promise<DocumentMember | null> {
    return this.memberRepository.findOne({ id }, { populate: ['user', 'document'] });
  }

  async create(member: DocumentMember): Promise<DocumentMember> {
    const em = this.memberRepository.getEntityManager();
    await em.persist(member).flush();
    return member;
  }

  async save(member: DocumentMember): Promise<DocumentMember> {
    const em = this.memberRepository.getEntityManager();
    await em.persist(member).flush();
    return member;
  }

  async delete(member: DocumentMember): Promise<void> {
    await this.memberRepository.getEntityManager().remove(member).flush();
  }
}
