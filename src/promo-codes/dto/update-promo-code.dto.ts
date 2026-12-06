import { IsBoolean, IsDateString, IsInt, IsOptional, Min } from 'class-validator';

export class UpdatePromoCodeDto {
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxUses?: number;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
