import { IsBoolean, IsEmail, IsOptional, MinLength } from 'class-validator';

export class CreatePlatformStaffDto {
  @IsEmail()
  email: string;

  @MinLength(8)
  password: string;

  // The checklist - each is false (needs superadmin approval for that
  // action) unless explicitly granted true here at creation time.
  // Onboarding itself is never in this list: a platform_staff account can
  // always onboard a business, but the result always starts needing
  // approval regardless of these flags - that part isn't configurable.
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
