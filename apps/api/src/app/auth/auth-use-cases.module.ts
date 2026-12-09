import { Module } from '@nestjs/common';
import { InfraModule } from '@/infra/infra.module';
import { InfraAuthModule } from '@/infra/auth/auth.module';
import { AuthUseCases } from './auth.use-cases';

@Module({
  imports: [InfraModule, InfraAuthModule],
  providers: [AuthUseCases],
  exports: [AuthUseCases, InfraAuthModule],
})
export class AuthUseCasesModule {}
