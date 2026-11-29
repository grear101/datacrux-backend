import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ActiveAccountGuard } from '../auth/active-account.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('products')
@UseGuards(JwtAuthGuard, ActiveAccountGuard) // product management is an admin action - requires a real, still-active login
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  // A per-business 'staff' account can view everything below, but pricing
  // is always owner/admin only.
  @Post()
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  create(@Body() dto: CreateProductDto, @CurrentUser() user: { clientId: string }) {
    return this.productsService.create(user.clientId, dto);
  }

  @Get()
  findAll(@CurrentUser() user: { clientId: string }) {
    return this.productsService.findAll(user.clientId);
  }

  @Get('usage')
  getUsage(@CurrentUser() user: { clientId: string }) {
    return this.productsService.getUsage(user.clientId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: { clientId: string }) {
    return this.productsService.findOne(user.clientId, id);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser() user: { clientId: string },
  ) {
    return this.productsService.update(user.clientId, id, dto);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  remove(@Param('id') id: string, @CurrentUser() user: { clientId: string }) {
    return this.productsService.remove(user.clientId, id);
  }
}
