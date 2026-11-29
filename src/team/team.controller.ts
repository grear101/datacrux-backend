import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { TeamService } from './team.service';
import { CreateTeamMemberDto } from './dto/create-team-member.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ActiveAccountGuard } from '../auth/active-account.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('team')
@UseGuards(JwtAuthGuard, ActiveAccountGuard, RolesGuard)
@Roles('owner', 'admin') // a per-business 'staff' account has no access to this controller at all
export class TeamController {
  constructor(private readonly teamService: TeamService) {}

  @Get()
  list(@CurrentUser() user: { clientId: string }) {
    return this.teamService.list(user.clientId);
  }

  @Post()
  create(@Body() dto: CreateTeamMemberDto, @CurrentUser() user: { clientId: string }) {
    return this.teamService.create(user.clientId, dto);
  }

  @Patch(':id/active')
  setActive(
    @Param('id') id: string,
    @Body('active') active: boolean,
    @CurrentUser() user: { clientId: string },
  ) {
    return this.teamService.setActive(user.clientId, id, active);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: { clientId: string }) {
    return this.teamService.remove(user.clientId, id);
  }
}
