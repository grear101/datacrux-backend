import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePromoCodeDto } from './dto/create-promo-code.dto';
import { UpdatePromoCodeDto } from './dto/update-promo-code.dto';

@Injectable()
export class PromoCodesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(clientId: string) {
    return this.prisma.promoCode.findMany({ where: { clientId }, orderBy: { createdAt: 'desc' } });
  }

  async create(clientId: string, dto: CreatePromoCodeDto) {
    const hasPercent = dto.discountPercent !== undefined;
    const hasAmount = dto.discountAmount !== undefined;
    if (hasPercent === hasAmount) {
      throw new BadRequestException('Set either a percentage discount or a fixed amount discount, not both.');
    }

    const normalizedCode = dto.code.toUpperCase();
    const existing = await this.prisma.promoCode.findUnique({
      where: { clientId_code: { clientId, code: normalizedCode } },
    });
    if (existing) {
      throw new BadRequestException('You already have a promo code with this name.');
    }

    return this.prisma.promoCode.create({
      data: {
        clientId,
        code: normalizedCode,
        discountPercent: dto.discountPercent,
        discountAmount: dto.discountAmount,
        maxUses: dto.maxUses,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      },
    });
  }

  async update(clientId: string, id: string, dto: UpdatePromoCodeDto) {
    const existing = await this.prisma.promoCode.findFirst({ where: { id, clientId } });
    if (!existing) {
      throw new NotFoundException('Promo code not found.');
    }
    return this.prisma.promoCode.update({
      where: { id },
      data: {
        ...(dto.active !== undefined ? { active: dto.active } : {}),
        ...(dto.maxUses !== undefined ? { maxUses: dto.maxUses } : {}),
        ...(dto.expiresAt !== undefined ? { expiresAt: new Date(dto.expiresAt) } : {}),
      },
    });
  }

  async remove(clientId: string, id: string) {
    const existing = await this.prisma.promoCode.findFirst({ where: { id, clientId } });
    if (!existing) {
      throw new NotFoundException('Promo code not found.');
    }
    await this.prisma.promoCode.delete({ where: { id } });
    return { removed: true };
  }

  async validateCode(clientId: string, code: string) {
    const promo = await this.prisma.promoCode.findUnique({
      where: { clientId_code: { clientId, code: code.toUpperCase().trim() } },
    });

    if (!promo) {
      return { valid: false, reason: 'not_found' };
    }
    if (!promo.active) {
      return { valid: false, reason: 'inactive' };
    }
    if (promo.expiresAt && promo.expiresAt.getTime() < Date.now()) {
      return { valid: false, reason: 'expired' };
    }
    if (promo.maxUses != null && promo.usedCount >= promo.maxUses) {
      return { valid: false, reason: 'used_up' };
    }

    return {
      valid: true,
      discountPercent: promo.discountPercent ? Number(promo.discountPercent) : undefined,
      discountAmount: promo.discountAmount ? Number(promo.discountAmount) : undefined,
    };
  }

  async recordUsage(clientId: string, code: string) {
    try {
      await this.prisma.promoCode.update({
        where: { clientId_code: { clientId, code: code.toUpperCase().trim() } },
        data: { usedCount: { increment: 1 } },
      });
    } catch {
      // Code may have been deleted since - fine, the order itself already went through correctly.
    }
  }
}
