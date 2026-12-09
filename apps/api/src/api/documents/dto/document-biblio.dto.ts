import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import {
  IsOptional,
  IsString,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { isCslItem } from 'ts-shared';

@ValidatorConstraint({ name: 'isCslBibliography', async: false })
export class IsCslBibliographyConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return Array.isArray(value) && value.every(isCslItem);
  }

  defaultMessage(): string {
    return 'each biblio item must be a CSL-JSON object with a non-empty string id';
  }
}

/**
 * OpenAPI shape hint for one CSL-JSON item. Request validation uses
 * {@link IsCslBibliographyConstraint} so unknown CSL variables are preserved
 * (no nested class whitelist). Response expose keeps the plain array as-is.
 */
export class DocumentBiblioItemDto {
  @ApiProperty({
    description: 'Cite key referenced by [@id] in the document body',
    example: 'smith2020',
  })
  @Expose()
  @IsString()
  id!: string;

  @ApiPropertyOptional({ example: 'article-journal' })
  @Expose()
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional()
  @Expose()
  @IsOptional()
  @IsString()
  title?: string;
}
