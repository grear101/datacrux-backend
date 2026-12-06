import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

const DEFAULT_DAILY_LIMIT_BY_PLAN: Record<string, number | null> = {
  standard: 5,
  premium: 15,
  enterprise: null,
};

const LAGOS_OFFSET_MS = 60 * 60 * 1000;

function startOfTodayLagos(): Date {
  const now = new Date();
  const lagosNow = new Date(now.getTime() + LAGOS_OFFSET_MS);
  const todayLagosMidnight = new Date(Date.UTC(lagosNow.getUTCFullYear(), lagosNow.getUTCMonth(), lagosNow.getUTCDate()));
  return new Date(todayLagosMidnight.getTime() - LAGOS_OFFSET_MS);
}

@Injectable()
export class AdCopyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async getUsage(clientId: string) {
    const client = await this.prisma.client.findUnique({ where: { id: clientId }, select: { plan: true, adCopyDailyLimit: true } });
    const limit = client?.adCopyDailyLimit !== undefined && client?.adCopyDailyLimit !== null
      ? client.adCopyDailyLimit
      : DEFAULT_DAILY_LIMIT_BY_PLAN[client?.plan ?? 'standard'] ?? null;

    const usedToday = await this.prisma.adCopyGeneration.count({
      where: { clientId, createdAt: { gte: startOfTodayLagos() } },
    });

    return { usedToday, limit };
  }

  async generateCaption(clientId: string, productId: string, platform?: string) {
    const usage = await this.getUsage(clientId);
    if (usage.limit != null && usage.usedToday >= usage.limit) {
      throw new ForbiddenException(
        `You've used all ${usage.limit} ad captions included in your plan today. Try again tomorrow, or ask Datacrux to raise your limit.`,
      );
    }

    const product = await this.prisma.product.findFirst({ where: { id: productId, clientId } });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }

    const caption = await this.callClaude(product.name, product.description, Number(product.price), platform);

    await this.prisma.adCopyGeneration.create({ data: { clientId } });

    const updatedUsage = await this.getUsage(clientId);
    return { caption, usedToday: updatedUsage.usedToday, limit: updatedUsage.limit };
  }

  private async callClaude(
    productName: string,
    description: string | null,
    price: number,
    platform?: string,
  ): Promise<string> {
    const apiKey = this.config.get<string>('ANTHROPIC_API_KEY');
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY is not configured.');
    }

    const platformLine = platform ? ` for ${platform}` : '';
    const prompt = `Write a short, engaging social media caption${platformLine} for this product. Include relevant emojis and 2-3 hashtags. Keep it under 80 words. Write only the caption itself, nothing else.

Product: ${productName}
${description ? `Description: ${description}` : ''}
Price: ₦${price.toLocaleString('en-NG')}`;

    // Read from config rather than hardcoded, so updating to a newer
    // model later (e.g. when one is retired) is just an env var change,
    // not a redeploy of this file. Set ANTHROPIC_AD_COPY_MODEL on
    // Railway - if you already have a model env var for AMARA's own
    // chat provider, you can point this at the same value.
    const model = this.config.get<string>('ANTHROPIC_AD_COPY_MODEL') ?? 'claude-sonnet-5-5';

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 300,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Claude API error: ${errText}`);
    }

    const data = await response.json();
    const textBlock = data.content?.find((b: any) => b.type === 'text');
    return textBlock?.text?.trim() ?? '';
  }
}
