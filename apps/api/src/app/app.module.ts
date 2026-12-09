import { Module } from '@nestjs/common';
import { AuthUseCasesModule } from '@/app/auth/auth-use-cases.module';
import { ProfileUseCasesModule } from '@/app/profile/profile-use-cases.module';
import { DocumentUseCasesModule } from '@/app/document/document-use-cases.module';
import { DocumentExchangeModule } from '@/app/document-exchange/document-exchange.module';
import { AdminUseCasesModule } from '@/app/admin/admin-use-cases.module';
import { GoogleDocsUseCasesModule } from '@/app/integrations/google-docs/google-docs-use-cases.module';

@Module({
  imports: [
    AuthUseCasesModule,
    ProfileUseCasesModule,
    DocumentUseCasesModule,
    DocumentExchangeModule,
    AdminUseCasesModule,
    GoogleDocsUseCasesModule,
  ],
  exports: [
    AuthUseCasesModule,
    ProfileUseCasesModule,
    DocumentUseCasesModule,
    DocumentExchangeModule,
    AdminUseCasesModule,
    GoogleDocsUseCasesModule,
  ],
})
export class AppModule {}
