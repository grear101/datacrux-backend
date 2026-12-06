import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AdCopyService } from './ad-copy.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ActiveAccountGuard } from '../auth/active-account.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('ad-copy')
@UseGuards(JwtAuthGuard, ActiveAccountGuard, RolesGuard)
@Roles('owner', 'admin')
export class AdCopyController {
  constructor(private readonly adCopyService: AdCopyService) {}

  @Get('usage')
  getUsage(@CurrentUser() user: { clientId: string }) {
    return this.adCopyService.getUsage(user.clientId);
  }

  @Post('generate')
  generate(
    @Body('productId') productId: string,
    @Body('platform') platform: string | undefined,
    @CurrentUser() user: { clientId: string },
  ) {
    return this.adCopyService.generateCaption(user.clientId, productId, platform);
  }
}
