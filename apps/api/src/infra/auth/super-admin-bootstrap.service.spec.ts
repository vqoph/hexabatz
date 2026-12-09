jest.mock('@mikro-orm/core', () => {
  const actual = jest.requireActual('@mikro-orm/core');
  return {
    ...actual,
    CreateRequestContext: () => (_target: unknown, _key: string, descriptor: PropertyDescriptor) =>
      descriptor,
  };
});

import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { MikroORM } from '@mikro-orm/core';
import { SuperAdminBootstrapService } from './super-admin-bootstrap.service';
import type { UserRepositoryPort } from '@/app/user/ports/user.repository.port';
import type { PasswordHasherPort } from '@/app/common/ports/password-hasher.port';
import type { User } from '@/domain/entities/user.entity';

describe('SuperAdminBootstrapService', () => {
  let userRepository: {
    findByEmail: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };
  let hasher: { hash: jest.Mock };
  let config: { get: jest.Mock };
  let service: SuperAdminBootstrapService;
  let warnSpy: jest.SpyInstance;
  let logSpy: jest.SpyInstance;

  beforeEach(() => {
    userRepository = {
      findByEmail: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
    };
    hasher = { hash: jest.fn().mockResolvedValue('hashed') };
    config = { get: jest.fn() };
    service = new SuperAdminBootstrapService(
      {} as MikroORM,
      userRepository as unknown as UserRepositoryPort,
      hasher as unknown as PasswordHasherPort,
      config as unknown as ConfigService,
    );
    warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    warnSpy.mockRestore();
    logSpy.mockRestore();
  });

  it('skips seeding and warns when email or password env is missing', async () => {
    config.get.mockImplementation((key: string) => {
      if (key === 'superAdmin.email') return 'admin@example.com';
      if (key === 'superAdmin.password') return undefined;
      return undefined;
    });

    await service.onModuleInit();

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('SUPER_ADMIN_EMAIL or SUPER_ADMIN_PASSWORD'),
    );
    expect(userRepository.findByEmail).not.toHaveBeenCalled();
    expect(hasher.hash).not.toHaveBeenCalled();
  });

  it('skips seeding when credentials are empty strings', async () => {
    config.get.mockImplementation((key: string) => {
      if (key === 'superAdmin.email') return '';
      if (key === 'superAdmin.password') return 'secret';
      return undefined;
    });

    await service.onModuleInit();

    expect(warnSpy).toHaveBeenCalled();
    expect(userRepository.findByEmail).not.toHaveBeenCalled();
  });

  it('creates a super admin when none exists', async () => {
    config.get.mockImplementation((key: string) => {
      if (key === 'superAdmin.email') return 'admin@example.com';
      if (key === 'superAdmin.password') return 'explicit-secret';
      return undefined;
    });
    userRepository.findByEmail.mockResolvedValue(null);
    userRepository.create.mockResolvedValue({ id: 'u1' });

    await service.onModuleInit();

    expect(hasher.hash).toHaveBeenCalledWith('explicit-secret');
    expect(userRepository.create).toHaveBeenCalledWith({
      email: 'admin@example.com',
      password: 'hashed',
      name: 'Super Admin',
      isApproved: true,
      isSuperAdmin: true,
    });
    expect(userRepository.save).not.toHaveBeenCalled();
  });

  it('re-syncs password and flags when the user already exists', async () => {
    config.get.mockImplementation((key: string) => {
      if (key === 'superAdmin.email') return 'admin@example.com';
      if (key === 'superAdmin.password') return 'explicit-secret';
      return undefined;
    });
    const user = {
      email: 'admin@example.com',
      password: 'old',
      name: 'Admin',
      isApproved: false,
      isSuperAdmin: false,
    } as User;
    userRepository.findByEmail.mockResolvedValue(user);
    userRepository.save.mockResolvedValue(user);

    await service.onModuleInit();

    expect(user.isSuperAdmin).toBe(true);
    expect(user.isApproved).toBe(true);
    expect(user.password).toBe('hashed');
    expect(userRepository.save).toHaveBeenCalledWith(user);
  });
});
