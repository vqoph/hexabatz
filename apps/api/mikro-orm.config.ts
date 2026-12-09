import { defineConfig } from '@mikro-orm/postgresql';
import { ConfigService } from '@nestjs/config';

const configService = new ConfigService();

const config = defineConfig({
  clientUrl:
    configService.get<string>('database.url') ||
    'postgresql://hexabatz:hexabatz@localhost:5432/hexabatz',
  entities: ['./src/domain/entities/*.entity.ts'],
  migrations: {
    path: './migrations',
    glob: 'Migration*.ts',
    transactional: true,
    disableForeignKeys: false,
    allOrNothing: true,
    dropTables: false,
    safe: false,
    snapshot: true,
    emit: 'ts',
  },
  seeder: {
    path: './seeders',
    pathTs: './seeders',
    defaultSeeder: 'DatabaseSeeder',
    glob: '!(*.d).{js,ts}',
    emit: 'ts',
    fileName: (className: string) => className,
  },
});

export default config;
