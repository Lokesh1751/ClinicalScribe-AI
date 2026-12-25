import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { DocumentationSessionsService } from './documentation-sessions.service.js';
import { CreateSessionDto } from './dto/create-session.dto.js';

@Controller('documentation-sessions')
export class DocumentationSessionsController {
  constructor(
    private readonly documentationSessionsService: DocumentationSessionsService,
  ) {}

  @Post()
  createSession(@Body() dto: CreateSessionDto) {
    return this.documentationSessionsService.createSession(dto);
  }

  @Get()
  getSessions() {
    return this.documentationSessionsService.getSessions();
  }

  @Get(':id')
  getSessionById(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.documentationSessionsService.getSessionById(id);
  }
}