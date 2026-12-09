import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsOptional, ValidateNested } from 'class-validator';
import type { LoadFixturesPayload } from 'ts-shared';
import { FixtureUserDto } from './fixture-user.dto';
import { FixtureDocumentDto } from './fixture-document.dto';
import { FixtureMemberDto } from './fixture-member.dto';

export class LoadFixturesDto implements LoadFixturesPayload {
  @IsOptional()
  @IsBoolean()
  reset?: boolean = true;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FixtureUserDto)
  users?: FixtureUserDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FixtureDocumentDto)
  documents?: FixtureDocumentDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FixtureMemberDto)
  members?: FixtureMemberDto[];
}
