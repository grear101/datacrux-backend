import { IsEmail, IsIn, MinLength } from 'class-validator';

export class CreateTeamMemberDto {
  @IsEmail()
  email: string;

  @MinLength(8)
  password: string;

  // Never 'owner' - there is exactly one owner, set at onboarding, and
  // this endpoint can't create or remove that role.
  @IsIn(['admin', 'staff'])
  role: string;
}
