import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { TranscriptionService } from '../transcription/transcription.service.js';
import { ClinicalNotesService } from '../clinical-notes/clinical-notes.service.js';

@Injectable()
export class ClinicalDocumentationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transcriptionService: TranscriptionService,
    private readonly clinicalNotesService: ClinicalNotesService,
    private readonly configService: ConfigService,
  ) {}

  async generateDocumentation(
    sessionId: string,
    file: Express.Multer.File,
  ) {
    const startTime = Date.now();

    if (!file?.buffer?.length) {
      throw new BadRequestException('Audio file is required');
    }

    const session =
      await this.prisma.documentationSession.findUnique({
        where: { id: sessionId },
      });

    if (!session) {
      throw new NotFoundException(
        'Documentation session not found',
      );
    }

    const claimedSession =
      await this.prisma.documentationSession.updateMany({
        where: {
          id: sessionId,
          status: {
            in: ['CREATED', 'FAILED'],
          },
        },
        data: {
          status: 'PROCESSING',
        },
      });

    if (claimedSession.count === 0) {
      throw new ConflictException(
        'Session is already processing or documented',
      );
    }

    try {
      const transcription =
        await this.transcriptionService.transcribe(file);

      if (!transcription.transcript?.trim()) {
        throw new BadRequestException(
          'No speech detected in audio',
        );
      }

      const generatedNote =
        await this.clinicalNotesService.generateNote({
          transcriptionId: transcription.transcriptionId,
          transcript: transcription.transcript,
          speakers: transcription.speakers,
        });

      const result = await this.prisma.$transaction(
        async (tx) => {
          const savedTranscription =
            await tx.transcription.create({
              data: {
                sessionId,
                providerId: transcription.transcriptionId,
                provider: 'ASSEMBLY_AI',
                transcript: transcription.transcript!,
                speakers: transcription.speakers,
                confidence: transcription.confidence,
                audioDuration: transcription.audioDuration,
                processingTimeMs:
                  transcription.processingTimeMs,
              },
            });

          const clinicalNote =
            await tx.clinicalNote.create({
              data: {
                transcriptionId: savedTranscription.id,
                originalNote: generatedNote.clinicalNote,
                currentNote: generatedNote.clinicalNote,
                status: 'DRAFT',
                provider: 'GEMINI',
                model:
                  this.configService.getOrThrow<string>(
                    'GEMINI_MODEL',
                  ),
                processingTimeMs:
                  generatedNote.processingTimeMs,
              },
            });

          await tx.documentationSession.update({
            where: {
              id: sessionId,
            },
            data: {
              status: 'DOCUMENTED',
            },
          });

          return {
            transcription: savedTranscription,
            clinicalNote,
          };
        },
        {
    maxWait: 10000,
    timeout: 15000,
  },
      );

      return {
        success: true,
        sessionId,
        transcription: result.transcription,
        clinicalNote: result.clinicalNote,
        requiresClinicianReview: true,
        metrics: {
          transcriptionTimeMs:
            transcription.processingTimeMs,
          noteGenerationTimeMs:
            generatedNote.processingTimeMs,
          totalProcessingTimeMs:
            Date.now() - startTime,
        },
      };
    } catch (error) {
      await this.prisma.documentationSession.updateMany({
        where: {
          id: sessionId,
          status: 'PROCESSING',
        },
        data: {
          status: 'FAILED',
        },
      });

      throw error;
    }
  }
}