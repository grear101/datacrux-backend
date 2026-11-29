import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePlatformStaffDto } from './dto/create-platform-staff.dto';
import { UpdatePlatformStaffDto } from './dto/update-platform-staff.dto';

const PERMISSION_KEYS = ['suspendBusiness', 'changePlan', 'resetPassword', 'extendTrial'] as const;

@Injectable()
export class PlatformStaffService {
  constructor(private readonly prisma: PrismaService) {}

  /** The Datacrux team's own internal Client record - looked up by its plan, never a hardcoded ID. */
  private async getInternalClient() {
    const internal = await this.prisma.client.findFirst({ where: { plan: 'internal' } });
    if (!internal) {
      throw new BadRequestException("Could not find Datacrux's own internal account.");
    }
    return internal;
  }

  async list() {
    const staff = await this.prisma.adminUser.findMany({
      where: { role: 'platform_staff' },
      select: { id: true, email: true, active: true, permissions: true, lastLoginAt: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
    return staff;
  }

  async create(dto: CreatePlatformStaffDto) {
    const existing = await this.prisma.adminUser.findUnique({ where: { email: dto.email } });
    if (existing) {
      throw new BadRequestException('An account with this email already exists.');
    }

    const internal = await this.getInternalClient();
    const passwordHash = await bcrypt.hash(dto.password, 10);

    const permissions: Record<string, boolean> = {};
    for (const key of PERMISSION_KEYS) {
      permissions[key] = dto[key] ?? false;
    }

    const created = await this.prisma.adminUser.create({
      data: {
        clientId: internal.id,
        email: dto.email,
        passwordHash,
        role: 'platform_staff',
        permissions,
      },
    });

    return { id: created.id, email: created.email, active: created.active, permissions };
  }

  async update(id: string, dto: UpdatePlatformStaffDto) {
    const staff = await this.prisma.adminUser.findFirst({ where: { id, role: 'platform_staff' } });
    if (!staff) {
      throw new NotFoundException('Platform staff account not found.');
    }

    const currentPermissions = (staff.permissions as Record<string, boolean>) ?? {};
    const nextPermissions = { ...currentPermissions };
    for (const key of PERMISSION_KEYS) {
      if (dto[key] !== undefined) {
        nextPermissions[key] = dto[key] as boolean;
      }
    }

    const updated = await this.prisma.adminUser.update({
      where: { id },
      data: {
        ...(dto.active !== undefined ? { active: dto.active } : {}),
        permissions: nextPermissions,
      },
    });

    return { id: updated.id, email: updated.email, active: updated.active, permissions: nextPermissions };
  }
}
