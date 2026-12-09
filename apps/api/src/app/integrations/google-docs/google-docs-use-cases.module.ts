import { Module } from '@nestjs/common';
import { InfraModule } from '@/infra/infra.module';
import { InfraAuthModule } from '@/infra/auth/auth.module';
import { AuthUseCasesModule } from '@/app/auth/auth-use-cases.module';
import { DocumentUseCasesModule } from '@/app/document/document-use-cases.module';
import { GoogleDocsUseCases } from './google-docs.use-cases';
import { GoogleDocsPort } from './ports/google-docs.port';
import { GoogleApisDocsAdapter } from '@/infra/google/google-apis-docs.adapter';

@Module({
  imports: [InfraModule, InfraAuthModule, AuthUseCasesModule, DocumentUseCasesModule],
  providers: [GoogleDocsUseCases, { provide: GoogleDocsPort, useClass: GoogleApisDocsAdapter }],
  exports: [GoogleDocsUseCases],
})
export class GoogleDocsUseCasesModule {}
