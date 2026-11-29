import { Type } from 'class-transformer';
import { IsArray, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';

class ApplicationFormFieldDto {
  // Omit for a brand-new field - the service generates a stable id.
  // Always include it for an existing field, so its past answers stay
  // linked even if the label is edited.
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
  @MaxLength(120)
  label: string;
}

export class UpdateApplicationFormDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ApplicationFormFieldDto)
  fields?: ApplicationFormFieldDto[];
}
