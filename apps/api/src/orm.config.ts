import { ConfigService } from '@nestjs/config';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { MikroOrmModuleOptions } from '@mikro-orm/nestjs';

export const getOrmConfig = (configService: ConfigService): MikroOrmModuleOptions => {
  // Detect if we're in CLI context (migrations, schema commands)
  const isCLIContext =
    process.env.MIKRO_ORM_CLI === 'true' ||
    process.argv.some((arg) => arg.includes('mikro-orm')) ||
    process.argv.some((arg) => arg.includes('migration')) ||
    process.argv.some((arg) => arg.includes('schema'));

  return {
    driver: PostgreSqlDriver,
    clientUrl: configService.get<string>('database.url'),
    // Conditional entity discovery
    ...(isCLIContext
      ? {
          // For CLI: use explicit paths (flat domain)
          entities: ['./dist/src/domain/entities/*.entity.js'],
          entitiesTs: ['./src/domain/entities/*.entity.ts'],
        }
      : {
          // For NestJS: use autoLoadEntities to work with forFeature
          autoLoadEntities: true,
        }),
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
  };
};
