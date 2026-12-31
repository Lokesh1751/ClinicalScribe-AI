import {
  Controller,
  Post,
  Body,
  UploadedFile,
  UseInterceptors,
  ParseUUIDPipe,
  BadRequestException,
  HttpCode,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ClinicalDocumentationService } from './clinical-documentation.service.js';

@Controller('clinical-documentation')
export class ClinicalDocumentationController {
  constructor(
    private readonly clinicalDocumentationService: ClinicalDocumentationService,
  ) {}

  @Post('generate')
  @HttpCode(200)
  @UseInterceptors(
    FileInterceptor('audio', {
      limits: {
        fileSize: 10 * 1024 * 1024,
      },
    }),
  )
  generateDocumentation(
    @Body('sessionId', ParseUUIDPipe) sessionId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Audio file is required');
    }

    return this.clinicalDocumentationService.generateDocumentation(
      sessionId,
      file,
    );
  }
}
