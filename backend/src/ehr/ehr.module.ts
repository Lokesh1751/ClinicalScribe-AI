import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EhrController } from './ehr.controller.js';
import { EhrService } from './ehr.service.js';

@Module({
  imports: [ConfigModule],
  controllers: [EhrController],
  providers: [EhrService],
  exports: [EhrService],
})
export class EhrModule {}