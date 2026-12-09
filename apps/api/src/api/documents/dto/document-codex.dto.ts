import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { CODEX_CARD_COLOR_TOKENS, type CodexCardColor, type CodexLayer } from 'ts-shared';

const CODEX_LAYERS: readonly CodexLayer[] = ['fabula', 'sjuzhet'];

export class CodexCardPositionDto {
  @ApiProperty()
  @Expose()
  @IsNumber()
  x!: number;

  @ApiProperty()
  @Expose()
  @IsNumber()
  y!: number;
}

export class CodexCardDto {
  @ApiProperty()
  @Expose()
  @IsString()
  id!: string;

  @ApiProperty()
  @Expose()
  @IsString()
  title!: string;

  @ApiProperty()
  @Expose()
  @IsString()
  body!: string;

  @ApiPropertyOptional()
  @Expose()
  @IsOptional()
  @IsString()
  kind?: string;

  @ApiPropertyOptional({ enum: CODEX_LAYERS })
  @Expose()
  @IsOptional()
  @IsIn([...CODEX_LAYERS])
  layer?: CodexLayer;

  @ApiPropertyOptional({ type: [String] })
  @Expose()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ enum: CODEX_CARD_COLOR_TOKENS })
  @Expose()
  @IsOptional()
  @IsIn([...CODEX_CARD_COLOR_TOKENS])
  color?: CodexCardColor;

  @ApiPropertyOptional({ type: CodexCardPositionDto })
  @Expose()
  @IsOptional()
  @ValidateNested()
  @Type(() => CodexCardPositionDto)
  position?: CodexCardPositionDto;

  @ApiPropertyOptional()
  @Expose()
  @IsOptional()
  @IsNumber()
  order?: number;

  @ApiPropertyOptional({
    description: 'Parallel Fabula narration sequence (author order, not createdAt).',
  })
  @Expose()
  @IsOptional()
  @IsNumber()
  fabulaOrder?: number;

  @ApiProperty()
  @Expose()
  @IsString()
  createdAt!: string;

  @ApiProperty()
  @Expose()
  @IsString()
  updatedAt!: string;
}

export class CodexRelationDto {
  @ApiProperty()
  @Expose()
  @IsString()
  id!: string;

  @ApiProperty()
  @Expose()
  @IsString()
  sourceId!: string;

  @ApiProperty()
  @Expose()
  @IsString()
  targetId!: string;

  @ApiPropertyOptional()
  @Expose()
  @IsOptional()
  @IsString()
  label?: string;
}

export class DocumentCodexDto {
  @ApiProperty({ type: [CodexCardDto] })
  @Expose()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CodexCardDto)
  cards!: CodexCardDto[];

  @ApiProperty({ type: [CodexRelationDto] })
  @Expose()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CodexRelationDto)
  relations!: CodexRelationDto[];
}

/** PUT /documents/:id/codex body — Codex payload plus optional checkpoint policy. */
export class PutDocumentCodexDto extends DocumentCodexDto {
  @ApiPropertyOptional({
    description:
      'History checkpoint policy for this write. `auto` checkpoints at most every 3 minutes while content changed; `manual` always checkpoints; `skip` never does.',
    enum: ['auto', 'manual', 'skip'],
    default: 'auto',
  })
  @IsOptional()
  @IsString()
  @IsIn(['auto', 'manual', 'skip'])
  checkpointMode?: 'auto' | 'manual' | 'skip';
}

export class SuggestCodexTagsBodyDto {
  @ApiProperty({ description: 'Codex card id being edited' })
  @IsString()
  cardId!: string;

  @ApiPropertyOptional({ description: 'Unsaved title draft' })
  @Expose()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ description: 'Unsaved body draft' })
  @Expose()
  @IsOptional()
  @IsString()
  body?: string;

  @ApiPropertyOptional({ type: [String], description: 'Unsaved tags draft' })
  @Expose()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ description: 'Unsaved kind/layer draft' })
  @Expose()
  @IsOptional()
  @IsString()
  kind?: string;
}

export class SuggestedCodexTagDto {
  @ApiProperty()
  @Expose()
  @IsString()
  label!: string;

  @ApiProperty()
  @Expose()
  @IsNumber()
  score!: number;

  @ApiProperty()
  @Expose()
  @IsBoolean()
  fromPostIt!: boolean;

  @ApiProperty()
  @Expose()
  @IsBoolean()
  alreadyInDocument!: boolean;
}

export class SuggestCodexTagsResponseDto {
  @ApiProperty({ type: [SuggestedCodexTagDto] })
  @Expose()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SuggestedCodexTagDto)
  suggestions!: SuggestedCodexTagDto[];
}
