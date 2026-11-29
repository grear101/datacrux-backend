import { Module } from '@nestjs/common';
import { PlatformStaffService } from './platform-staff.service';
import { PlatformStaffController } from './platform-staff.controller';

@Module({
  controllers: [PlatformStaffController],
  providers: [PlatformStaffService],
})
export class PlatformStaffModule {}
