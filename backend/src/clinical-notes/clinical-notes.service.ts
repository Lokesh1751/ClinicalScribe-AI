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

  async getClinicalNoteById(id: string) {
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

async startReview(id: string) {
  const note = await this.getClinicalNoteById(id);

  if (!note.ehrDocumentId) {
    throw new BadRequestException(
      'Clinical note must be synced to EHR before review',
    );
  }

  if (note.status === 'IN_REVIEW') {
    return note;
  }

  if (note.status !== 'DRAFT') {
    throw new BadRequestException(
      'Clinical note cannot be reviewed again',
    );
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
    throw new ConflictException(
      'Clinical note status has changed',
    );
  }

  return this.getClinicalNoteById(id);
}

  async updateClinicalNote(id: string, body: unknown) {
    const note = await this.getClinicalNoteById(id);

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

    return this.getClinicalNoteById(id);
  }

  async signNote(id: string, dto: SignNoteDto) {
    const note = await this.getClinicalNoteById(id);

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
      clinicalNote: await this.getClinicalNoteById(id),
      metrics: {
        reviewDurationMs,
      },
    };
  }
  async syncToEhr(id: string) {
    this.logger.log('SYNC: Fetching clinical note');

const note = await this.getClinicalNoteById(id);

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

    const { ehrPatientId, ehrEncounterId } = session;

    if (!ehrPatientId || !ehrEncounterId) {
      throw new BadRequestException(
        'EHR patient and encounter IDs are required',
      );
    }

this.logger.log('SYNC: Fetching EHR encounters');

const encounters =
  await this.ehrService.getPatientEncounters(
    ehrPatientId,
  );

this.logger.log('SYNC: EHR encounters fetched');

    const encounter = encounters.data?.find(
      (item: any) =>
        item.euuid === ehrEncounterId && item.puuid === ehrPatientId,
    );

    if (!encounter) {
      throw new NotFoundException('Matching EHR encounter not found');
    }

    const identifiers = z
      .object({
        pid: z.coerce.number().int().positive(),
        eid: z.coerce.number().int().positive(),
      })
      .safeParse(encounter);

    if (!identifiers.success) {
      throw new BadGatewayException('Invalid EHR patient or encounter ID');
    }

    const { pid, eid } = identifiers.data;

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
      console.log('EHR response structure:', {
  keys: response ? Object.keys(response) : [],
  sid: response?.sid,
  fid: response?.fid,
});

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
    this.logger.error(
      'EHR synchronization failed',
      error.message,
    );
  }

  throw new BadGatewayException(
    'EHR synchronization could not be confirmed. Verify the encounter before retrying.',
  );
  }
}
async completeReview(id: string, dto: CompleteReviewDto) {
  const note = await this.getClinicalNoteById(id);

  if (note.status !== 'IN_REVIEW') {
    throw new BadRequestException(
      'Clinical note must be in review',
    );
  }

  if (!note.ehrDocumentId) {
    throw new BadRequestException(
      'Clinical note is not synced to EHR',
    );
  }

  if (dto.signoffObserved !== true) {
    throw new BadRequestException(
      'Clinician sign-off must be observed',
    );
  }

  const { ehrPatientId, ehrEncounterId } =
    note.transcription.session;

  if (!ehrPatientId || !ehrEncounterId) {
    throw new BadRequestException(
      'Missing EHR identifiers',
    );
  }

  const encounters =
    await this.ehrService.getPatientEncounters(ehrPatientId);

  const encounter = encounters.data?.find(
    (item: any) =>
      item.euuid === ehrEncounterId &&
      item.puuid === ehrPatientId,
  );

  if (!encounter) {
    throw new NotFoundException('EHR encounter not found');
  }

  const identifiers = z.object({
    pid: z.coerce.number().int().positive(),
    eid: z.coerce.number().int().positive(),
    sid: z.coerce.number().int().positive(),
  }).parse({
    pid: encounter.pid,
    eid: encounter.eid,
    sid: note.ehrDocumentId,
  });

  const { pid, eid, sid } = identifiers;

  const ehrNote = await this.ehrService.getSoapNote(
    pid,
    eid,
    sid,
  );

  if (
    Number(ehrNote?.id) !== sid ||
    Number(ehrNote?.pid) !== pid
  ) {
    throw new BadGatewayException(
      'EHR note identifiers do not match',
    );
  }

  const reviewedNote = z.object({
    subjective: z.string(),
    objective: z.string(),
    assessment: z.string(),
    plan: z.string(),
  }).parse(ehrNote);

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
    throw new ConflictException(
      'Clinical note has changed',
    );
  }

  return {
    success: true,
    message: 'Clinical review completed',
    signoffStatus: 'REPORTED',
    clinicalNote: await this.getClinicalNoteById(id),
  };
}
}
