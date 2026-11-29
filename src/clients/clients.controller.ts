import { Body, Controller, Get, Patch, Post, UseGuards } from '@nestjs/common';
import { ClientsService } from './clients.service';
import { UpdateAiSettingsDto } from './dto/update-ai-settings.dto';
import { UpdateWhatsappNumberDto } from './dto/update-whatsapp-number.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ActiveAccountGuard } from '../auth/active-account.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('clients')
@UseGuards(JwtAuthGuard, ActiveAccountGuard) // configuring AMARA's persona and integration is an admin action
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Get('ai-settings')
  getAiSettings(@CurrentUser() user: { clientId: string }) {
    return this.clientsService.getAiSettings(user.clientId);
  }

  // A per-business 'staff' account can view AMARA's persona but not change
  // it - 'owner' and 'admin' only.
  @Patch('ai-settings')
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  updateAiSettings(@Body() dto: UpdateAiSettingsDto, @CurrentUser() user: { clientId: string }) {
    return this.clientsService.updateAiSettings(user.clientId, dto);
  }

  // The API key is sensitive enough (it's what lets anyone embed or swap
  // this business's widget) that 'staff' never sees or touches it.
  @Get('api-key')
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  getApiKey(@CurrentUser() user: { clientId: string }) {
    return this.clientsService.getApiKey(user.clientId);
  }

  @Post('api-key/regenerate')
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  regenerateApiKey(@CurrentUser() user: { clientId: string }) {
    return this.clientsService.regenerateApiKey(user.clientId);
  }

  @Get('whatsapp-number')
  getWhatsappNumber(@CurrentUser() user: { clientId: string }) {
    return this.clientsService.getWhatsappNumber(user.clientId);
  }

  @Patch('whatsapp-number')
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  updateWhatsappNumber(@Body() dto: UpdateWhatsappNumberDto, @CurrentUser() user: { clientId: string }) {
    return this.clientsService.updateWhatsappNumber(user.clientId, dto.whatsappNumber);
  }
}
