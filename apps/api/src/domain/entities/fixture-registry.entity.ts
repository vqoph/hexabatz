import { Entity, PrimaryKey, Property, Unique } from '@mikro-orm/core';

export type FixtureEntityType = 'user' | 'document';

/**
 * Tracks rows created by POST /api/test/fixtures so reset can delete only
 * those, leaving real local data (e.g. the seeded super admin) intact.
 */
@Entity({ tableName: 'fixture_registry' })
@Unique({ properties: ['entityType', 'entityId'] })
export class FixtureRegistry {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ type: 'varchar', length: 32, fieldName: 'entity_type' })
  entityType!: FixtureEntityType;

  @Property({ type: 'uuid', fieldName: 'entity_id' })
  entityId!: string;

  @Property({ type: 'varchar', length: 255, fieldName: 'fixture_name' })
  fixtureName!: string;

  @Property({ type: 'timestamp', defaultRaw: 'CURRENT_TIMESTAMP' })
  createdAt!: Date;
}
