import { Body, Controller, Get, Header, Patch, UseGuards } from '@nestjs/common';
import { ApplicationsService } from './applications.service';
import { UpdateApplicationFormDto } from './dto/update-application-form.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ActiveAccountGuard } from '../auth/active-account.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('applications')
@UseGuards(JwtAuthGuard, ActiveAccountGuard)
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Get('form')
  getForm(@CurrentUser() user: { clientId: string }) {
    return this.applicationsService.getForm(user.clientId);
  }

  // Editing the form itself is pricing-adjacent business configuration -
  // a per-business 'staff' login can view submissions but not redesign
  // the form.
  @Patch('form')
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  updateForm(@Body() dto: UpdateApplicationFormDto, @CurrentUser() user: { clientId: string }) {
    return this.applicationsService.updateForm(user.clientId, dto);
  }

  @Get('submissions')
  listSubmissions(@CurrentUser() user: { clientId: string }) {
    return this.applicationsService.listSubmissions(user.clientId);
  }

  @Get('submissions/export')
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="applications.csv"')
  async exportCsv(@CurrentUser() user: { clientId: string }) {
    return this.applicationsService.exportCsv(user.clientId);
  }
}
