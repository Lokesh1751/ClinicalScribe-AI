import { Module } from '@nestjs/common';
import { ClinicalDocumentationController } from './clinical-documentation.controller.js';
import { ClinicalDocumentationService } from './clinical-documentation.service.js';
import { TranscriptionModule } from '../transcription/transcription.module.js';
import { ClinicalNotesModule } from '../clinical-notes/clinical-notes.module.js';

@Module({
  imports: [
    TranscriptionModule,
    ClinicalNotesModule,
  ],
  controllers: [ClinicalDocumentationController],
  providers: [ClinicalDocumentationService],
})
export class ClinicalDocumentationModule {}