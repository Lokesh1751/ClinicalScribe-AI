import {
  Controller,
  Get,
  Patch,
  Body,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ClinicalNotesService } from './clinical-notes.service.js';
import { SignNoteDto } from './dto/sign-note.dto.js';
import { CompleteReviewDto } from './dto/complete-review.dto.js';

@Controller('clinical-notes')
export class ClinicalNotesController {
  constructor(private readonly clinicalNotesService: ClinicalNotesService) {}

  @Get()
  getClinicalNotes() {
    return this.clinicalNotesService.getClinicalNotes();
  }

  @Get(':id')
  getClinicalNoteById(@Param('id', ParseUUIDPipe) id: string) {
    return this.clinicalNotesService.getClinicalNoteById(id);
  }

  @Patch(':id/review')
  startReview(@Param('id', ParseUUIDPipe) id: string) {
    return this.clinicalNotesService.startReview(id);
  }

  @Patch(':id')
  updateClinicalNote(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.clinicalNotesService.updateClinicalNote(id, body);
  }

  @Patch(':id/sign')
  signNote(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SignNoteDto) {
    return this.clinicalNotesService.signNote(id, dto);
  }
  @Post(':id/sync')
  syncToEhr(@Param('id', ParseUUIDPipe) id: string) {
    return this.clinicalNotesService.syncToEhr(id);
  }

  @Patch(':id/review/complete')
  completeReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteReviewDto,
  ) {
    return this.clinicalNotesService.completeReview(id, dto);
  }
  @Patch(':id/draft')
  updateDraft(@Param('id') id: string, @Body() body: unknown) {
    return this.clinicalNotesService.updateDraft(id, body);
  }
}
