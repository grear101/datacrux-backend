import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTeamMemberDto } from './dto/create-team-member.dto';

@Injectable()
export class TeamService {
  constructor(private readonly prisma: PrismaService) {}

  async list(clientId: string) {
    const members = await this.prisma.adminUser.findMany({
      where: { clientId },
      select: { id: true, email: true, role: true, active: true, lastLoginAt: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
    return members;
  }

  async create(clientId: string, dto: CreateTeamMemberDto) {
    const existing = await this.prisma.adminUser.findUnique({ where: { email: dto.email } });
    if (existing) {
      throw new BadRequestException('An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const member = await this.prisma.adminUser.create({
      data: { clientId, email: dto.email, passwordHash, role: dto.role },
    });
    return { id: member.id, email: member.email, role: member.role, active: member.active };
  }

  async setActive(clientId: string, memberId: string, active: boolean) {
    const member = await this.prisma.adminUser.findFirst({ where: { id: memberId, clientId } });
    if (!member) {
      throw new NotFoundException('Team member not found.');
    }
    if (member.role === 'owner') {
      throw new ForbiddenException("The business owner's own login can't be disabled here.");
    }

    await this.prisma.adminUser.update({ where: { id: memberId }, data: { active } });
    return { id: memberId, active };
  }

  async remove(clientId: string, memberId: string) {
    const member = await this.prisma.adminUser.findFirst({ where: { id: memberId, clientId } });
    if (!member) {
      throw new NotFoundException('Team member not found.');
    }
    if (member.role === 'owner') {
      throw new ForbiddenException("The business owner's own login can't be removed here.");
    }

    await this.prisma.adminUser.delete({ where: { id: memberId } });
    return { removed: true };
  }
}
