import { Type } from 'class-transformer';
import {
  IsString,
  IsNumber,
  IsArray,
  IsNotEmpty,
  ValidateNested,
} from 'class-validator';

export class SpeakerDto {
  @IsString()
  speaker: string;

  @IsString()
  text: string;

  @IsNumber()
  start: number;

  @IsNumber()
  end: number;

  @IsNumber()
  confidence: number;
}

export class GenerateNoteDto {
  @IsString()
  @IsNotEmpty()
  transcriptionId: string;

  @IsString()
  @IsNotEmpty()
  transcript: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SpeakerDto)
  speakers: SpeakerDto[];
}