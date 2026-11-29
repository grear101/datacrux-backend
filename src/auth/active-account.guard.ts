import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// Always list this AFTER JwtAuthGuard: @UseGuards(JwtAuthGuard, ActiveAccountGuard)
// JwtAuthGuard only checks that the token is validly signed and unexpired -
// it has no way to know if the account has since been disabled. This adds
// that one extra check, so disabling a login takes effect immediately
// instead of only after the existing token expires.
@Injectable()
export class ActiveAccountGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const userId = request.user?.userId;
    if (!userId) {
      return true; // no authenticated user on this request - nothing to check
    }

    const admin = await this.prisma.adminUser.findUnique({ where: { id: userId }, select: { active: true } });
    if (admin && !admin.active) {
      throw new UnauthorizedException('This account has been disabled.');
    }
    return true;
  }
}
