import { IsOptional, IsString, IsNotEmpty } from 'class-validator';

export class CreateSessionDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  ehrPatientId?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  ehrPractitionerId?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  ehrEncounterId?: string;
}