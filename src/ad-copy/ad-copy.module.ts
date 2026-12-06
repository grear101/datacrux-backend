import { Module } from '@nestjs/common';
import { AdCopyService } from './ad-copy.service';
import { AdCopyController } from './ad-copy.controller';

@Module({
  controllers: [AdCopyController],
  providers: [AdCopyService],
})
export class AdCopyModule {}
