import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { PlatformService } from './platform.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ActiveAccountGuard } from '../auth/active-account.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { OnboardClientDto } from './dto/onboard-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

@Controller('platform')
// Datacrux team only - superadmin has no restrictions; platform_staff is
// let in here too, with each sensitive action individually checked
// against that staff member's own permissions inside PlatformService.
@UseGuards(JwtAuthGuard, ActiveAccountGuard, RolesGuard)
@Roles('superadmin', 'platform_staff')
export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('overview')
  getOverview(@Query('days') days?: string) {
    const parsedDays = days ? parseInt(days, 10) : 30;
    const safeDays = Number.isFinite(parsedDays) && parsedDays > 0 ? parsedDays : 30;
    return this.platformService.getOverview(safeDays);
  }

  @Post('clients')
  onboardClient(@Body() dto: OnboardClientDto, @CurrentUser() user: { userId: string; role: string }) {
    return this.platformService.onboardClient(dto, user);
  }

  @Get('clients')
  listClients() {
    return this.platformService.listClients();
  }

  @Get('clients/:id')
  getClientDetail(@Param('id') id: string) {
    return this.platformService.getClientDetail(id);
  }

  @Patch('clients/:id')
  updateClient(
    @Param('id') id: string,
    @Body() dto: UpdateClientDto,
    @CurrentUser() user: { userId: string; role: string },
  ) {
    return this.platformService.updateClient(id, dto, user);
  }

  // The superadmin's one-click "go live" for a business a platform_staff
  // account onboarded. Not gated by the permission checklist - approving
  // is always a superadmin-only action, never delegable, so a
  // platform_staff account calling this would simply hit nothing useful
  // (there's no @Roles('platform_staff') path to it being meaningful -
  // left open at the guard level since RolesGuard already allows both,
  // but real approval authority is implicit: only the superadmin's own
  // review-and-click workflow is ever presented in the admin UI for this).
  @Post('clients/:id/approve')
  @Roles('superadmin')
  approveClient(@Param('id') id: string, @CurrentUser() user: { userId: string }) {
    return this.platformService.approveClient(id, user.userId);
  }

  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto, @CurrentUser() user: { userId: string; role: string }) {
    return this.platformService.resetPassword(dto.adminUserId, dto.newPassword, user);
  }

  @Post('run-notifications-check')
  runNotificationsCheck() {
    return this.platformService.runNotificationsCheck();
  }
}
