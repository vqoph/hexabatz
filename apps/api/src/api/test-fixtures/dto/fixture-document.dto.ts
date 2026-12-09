import { Type } from 'class-transformer';
import {
  IsArray,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  Validate,
  ValidateNested,
} from 'class-validator';
import type { DocumentBibliography, FixtureDocument } from 'ts-shared';
import { IsCslBibliographyConstraint } from '@/api/documents/dto/document-biblio.dto';
import { DocumentNoteDto } from '@/api/documents/dto/document-note.dto';

export class FixtureDocumentDto implements FixtureDocument {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsEmail()
  userEmail!: string;

  @IsString()
  @MaxLength(255)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  author?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  language?: string;

  @IsOptional()
  @IsString()
  body?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DocumentNoteDto)
  notes?: DocumentNoteDto[];

  @IsOptional()
  @IsArray()
  @Validate(IsCslBibliographyConstraint)
  /** Runtime: plain CSL-JSON items (validated by IsCslBibliographyConstraint). */
  biblio?: DocumentBibliography;

  @IsOptional()
  @IsInt()
  @Min(1)
  revision?: number;
}
