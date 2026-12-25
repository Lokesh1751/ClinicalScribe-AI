import { IsInt, IsString, Min } from 'class-validator';

export class CreateSoapNoteDto {
  @IsInt()
  @Min(1)
  pid: number;

  @IsInt()
  @Min(1)
  eid: number;

  @IsString()
  subjective: string;

  @IsString()
  objective: string;

  @IsString()
  assessment: string;

  @IsString()
  plan: string;
}