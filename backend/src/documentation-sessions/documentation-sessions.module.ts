import { Module } from '@nestjs/common';
import { DocumentationSessionsController } from './documentation-sessions.controller.js';
import { DocumentationSessionsService } from './documentation-sessions.service.js';

@Module({
  controllers: [DocumentationSessionsController],
  providers: [DocumentationSessionsService],
  exports: [DocumentationSessionsService],
})
export class DocumentationSessionsModule {}