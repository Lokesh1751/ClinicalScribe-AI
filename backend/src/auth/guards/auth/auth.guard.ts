import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { AuthService } from '../../auth.service.js';
import { IS_PUBLIC_KEY } from '../../decorators/public.decorator.js';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly authService: AuthService,
    private readonly reflector: Reflector,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<
      Request & {
        user?: {
          id: string;
          name: string;
          email: string;
        };
      }
    >();

    const frontendUrl =
      this.configService.getOrThrow<string>('FRONTEND_URL');

    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      if (
        request.headers.origin !== new URL(frontendUrl).origin ||
        request.headers['x-portal'] !== '1'
      ) {
        throw new ForbiddenException('Invalid request origin');
      }
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(
      IS_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (isPublic) {
      return true;
    }

    const token = request.cookies?.session_token;

    request.user =
      await this.authService.validateSession(token);

    return true;
  }
}