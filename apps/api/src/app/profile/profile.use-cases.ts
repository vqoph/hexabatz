import { Injectable, ConflictException, UnauthorizedException } from '@nestjs/common';
import { User } from '@/domain/entities/user.entity';
import { UserRepositoryPort } from '@/app/user/ports/user.repository.port';
import { PasswordHasherPort } from '@/app/common/ports/password-hasher.port';

export interface UpdateProfileInput {
  email?: string;
  name?: string;
  password?: string;
}

@Injectable()
export class ProfileUseCases {
  constructor(
    private readonly userRepository: UserRepositoryPort,
    private readonly hasher: PasswordHasherPort,
  ) {}

  async getMe(userId: string): Promise<User> {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new UnauthorizedException('User not found');
    return user;
  }

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<User> {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new UnauthorizedException('User not found');

    if (input.email && input.email !== user.email) {
      const existing = await this.userRepository.findByEmail(input.email);
      if (existing) throw new ConflictException('Email already exists');
      user.email = input.email;
    }
    if (input.name !== undefined) user.name = input.name;
    if (input.password) {
      user.password = await this.hasher.hash(input.password);
    }

    return this.userRepository.save(user);
  }
}
