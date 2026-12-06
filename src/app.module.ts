import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD, APP_FILTER } from '@nestjs/core';
import { SentryModule } from '@sentry/nestjs/setup';
import { SentryGlobalFilter } from '@sentry/nestjs/setup';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { NotificationsModule } from './notifications/notifications.module';
import { NegotiationModule } from './negotiation/negotiation.module';
import { AiModule } from './ai/ai.module';
import { ConversationModule } from './conversation/conversation.module';
import { AuthModule } from './auth/auth.module';
import { ProductsModule } from './products/products.module';
import { ClientsModule } from './clients/clients.module';
import { OrdersModule } from './orders/orders.module';
import { HandoversModule } from './handovers/handovers.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { PlatformModule } from './platform/platform.module';
import { StorefrontModule } from './storefront/storefront.module';
import { TeamModule } from './team/team.module';
import { PlatformStaffModule } from './platform-staff/platform-staff.module';
import { ApplicationsModule } from './applications/applications.module';
import { PromoCodesModule } from './promo-codes/promo-codes.module';
import { AdCopyModule } from './ad-copy/ad-copy.module';

@Module({
  imports: [
    SentryModule.forRoot(),
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60000,
        limit: 100,
      },
    ]),
    PrismaModule,
    RedisModule,
    NotificationsModule,
    NegotiationModule,
    AiModule,
    ConversationModule,
    AuthModule,
    ProductsModule,
    ClientsModule,
    OrdersModule,
    HandoversModule,
    AnalyticsModule,
    PlatformModule,
    StorefrontModule,
    TeamModule,
    PlatformStaffModule,
    ApplicationsModule,
    PromoCodesModule,
    AdCopyModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_FILTER,
      useClass: SentryGlobalFilter,
    },
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
