import { IsBoolean, IsOptional } from 'class-validator';

export class UpdatePlatformStaffDto {
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsBoolean()
  suspendBusiness?: boolean;

  @IsOptional()
  @IsBoolean()
  changePlan?: boolean;

  @IsOptional()
  @IsBoolean()
  resetPassword?: boolean;

  @IsOptional()
  @IsBoolean()
  extendTrial?: boolean;
}
