import { User } from '@/domain/entities/user.entity';

export interface CreateUserData {
  email: string;
  password?: string;
  name?: string;
  googleId?: string;
  isApproved?: boolean;
  isSuperAdmin?: boolean;
}

export abstract class UserRepositoryPort {
  abstract findByEmail(email: string): Promise<User | null>;
  abstract findById(id: string): Promise<User | null>;
  abstract findByGoogleId(googleId: string): Promise<User | null>;
  abstract findPending(): Promise<User[]>;
  abstract findAll(): Promise<User[]>;
  abstract create(data: CreateUserData): Promise<User>;
  abstract save(user: User): Promise<User>;
  abstract delete(user: User): Promise<void>;
}
