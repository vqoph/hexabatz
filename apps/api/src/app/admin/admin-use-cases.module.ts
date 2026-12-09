import { Module } from '@nestjs/common';
import { InfraModule } from '@/infra/infra.module';
import { DocumentUseCasesModule } from '@/app/document/document-use-cases.module';
import { AdminUseCases } from './admin.use-cases';

@Module({
  imports: [InfraModule, DocumentUseCasesModule],
  providers: [AdminUseCases],
  exports: [AdminUseCases],
})
export class AdminUseCasesModule {}
