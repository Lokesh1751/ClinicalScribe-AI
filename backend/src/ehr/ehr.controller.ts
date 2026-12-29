import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
} from '@nestjs/common';
import { EhrService } from './ehr.service.js';
import { CreateSoapNoteDto } from './dto/create-soap-note.dto.js';
import { CreateEncounterDto } from './dto/create-encounter.dto.js';

@Controller('ehr')
export class EhrController {
  constructor(private readonly ehrService: EhrService) {}

  @Get('patients')
  getPatients() {
    return this.ehrService.getPatients();
  }

  @Get('patients/:patientId/encounters')
  getPatientEncounters(@Param('patientId') patientId: string) {
    return this.ehrService.getPatientEncounters(patientId);
  }

  @Post('soap-notes')
  createSoapNote(@Body() dto: CreateSoapNoteDto) {
    return this.ehrService.createSoapNote(dto);
  }

  @Get('soap-notes/:pid/:eid/:sid')
  getSoapNote(
    @Param('pid', ParseIntPipe) pid: number,
    @Param('eid', ParseIntPipe) eid: number,
    @Param('sid', ParseIntPipe) sid: number,
  ) {
    return this.ehrService.getSoapNote(pid, eid, sid);
  }
  @Get('soap-notes/:pid/:eid')
  getSoapNotes(
    @Param('pid', ParseIntPipe) pid: number,
    @Param('eid', ParseIntPipe) eid: number,
  ) {
    return this.ehrService.getSoapNotes(pid, eid);
  }
  @Post('patients/:patientId/encounters')
  createEncounter(
    @Param('patientId', new ParseUUIDPipe())
    patientId: string,
    @Body() dto: CreateEncounterDto,
  ) {
    return this.ehrService.createEncounter(patientId, dto);
  }
}
