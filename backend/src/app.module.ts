import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { TranscriptionModule } from './transcription/transcription.module.js';
import { ClinicalNotesModule } from './clinical-notes/clinical-notes.module.js';
import { ClinicalDocumentationModule } from './clinical-documentation/clinical-documentation.module.js';
import { DocumentationSessionsModule } from './documentation-sessions/documentation-sessions.module.js';
import { EhrModule } from './ehr/ehr.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    TranscriptionModule,
    ClinicalNotesModule,
    ClinicalDocumentationModule,
    DocumentationSessionsModule,
    DocumentationSessionsModule,
    EhrModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}