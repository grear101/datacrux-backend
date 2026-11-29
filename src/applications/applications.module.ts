import { Global, Module } from '@nestjs/common';
import { ApplicationsService } from './applications.service';
import { ApplicationsController } from './applications.controller';

// @Global() so ApplicationsService is available for injection anywhere
// (specifically ConversationService, for AMARA's two application tools)
// without needing to edit conversation.module.ts's imports - matching
// this codebase's existing pattern for NotificationsModule.
@Global()
@Module({
  controllers: [ApplicationsController],
  providers: [ApplicationsService],
  exports: [ApplicationsService],
})
export class ApplicationsModule {}
