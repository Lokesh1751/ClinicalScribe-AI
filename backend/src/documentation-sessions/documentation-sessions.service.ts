import { Injectable } from '@nestjs/common';
import {
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateSessionDto } from './dto/create-session.dto.js';

@Injectable()
export class DocumentationSessionsService {
  constructor(private readonly prisma: PrismaService) {}

  async createSession(dto: CreateSessionDto) {
    return this.prisma.documentationSession.create({
      data: {
        ehrPatientId: dto.ehrPatientId,
        ehrPractitionerId: dto.ehrPractitionerId,
        ehrEncounterId: dto.ehrEncounterId,
        status: 'CREATED',
      },
    });
  }

  async getSessions() {
    return this.prisma.documentationSession.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        _count: {
          select: {
            transcriptions: true,
          },
        },
      },
    });
  }

  async getSessionById(id: string) {
    const session =
      await this.prisma.documentationSession.findUnique({
        where: { id },
        include: {
          transcriptions: {
            include: {
              clinicalNotes: true,
            },
          },
        },
      });

    if (!session) {
      throw new NotFoundException(
        'Documentation session not found',
      );
    }

    return session;
  }
}