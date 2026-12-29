import {
  Injectable,
  BadGatewayException,
  BadRequestException,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { PrismaService } from '../prisma/prisma.service.js';
import { GenerateNoteDto } from './dto/generate-note.dto.js';
import { SignNoteDto } from './dto/sign-note.dto.js';
import { CLINICAL_NOTE_SCHEMA } from './schemas/clinical-note.schema.js';
import { CLINICAL_NOTE_PROMPT } from './prompts/clinical-note.prompt.js';
import { EhrService } from '../ehr/ehr.service.js';
import { CompleteReviewDto } from './dto/complete-review.dto.js';

const ClinicalNoteSchema = z
  .object({
    subjective: z.string().trim().min(1),
    objective: z.string().trim().min(1),
    assessment: z.string().trim().min(1),
    plan: z.string().trim().min(1),
  })
  .strict();

const StoredSoap = z
  .object({
    subjective: z.string(),
    objective: z.string(),
    assessment: z.string(),
    plan: z.string(),
  })
  .strict();

@Injectable()
export class ClinicalNotesService {
  private readonly ai: GoogleGenAI;
  private readonly logger = new Logger(ClinicalNotesService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly ehrService: EhrService,
  ) {
    this.ai = new GoogleGenAI({
      apiKey: this.configService.getOrThrow<string>('GEMINI_API_KEY'),
    });
  }

  async generateNote(dto: GenerateNoteDto) {
    const startTime = Date.now();

    try {
      const response = await this.ai.models.generateContent({
        model: this.configService.getOrThrow<string>('GEMINI_MODEL'),
        contents: JSON.stringify({
          transcript: dto.transcript,
          speakers: dto.speakers,
        }),
        config: {
          systemInstruction: CLINICAL_NOTE_PROMPT,
          responseMimeType: 'application/json',
          responseSchema: CLINICAL_NOTE_SCHEMA,
          temperature: 0.1,
        },
      });

      if (!response.text) {
        throw new Error('Empty Gemini response');
      }

      const parsedNote: unknown = JSON.parse(response.text);

      const clinicalNote = ClinicalNoteSchema.parse(parsedNote);

      return {
        success: true,
        transcriptionId: dto.transcriptionId,
        clinicalNote,
        status: 'DRAFT',
        requiresClinicianReview: true,
        processingTimeMs: Date.now() - startTime,
      };
    } catch (error) {
      this.logger.error(
        'Clinical note generation failed',
        error instanceof Error ? error.name : 'Unknown error',
      );

      throw new BadGatewayException('Failed to generate clinical note');
    }
  }

  async getClinicalNotes() {
    return this.prisma.clinicalNote.findMany({
      include: {
        transcription: {
          include: {
            session: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  private async loadLocalNote(id: string) {
    const note = await this.prisma.clinicalNote.findUnique({
      where: { id },
      include: {
        transcription: {
          include: {
            session: true,
          },
        },
      },
    });

    if (!note) {
      throw new NotFoundException('Clinical note not found');
    }

    return note;
  }

  async getClinicalNoteById(id: string) {
    const note = await this.loadLocalNote(id);
    if (!note.ehrDocumentId || note.status === 'SIGNED') return note;
    const session = note.transcription.session;
    const latest = await this.ehrService.readLinkedSoap(
      session,
      note.ehrDocumentId,
    );
    const current = StoredSoap.safeParse(note.currentNote);
    if (
      current.success &&
      JSON.stringify(current.data) === JSON.stringify(latest)
    )
      return note;
    const result = await this.prisma.clinicalNote.updateMany({
      where: {
        id,
        updatedAt: note.updatedAt,
        status: note.status,
        ehrDocumentId: note.ehrDocumentId,
        transcription: {
          session: {
            id: session.id,
            ehrPatientId: session.ehrPatientId,
            ehrEncounterId: session.ehrEncounterId,
          },
        },
      },
      data: { currentNote: latest },
    });
    if (!result.count) {
      const fresh = await this.loadLocalNote(id);
      const saved = StoredSoap.safeParse(fresh.currentNote);
      if (
        fresh.ehrDocumentId === note.ehrDocumentId &&
        saved.success &&
        JSON.stringify(saved.data) === JSON.stringify(latest)
      )
        return fresh;
      throw new ConflictException(
        'Note changed during refresh. Reload the note.',
      );
    }
    return this.loadLocalNote(id);
  }

  async startReview(id: string) {
    const note = await this.loadLocalNote(id);

    if (!note.ehrDocumentId) {
      throw new BadRequestException(
        'Clinical note must be synced to EHR before review',
      );
    }

    if (note.status === 'IN_REVIEW') {
      return note;
    }

    if (note.status !== 'DRAFT') {
      throw new BadRequestException('Clinical note cannot be reviewed again');
    }

    const result = await this.prisma.clinicalNote.updateMany({
      where: {
        id,
        status: 'DRAFT',
        updatedAt: note.updatedAt,
      },
      data: {
        status: 'IN_REVIEW',
        reviewStartedAt: new Date(),
      },
    });

    if (result.count === 0) {
      throw new ConflictException('Clinical note status has changed');
    }

    return this.loadLocalNote(id);
  }

  async updateClinicalNote(id: string, body: unknown) {
    const note = await this.loadLocalNote(id);
    if (note.ehrDocumentId)
      throw new BadRequestException('Edit synced notes in OpenEMR.');

    if (note.status !== 'IN_REVIEW') {
      throw new BadRequestException(
        'Clinical note must be in review before editing',
      );
    }

    const validatedNote = ClinicalNoteSchema.safeParse(body);

    if (!validatedNote.success) {
      throw new BadRequestException({
        message: 'Invalid clinical note structure',
        errors: validatedNote.error.issues,
      });
    }

    const result = await this.prisma.clinicalNote.updateMany({
      where: {
        id,
        status: 'IN_REVIEW',
        updatedAt: note.updatedAt,
      },
      data: {
        currentNote: validatedNote.data,
      },
    });

    if (result.count === 0) {
      throw new ConflictException(
        'Clinical note has changed. Please reload it.',
      );
    }

    return this.loadLocalNote(id);
  }

  async signNote(id: string, dto: SignNoteDto) {
    const note = await this.loadLocalNote(id);
    if (note.ehrDocumentId)
      throw new BadRequestException('Sign synced notes in OpenEMR.');

    if (note.status === 'SIGNED') {
      throw new BadRequestException('Clinical note is already signed');
    }

    if (note.status !== 'IN_REVIEW') {
      throw new BadRequestException(
        'Clinical note must be reviewed before signing',
      );
    }

    const session = note.transcription.session;

    if (!session.ehrPractitionerId) {
      throw new BadRequestException('No clinician assigned to this session');
    }

    if (session.ehrPractitionerId !== dto.clinicianId) {
      throw new ForbiddenException('Clinician is not assigned to this session');
    }

    if (note.updatedAt.getTime() !== new Date(dto.updatedAt).getTime()) {
      throw new ConflictException(
        'Clinical note has changed. Please review it again.',
      );
    }

    const signedAt = new Date();

    const result = await this.prisma.clinicalNote.updateMany({
      where: {
        id,
        status: 'IN_REVIEW',
        updatedAt: note.updatedAt,
        transcription: {
          session: {
            ehrPractitionerId: dto.clinicianId,
          },
        },
      },
      data: {
        status: 'SIGNED',
        signedAt,
        signedById: dto.clinicianId,
      },
    });

    if (result.count === 0) {
      throw new ConflictException('Clinical note has changed');
    }

    const reviewDurationMs = note.reviewStartedAt
      ? signedAt.getTime() - note.reviewStartedAt.getTime()
      : null;

    return {
      success: true,
      message: 'Clinical note signed successfully',
      clinicalNote: await this.loadLocalNote(id),
      metrics: {
        reviewDurationMs,
      },
    };
  }
  async syncToEhr(id: string) {
    this.logger.log('SYNC: Fetching clinical note');

    const note = await this.loadLocalNote(id);

    this.logger.log('SYNC: Clinical note fetched');

    if (note.ehrDocumentId) {
      throw new ConflictException('Clinical note is already synced to EHR');
    }

    if (note.ehrSyncStartedAt) {
      throw new ConflictException(
        'Previous sync attempt requires verification',
      );
    }

    if (note.status === 'SIGNED') {
      throw new BadRequestException(
        'Signed notes cannot be submitted as drafts',
      );
    }

    const validatedNote = ClinicalNoteSchema.safeParse(note.currentNote);

    if (!validatedNote.success) {
      throw new BadRequestException('Invalid clinical note structure');
    }

    const session = note.transcription.session;

    const { pid, eid } = await this.ehrService.resolveEncounter(session);
    const claimed = await this.prisma.clinicalNote.updateMany({
      where: {
        id,
        updatedAt: note.updatedAt,
        ehrDocumentId: null,
        ehrSyncStartedAt: null,
        status: {
          in: ['DRAFT', 'IN_REVIEW'],
        },
      },
      data: {
        ehrSyncStartedAt: new Date(),
      },
    });

    if (claimed.count === 0) {
      throw new ConflictException(
        'Clinical note has changed or is already syncing',
      );
    }

    try {
      this.logger.log('SYNC: Creating EHR SOAP note');

      const response = await this.ehrService.createSoapNote({
        pid,
        eid,
        ...validatedNote.data,
      });

      this.logger.log('SYNC: EHR SOAP creation response received');
      const result = z
        .object({
          sid: z.coerce.number().int().positive(),
          fid: z.coerce.number().int().positive(),
        })
        .parse(response);

      const updatedNote = await this.prisma.clinicalNote.update({
        where: { id },
        data: {
          ehrDocumentId: String(result.sid),
          ehrFormId: String(result.fid),
          ehrSyncedAt: new Date(),
        },
      });

      return {
        success: true,
        message: 'EHR accepted the clinical note',
        ehrPatientId: pid,
        ehrEncounterId: eid,
        ehrDocumentId: result.sid,
        ehrFormId: result.fid,
        requiresClinicianReview: true,
        clinicalNote: updatedNote,
      };
    } catch (error) {
      if (error instanceof z.ZodError) {
        this.logger.error(
          'Invalid EHR response structure',
          JSON.stringify(error.issues),
        );
      } else if (error instanceof Error) {
        this.logger.error('EHR synchronization failed', error.message);
      }

      throw new BadGatewayException(
        'EHR synchronization could not be confirmed. Verify the encounter before retrying.',
      );
    }
  }
  async completeReview(id: string, dto: CompleteReviewDto) {
    const note = await this.loadLocalNote(id);

    if (note.status !== 'IN_REVIEW') {
      throw new BadRequestException('Clinical note must be in review');
    }

    if (!note.ehrDocumentId) {
      throw new BadRequestException('Clinical note is not synced to EHR');
    }

    if (dto.signoffObserved !== true) {
      throw new BadRequestException('Clinician sign-off must be observed');
    }

    const reviewedNote = await this.ehrService.readLinkedSoap(
      note.transcription.session,
      note.ehrDocumentId,
    );
    const result = await this.prisma.clinicalNote.updateMany({
      where: {
        id,
        status: 'IN_REVIEW',
        updatedAt: note.updatedAt,
      },
      data: {
        currentNote: reviewedNote,
        status: 'REVIEWED',
        signoffReportedAt: new Date(),
        signoffReportedBy: dto.reportedBy,
        editTimeMs: dto.editTimeMs ?? null,
      },
    });

    if (result.count === 0) {
      throw new ConflictException('Clinical note has changed');
    }

    return {
      success: true,
      message: 'Clinical review completed',
      signoffStatus: 'REPORTED',
      clinicalNote: await this.loadLocalNote(id),
    };
  }
  async updateDraft(id: string, body: unknown) {
    const schema = z
      .object({
        subjective: z.string().trim().min(1),
        objective: z.string().trim().min(1),
        assessment: z.string().trim().min(1),
        plan: z.string().trim().min(1),
        updatedAt: z.string().datetime(),
      })
      .strict();

    const validated = schema.safeParse(body);

    if (!validated.success) {
      throw new BadRequestException(
        'Invalid SOAP note. All fields are required.',
      );
    }

    const { updatedAt, ...currentNote } = validated.data;

    const result = await this.prisma.clinicalNote.updateMany({
      where: {
        id,
        status: 'DRAFT',
        ehrDocumentId: null,
        ehrSyncStartedAt: null,
        ehrSyncedAt: null,
        updatedAt: new Date(updatedAt),
      },
      data: {
        currentNote,
      },
    });

    if (result.count === 0) {
      throw new ConflictException('Note has changed or is no longer editable.');
    }

    return {
      success: true,
      message: 'SOAP note updated successfully',
      clinicalNote: await this.getClinicalNoteById(id),
    };
  }
}
