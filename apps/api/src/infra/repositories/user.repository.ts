import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { User } from '@/domain/entities/user.entity';
import { UserRepositoryPort, CreateUserData } from '@/app/user/ports/user.repository.port';

@Injectable()
export class UserRepository extends UserRepositoryPort {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: EntityRepository<User>,
  ) {
    super();
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({ email });
  }

  async findById(id: string): Promise<User | null> {
    return this.userRepository.findOne({ id });
  }

  async findByGoogleId(googleId: string): Promise<User | null> {
    return this.userRepository.findOne({ googleId });
  }

  async findPending(): Promise<User[]> {
    return this.userRepository.find({ isApproved: false }, { orderBy: { createdAt: 'ASC' } });
  }

  async findAll(): Promise<User[]> {
    return this.userRepository.findAll({ orderBy: { createdAt: 'DESC' } });
  }

  async create(data: CreateUserData): Promise<User> {
    const user = new User();
    user.email = data.email;
    if (data.password !== undefined) {
      user.password = data.password;
    }
    if (data.googleId !== undefined) {
      user.googleId = data.googleId;
    }
    user.name = data.name;
    if (data.isApproved !== undefined) {
      user.isApproved = data.isApproved;
    }
    if (data.isSuperAdmin !== undefined) {
      user.isSuperAdmin = data.isSuperAdmin;
    }

    const em = this.userRepository.getEntityManager();
    await em.persist(user).flush();
    return user;
  }

  async save(user: User): Promise<User> {
    await this.userRepository.getEntityManager().persist(user).flush();
    return user;
  }

  async delete(user: User): Promise<void> {
    const em = this.userRepository.getEntityManager();
    await em.remove(user).flush();
  }
}
