import { Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import { type DocumentEditorAddons, DEFAULT_DOCUMENT_EDITOR_ADDONS } from 'ts-shared';

export type { DocumentEditorAddons };
export { DEFAULT_DOCUMENT_EDITOR_ADDONS };

/**
 * Nested under DocumentResponseDto with excludeExtraneousValues — every
 * serialized field must carry @Expose() or the client receives `{}`.
 */
export class DocumentEditorAddonsDto implements DocumentEditorAddons {
  @ApiProperty({
    description: 'Enable Math toolbar insert controls (inline and block math)',
    default: false,
  })
  @Expose()
  @IsBoolean()
  math!: boolean;
}
