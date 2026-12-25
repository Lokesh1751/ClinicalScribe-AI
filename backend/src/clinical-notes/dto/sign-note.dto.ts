import {
  IsString,
  IsNotEmpty,
  IsDateString,
  Matches,
} from 'class-validator';

export class SignNoteDto {
  @IsString()
  @IsNotEmpty()
  clinicianId: string;

  @IsDateString()
    @Matches(/Z$/, {
    message: 'updatedAt must be a UTC timestamp',
  })
  updatedAt: string;
}