import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { PromoCodesService } from './promo-codes.service';
import { CreatePromoCodeDto } from './dto/create-promo-code.dto';
import { UpdatePromoCodeDto } from './dto/update-promo-code.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ActiveAccountGuard } from '../auth/active-account.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('promo-codes')
@UseGuards(JwtAuthGuard, ActiveAccountGuard, RolesGuard)
@Roles('owner', 'admin')
export class PromoCodesController {
  constructor(private readonly promoCodesService: PromoCodesService) {}

  @Get()
  list(@CurrentUser() user: { clientId: string }) {
    return this.promoCodesService.list(user.clientId);
  }

  @Post()
  create(@Body() dto: CreatePromoCodeDto, @CurrentUser() user: { clientId: string }) {
    return this.promoCodesService.create(user.clientId, dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdatePromoCodeDto, @CurrentUser() user: { clientId: string }) {
    return this.promoCodesService.update(user.clientId, id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: { clientId: string }) {
    return this.promoCodesService.remove(user.clientId, id);
  }
}
