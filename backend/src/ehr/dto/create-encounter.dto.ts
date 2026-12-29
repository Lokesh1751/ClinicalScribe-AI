import {
  IsString,
  IsNotEmpty,
  IsInt,
  IsPositive,
  IsDateString,
  MaxLength,
} from 'class-validator';

export class CreateEncounterDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reason: string;

  @IsDateString()
  date: string;

  @IsInt()
  @IsPositive()
  facility_id: number;

  @IsInt()
  @IsPositive()
  pc_catid: number;
}