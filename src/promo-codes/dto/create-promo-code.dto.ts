import { IsDateString, IsInt, IsNumber, IsOptional, IsPositive, IsString, Matches, Min } from 'class-validator';

export class CreatePromoCodeDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{3,30}$/, { message: 'Use 3-30 letters, numbers, hyphens, or underscores.' })
  code: string;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  discountPercent?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  discountAmount?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxUses?: number;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
