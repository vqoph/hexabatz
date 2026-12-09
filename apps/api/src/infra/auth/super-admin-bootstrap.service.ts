import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CreateRequestContext, MikroORM } from '@mikro-orm/core';
import { UserRepositoryPort } from '@/app/user/ports/user.repository.port';
import { PasswordHasherPort } from '@/app/common/ports/password-hasher.port';

/**
 * Ensures a super-admin account exists when SUPER_ADMIN_EMAIL and
 * SUPER_ADMIN_PASSWORD are set (see .env.example). Skips with a warning when
 * either is missing — no hardcoded credentials. Password is re-synced on boot
 * only when both env vars are present (never via defaults).
 */
@Injectable()
export class SuperAdminBootstrapService implements OnModuleInit {
  private readonly logger = new Logger(SuperAdminBootstrapService.name);

  constructor(
    // Required so `@CreateRequestContext()` can bind an EM fork.
    private readonly orm: MikroORM,
    private readonly userRepository: UserRepositoryPort,
    private readonly hasher: PasswordHasherPort,
    private readonly config: ConfigService,
  ) {}

  @CreateRequestContext()
  async onModuleInit(): Promise<void> {
    const email = this.config.get<string>('superAdmin.email');
    const password = this.config.get<string>('superAdmin.password');

    if (email === undefined || email === '' || password === undefined || password === '') {
      this.logger.warn(
        'SUPER_ADMIN_EMAIL or SUPER_ADMIN_PASSWORD is not set; skipping super-admin seed',
      );
      return;
    }

    const hashed = await this.hasher.hash(password);
    let user = await this.userRepository.findByEmail(email);

    if (user === null) {
      user = await this.userRepository.create({
        email,
        password: hashed,
        name: 'Super Admin',
        isApproved: true,
        isSuperAdmin: true,
      });
      this.logger.log(`Created super admin user: ${email}`);
      return;
    }

    user.isSuperAdmin = true;
    user.isApproved = true;
    user.password = hashed;
    if (!user.name) {
      user.name = 'Super Admin';
    }
    await this.userRepository.save(user);
    this.logger.log(`Ensured super admin user: ${email}`);
  }
}
