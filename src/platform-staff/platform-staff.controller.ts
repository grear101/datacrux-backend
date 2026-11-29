import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { PlatformStaffService } from './platform-staff.service';
import { CreatePlatformStaffDto } from './dto/create-platform-staff.dto';
import { UpdatePlatformStaffDto } from './dto/update-platform-staff.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ActiveAccountGuard } from '../auth/active-account.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('platform-staff')
@UseGuards(JwtAuthGuard, ActiveAccountGuard, RolesGuard)
@Roles('superadmin') // only the superadmin manages Datacrux's own team - platform_staff can't manage each other
export class PlatformStaffController {
  constructor(private readonly platformStaffService: PlatformStaffService) {}

  @Get()
  list() {
    return this.platformStaffService.list();
  }

  @Post()
  create(@Body() dto: CreatePlatformStaffDto) {
    return this.platformStaffService.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdatePlatformStaffDto) {
    return this.platformStaffService.update(id, dto);
  }
}
