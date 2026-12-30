import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { verify } from 'argon2';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginDto } from './dto/login.dto.js';

@Injectable()
export class AuthService {
  private readonly sessionDuration = 8 * 60 * 60 * 1000;

  constructor(private readonly prisma: PrismaService) {}

  private generateToken(): string {
    return randomBytes(32).toString('hex');
  }

  private hashToken(token: string): string {
    return createHash('sha256')
      .update(token)
      .digest('hex');
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: {
        email: dto.email.trim().toLowerCase(),
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException(
        'Invalid email or password',
      );
    }

    const isPasswordValid = await verify(
      user.passwordHash,
      dto.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException(
        'Invalid email or password',
      );
    }

    const token = this.generateToken();
    const sessionTokenHash = this.hashToken(token);

    const sessionExpiresAt = new Date(
      Date.now() + this.sessionDuration,
    );

    const updatedUser = await this.prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        sessionTokenHash,
        sessionExpiresAt,
        lastLoginAt: new Date(),
      },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });

    return {
      user: updatedUser,
      token,
      sessionExpiresAt,
    };
  }

  async validateSession(token?: string) {
    if (!token) {
      throw new UnauthorizedException(
        'Authentication required',
      );
    }

    const sessionTokenHash = this.hashToken(token);

    const user = await this.prisma.user.findUnique({
      where: {
        sessionTokenHash,
      },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        sessionExpiresAt: true,
      },
    });

    if (
      !user ||
      !user.isActive ||
      !user.sessionExpiresAt ||
      user.sessionExpiresAt.getTime() <= Date.now()
    ) {
      throw new UnauthorizedException(
        'Invalid or expired session',
      );
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
    };
  }

  async logout(token?: string) {
    if (token) {
      await this.prisma.user.updateMany({
        where: {
          sessionTokenHash: this.hashToken(token),
        },
        data: {
          sessionTokenHash: null,
          sessionExpiresAt: null,
        },
      });
    }

    return {
      success: true,
      message: 'Logged out successfully',
    };
  }
}