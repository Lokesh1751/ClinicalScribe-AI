import {
  Equals,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CompleteReviewDto {
  @IsString()
  @IsNotEmpty()
  reportedBy: string;

  @Equals(true)
  signoffObserved: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  editTimeMs?: number;
}