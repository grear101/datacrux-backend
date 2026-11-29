import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationsSchedulerService } from '../notifications/notifications-scheduler.service';
import { OnboardClientDto } from './dto/onboard-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import { effectiveStatus, startOfMonthLagos } from '../common/subscription.util';

const DEFAULT_TRIAL_DAYS = 7;

const DEFAULT_PRODUCT_LIMIT_BY_PLAN: Record<string, number | null> = {
  standard: 20,
  premium: 50,
  enterprise: null,
};

const NON_INTERNAL_FILTER = { OR: [{ plan: null }, { plan: { not: 'internal' } }] };

@Injectable()
export class PlatformService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly notificationsScheduler: NotificationsSchedulerService,
  ) {}

  /**
   * The one gate every sensitive platform action (suspend, change plan,
   * reset a password, extend a trial) goes through. The superadmin can
   * always do anything. A platform_staff account can only do it if their
   * own permissions checklist says so - set once, at account creation,
   * by the superadmin. Anyone else (a business's own admin/owner/staff)
   * should never reach these methods at all, but this is checked anyway
   * rather than assumed.
   */
  private async assertPlatformPermission(actor: { userId: string; role: string }, permissionKey: string) {
    if (actor.role === 'superadmin') {
      return;
    }
    if (actor.role !== 'platform_staff') {
      throw new ForbiddenException("You don't have permission to do this.");
    }
    const staffAccount = await this.prisma.adminUser.findUnique({ where: { id: actor.userId } });
    const permissions = (staffAccount?.permissions as Record<string, boolean>) ?? {};
    if (!permissions[permissionKey]) {
      throw new ForbiddenException(
        'This action needs approval from the Datacrux superadmin - ask them to grant you this permission, or to do it directly.',
      );
    }
  }

  async onboardClient(dto: OnboardClientDto, actor: { userId: string; role: string }) {
    const existingEmail = await this.prisma.adminUser.findUnique({ where: { email: dto.ownerEmail } });
    if (existingEmail) {
      throw new BadRequestException('An admin account with this email already exists.');
    }

    const trialEndsAt =
      dto.subscription === 'trial'
        ? this.daysFromNow(dto.trialDays ?? DEFAULT_TRIAL_DAYS)
        : null;

    const productLimit =
      dto.productLimit !== undefined ? dto.productLimit : DEFAULT_PRODUCT_LIMIT_BY_PLAN[dto.plan] ?? null;

    // A platform_staff account can onboard a business immediately, but it
    // always starts needing the superadmin's one-click approval before
    // the widget goes live - this isn't one of the configurable
    // permissions, it's a fixed rule for every platform_staff onboarding.
    const needsApproval = actor.role === 'platform_staff';

    const apiKey = 'dcx_' + crypto.randomBytes(24).toString('hex');
    const passwordHash = await bcrypt.hash(dto.ownerPassword, 10);

    const client = await this.prisma.client.create({
      data: {
        name: dto.businessName,
        apiKey,
        whatsappNumber: dto.whatsappNumber?.replace(/\D/g, '') || null,
        subscription: dto.subscription,
        plan: dto.plan,
        conversationLimit: dto.conversationLimit ?? null,
        productLimit,
        trialEndsAt,
        setupFeePaid: dto.setupFeePaid ?? false,
        needsApproval,
        users: {
          create: {
            email: dto.ownerEmail,
            passwordHash,
            role: 'owner',
          },
        },
      },
      include: { users: true },
    });

    await this.audit(actor.userId, client.id, 'platform.onboardClient', {
      businessName: dto.businessName,
      plan: dto.plan,
      subscription: dto.subscription,
      conversationLimit: dto.conversationLimit ?? null,
      productLimit,
      needsApproval,
      trialDays: dto.subscription === 'trial' ? dto.trialDays ?? DEFAULT_TRIAL_DAYS : null,
    });

    return {
      clientId: client.id,
      businessName: client.name,
      apiKey: client.apiKey,
      ownerEmail: dto.ownerEmail,
      plan: client.plan,
      subscription: client.subscription,
      trialEndsAt: client.trialEndsAt,
      productLimit: client.productLimit,
      needsApproval,
    };
  }

  /** The superadmin's one-click "go live" - the only way needsApproval ever clears. */
  async approveClient(clientId: string, actorId: string) {
    const client = await this.prisma.client.findUnique({ where: { id: clientId } });
    if (!client) {
      throw new NotFoundException('Business not found.');
    }
    await this.prisma.client.update({ where: { id: clientId }, data: { needsApproval: false } });
    await this.audit(actorId, clientId, 'platform.approveClient', {});
    return { id: clientId, needsApproval: false };
  }

  async listClients() {
    const clients = await this.prisma.client.findMany({
      where: NON_INTERNAL_FILTER,
      include: { users: { select: { email: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const [usageMap, productCounts] = await Promise.all([this.usageByClient(), this.productCountByClient()]);

    return clients.map((client) => {
      const usage = usageMap.get(client.id);
      return {
        id: client.id,
        name: client.name,
        plan: client.plan,
        status: effectiveStatus(client),
        subscription: client.subscription,
        needsApproval: client.needsApproval,
        conversationLimit: client.conversationLimit,
        conversationsThisMonth: usage?.thisMonth ?? 0,
        conversationsAllTime: usage?.allTime ?? 0,
        tokensAllTime: usage?.tokens ?? 0,
        productLimit: client.productLimit,
        productsUsed: productCounts.get(client.id) ?? 0,
        trialEndsAt: client.trialEndsAt,
        setupFeePaid: client.setupFeePaid,
        ownerEmails: client.users.map((u) => u.email),
        createdAt: client.createdAt,
      };
    });
  }

  async getClientDetail(clientId: string) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      include: { users: { select: { id: true, email: true, role: true, lastLoginAt: true } } },
    });
    if (!client) {
      throw new NotFoundException('Business not found.');
    }

    const [usageMap, productsUsed] = await Promise.all([
      this.usageByClient(clientId),
      this.prisma.product.count({ where: { clientId } }),
    ]);
    const usage = usageMap.get(clientId);

    return {
      id: client.id,
      name: client.name,
      plan: client.plan,
      status: effectiveStatus(client),
      subscription: client.subscription,
      needsApproval: client.needsApproval,
      conversationLimit: client.conversationLimit,
      conversationsThisMonth: usage?.thisMonth ?? 0,
      conversationsAllTime: usage?.allTime ?? 0,
      tokensAllTime: usage?.tokens ?? 0,
      productLimit: client.productLimit,
      productsUsed,
      trialEndsAt: client.trialEndsAt,
      setupFeePaid: client.setupFeePaid,
      whatsappNumber: client.whatsappNumber,
      createdAt: client.createdAt,
      admins: client.users,
    };
  }

  async updateClient(clientId: string, dto: UpdateClientDto, actor: { userId: string; role: string }) {
    const client = await this.prisma.client.findUnique({ where: { id: clientId } });
    if (!client) {
      throw new NotFoundException('Business not found.');
    }
    if (client.plan === 'internal') {
      throw new ForbiddenException("The Datacrux team's own account can't be edited here.");
    }

    // Each kind of change checked against its own permission - a
    // platform_staff account might be allowed to extend a trial but not
    // suspend a business, for instance.
    if (dto.subscription !== undefined) {
      await this.assertPlatformPermission(actor, 'suspendBusiness');
    }
    if (dto.plan !== undefined) {
      await this.assertPlatformPermission(actor, 'changePlan');
    }
    if (dto.extendTrialDays) {
      await this.assertPlatformPermission(actor, 'extendTrial');
    }

    const data: Record<string, unknown> = {};
    if (dto.plan !== undefined) data.plan = dto.plan;
    if (dto.unlimited) {
      data.conversationLimit = null;
    } else if (dto.conversationLimit !== undefined) {
      data.conversationLimit = dto.conversationLimit;
    }
    if (dto.productsUnlimited) {
      data.productLimit = null;
    } else if (dto.productLimit !== undefined) {
      data.productLimit = dto.productLimit;
    }
    if (dto.setupFeePaid !== undefined) data.setupFeePaid = dto.setupFeePaid;
    if (dto.extendTrialDays) {
      const base = client.trialEndsAt && client.trialEndsAt.getTime() > Date.now() ? client.trialEndsAt : new Date();
      data.trialEndsAt = this.daysFromNow(dto.extendTrialDays, base);
    }

    const wasSuspended = client.subscription === 'suspended';
    if (dto.subscription !== undefined) {
      data.subscription = dto.subscription;
    }

    const updated = await this.prisma.client.update({ where: { id: clientId }, data });

    await this.audit(actor.userId, clientId, 'platform.updateClient', { changes: dto });

    if (dto.subscription === 'suspended' && !wasSuspended) {
      await this.notificationsService.notifyAccountSuspended(clientId);
    } else if (wasSuspended && dto.subscription && dto.subscription !== 'suspended') {
      await this.notificationsService.notifyAccountReactivated(clientId);
    }

    return { id: updated.id, ...data };
  }

  async resetPassword(adminUserId: string, newPassword: string, actor: { userId: string; role: string }) {
    await this.assertPlatformPermission(actor, 'resetPassword');

    const admin = await this.prisma.adminUser.findUnique({ where: { id: adminUserId } });
    if (!admin) {
      throw new NotFoundException('Admin account not found.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await this.prisma.adminUser.update({ where: { id: adminUserId }, data: { passwordHash } });

    await this.audit(actor.userId, admin.clientId, 'platform.resetPassword', { adminUserId, adminEmail: admin.email });

    return { adminUserId, email: admin.email };
  }

  // Low-risk and read-only-ish, so deliberately NOT gated behind the
  // permission checklist - any platform_staff account can always do this.
  async runNotificationsCheck() {
    await this.notificationsScheduler.runDailyChecks();
    return { ok: true, message: 'Daily notification check ran. Check Resend/your test inbox and the notification_logs table.' };
  }

  async getOverview(days: number) {
    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);

    const previousSince = new Date(since);
    previousSince.setDate(previousSince.getDate() - days);

    const [clients, orders, previousPeriodRevenue, conversations, negotiationLogs, handoverCount] = await Promise.all([
      this.prisma.client.findMany({
        where: NON_INTERNAL_FILTER,
        select: { id: true, name: true, subscription: true, trialEndsAt: true, conversationLimit: true },
      }),
      this.prisma.order.findMany({
        where: { client: NON_INTERNAL_FILTER, createdAt: { gte: since } },
        select: { finalAmount: true },
      }),
      this.prisma.order.aggregate({
        where: { client: NON_INTERNAL_FILTER, createdAt: { gte: previousSince, lt: since } },
        _sum: { finalAmount: true },
      }),
      this.prisma.conversation.findMany({
        where: { client: NON_INTERNAL_FILTER, createdAt: { gte: since } },
        select: { tokenUsage: true, customerId: true },
      }),
      this.prisma.auditLog.findMany({
        where: { client: NON_INTERNAL_FILTER, action: 'negotiation.evaluate', createdAt: { gte: since } },
        select: { result: true, metadata: true },
      }),
      this.prisma.handoverRequest.count({
        where: { client: NON_INTERNAL_FILTER, createdAt: { gte: since } },
      }),
    ]);

    const businessCounts = { active: 0, trial: 0, trialExpired: 0, suspended: 0, total: clients.length };
    for (const c of clients) {
      const status = effectiveStatus(c);
      if (status === 'active') businessCounts.active++;
      else if (status === 'trial') businessCounts.trial++;
      else if (status === 'trial_expired') businessCounts.trialExpired++;
      else if (status === 'suspended') businessCounts.suspended++;
    }

    const totalRevenue = orders.reduce((sum, o) => sum + Number(o.finalAmount), 0);
    const previousRevenue = Number(previousPeriodRevenue._sum.finalAmount ?? 0);
    const percentChange =
      previousRevenue > 0 ? Math.round(((totalRevenue - previousRevenue) / previousRevenue) * 1000) / 10 : null;

    const totalConversations = conversations.length;
    const totalTokens = conversations.reduce((sum, c) => sum + c.tokenUsage, 0);
    const uniqueCustomers = new Set(conversations.map((c) => c.customerId).filter(Boolean)).size;

    const negotiationAttempts = negotiationLogs.length;
    const approvedCount = negotiationLogs.filter((l) => l.result === 'success').length;
    const discountPercents = negotiationLogs
      .map((l) => (l.metadata as any)?.discountPercent)
      .filter((d): d is number => typeof d === 'number' && d > 0);
    const avgDiscountPercent = discountPercents.length
      ? Math.round((discountPercents.reduce((a, b) => a + b, 0) / discountPercents.length) * 100) / 100
      : 0;

    const conversionRate = totalConversations > 0 ? Math.round((orders.length / totalConversations) * 10000) / 100 : 0;
    const handoverRate = totalConversations > 0 ? Math.round((handoverCount / totalConversations) * 10000) / 100 : 0;

    const usageMap = await this.usageByClient();
    const businessesNearLimit = clients
      .filter((c) => c.conversationLimit != null)
      .map((c) => ({
        id: c.id,
        name: c.name,
        usedThisMonth: usageMap.get(c.id)?.thisMonth ?? 0,
        limit: c.conversationLimit as number,
      }))
      .filter((c) => c.usedThisMonth / c.limit >= 0.8)
      .sort((a, b) => b.usedThisMonth / b.limit - a.usedThisMonth / a.limit);

    const now = new Date();
    const trialsEndingSoon = clients
      .filter((c) => c.subscription === 'trial' && c.trialEndsAt && c.trialEndsAt.getTime() > now.getTime())
      .map((c) => ({
        id: c.id,
        name: c.name,
        trialEndsAt: c.trialEndsAt as Date,
        daysLeft: Math.ceil((c.trialEndsAt!.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)),
      }))
      .filter((c) => c.daysLeft <= 3)
      .sort((a, b) => a.daysLeft - b.daysLeft);

    return {
      periodDays: days,
      businesses: businessCounts,
      revenue: { total: totalRevenue, previousPeriodTotal: previousRevenue, percentChange },
      orders: { total: orders.length },
      conversations: { total: totalConversations },
      uniqueCustomers,
      tokensUsed: totalTokens,
      conversionRate,
      negotiation: {
        totalAttempts: negotiationAttempts,
        approvedCount,
        approvalRate: negotiationAttempts > 0 ? Math.round((approvedCount / negotiationAttempts) * 10000) / 100 : 0,
        avgDiscountPercent,
      },
      handovers: { total: handoverCount, handoverRate },
      highlights: { businessesNearLimit, trialsEndingSoon },
    };
  }

  private async usageByClient(onlyClientId?: string) {
    const where = onlyClientId ? { clientId: onlyClientId } : {};

    const [thisMonthGroups, allTimeGroups] = await Promise.all([
      this.prisma.conversation.groupBy({
        by: ['clientId'],
        where: { ...where, createdAt: { gte: startOfMonthLagos() } },
        _count: { _all: true },
      }),
      this.prisma.conversation.groupBy({
        by: ['clientId'],
        where,
        _count: { _all: true },
        _sum: { tokenUsage: true },
      }),
    ]);

    const map = new Map<string, { thisMonth: number; allTime: number; tokens: number }>();
    for (const row of allTimeGroups) {
      map.set(row.clientId, { thisMonth: 0, allTime: row._count._all, tokens: row._sum.tokenUsage ?? 0 });
    }
    for (const row of thisMonthGroups) {
      const existing = map.get(row.clientId) ?? { thisMonth: 0, allTime: 0, tokens: 0 };
      existing.thisMonth = row._count._all;
      map.set(row.clientId, existing);
    }
    return map;
  }

  private async productCountByClient() {
    const groups = await this.prisma.product.groupBy({
      by: ['clientId'],
      _count: { _all: true },
    });
    const map = new Map<string, number>();
    for (const row of groups) {
      map.set(row.clientId, row._count._all);
    }
    return map;
  }

  private daysFromNow(days: number, from: Date = new Date()) {
    const result = new Date(from);
    result.setDate(result.getDate() + days);
    return result;
  }

  private async audit(actorId: string, clientId: string | null, action: string, metadata: Record<string, unknown>) {
    await this.prisma.auditLog.create({
      data: {
        clientId,
        action,
        actorType: 'superadmin',
        actorId,
        result: 'success',
        metadata: metadata as any,
      },
    });
  }
}
