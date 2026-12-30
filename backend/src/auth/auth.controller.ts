import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { Public } from './decorators/public.decorator.js';

type AuthenticatedRequest = Request & {
  user: {
    id: string;
    name: string;
    email: string;
  };
};

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  private get cookieOptions() {
    return {
      httpOnly: true,
      secure:
        this.configService.get('NODE_ENV') === 'production',
      sameSite: 'lax' as const,
      path: '/',
    };
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { user, token, sessionExpiresAt } =
      await this.authService.login(dto);

    response.cookie('session_token', token, {
      ...this.cookieOptions,
      expires: sessionExpiresAt,
    });

    return {
      success: true,
      message: 'Login successful',
      user,
    };
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  getCurrentUser(@Req() request: AuthenticatedRequest) {
    return {
      success: true,
      user: request.user,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const token = request.cookies?.session_token;

    const result = await this.authService.logout(token);

    response.clearCookie(
      'session_token',
      this.cookieOptions,
    );

    return result;
  }
}