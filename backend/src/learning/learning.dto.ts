import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { SectionKind } from '../common/enums.js';
import { Omittable } from '../users/users.dto.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class EnrollDto {
  @ApiProperty()
  @IsUUID()
  courseId: string;
}

export class SectionDto {
  @ApiProperty({ enum: SectionKind, default: SectionKind.TEXT })
  @IsEnum(SectionKind)
  kind: SectionKind = SectionKind.TEXT;

  @ApiProperty()
  @Transform(trim)
  @IsString()
  @Length(1, 200)
  title: string;

  @ApiProperty({ description: 'HTML for TEXT sections (sanitized on save), source code for CODE sections' })
  @IsString()
  @Length(1, 100_000)
  body: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ protocols: ['https', 'http'], require_protocol: true })
  imageUrl?: string;

  @ApiPropertyOptional({ example: 'python' })
  @ValidateIf((o: SectionDto) => o.kind === SectionKind.CODE)
  @IsString()
  @Length(1, 30)
  codeLanguage?: string;
}

export class LessonDto {
  @ApiProperty()
  @Transform(trim)
  @IsString()
  @Length(3, 200)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  overview: string = '';

  @ApiProperty({ minimum: 1, maximum: 600 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(600)
  durationMinutes: number;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @Length(1, 400, { each: true })
  objectives: string[] = [];

  @ApiProperty({ type: [SectionDto] })
  @IsArray()
  @ArrayMinSize(1, { message: 'A lesson needs at least one section' })
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => SectionDto)
  sections: SectionDto[];
}

export class UpdateLessonDto {
  @ApiPropertyOptional()
  @Omittable()
  @Transform(trim)
  @IsString()
  @Length(3, 200)
  title?: string;

  @ApiPropertyOptional()
  @Omittable()
  @IsString()
  @MaxLength(5000)
  overview?: string;

  @ApiPropertyOptional()
  @Omittable()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(600)
  durationMinutes?: number;

  @ApiPropertyOptional({ type: [String] })
  @Omittable()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  objectives?: string[];

  @ApiPropertyOptional({ type: [SectionDto] })
  @Omittable()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SectionDto)
  sections?: SectionDto[];
}

export class QuizQuestionDto {
  @ApiProperty()
  @Transform(trim)
  @IsString()
  @Length(5, 1000)
  prompt: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  explanation: string = '';

  @ApiProperty({ type: [String], minItems: 2, maxItems: 6 })
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @Length(1, 500, { each: true })
  options: string[];

  @ApiProperty({ description: 'Index of the correct option (0-based)' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(5)
  correctIndex: number;
}

export class UpsertQuizDto {
  @ApiProperty({ minimum: 1, maximum: 100, default: 70 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  passingScore: number = 70;

  @ApiProperty({ type: [QuizQuestionDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => QuizQuestionDto)
  questions: QuizQuestionDto[];
}

export class AnswerDto {
  @ApiProperty()
  @IsUUID()
  questionId: string;

  @ApiProperty()
  @IsUUID()
  optionId: string;
}

export class SubmitAttemptDto {
  @ApiProperty({ type: [AnswerDto] })
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => AnswerDto)
  answers: AnswerDto[];
}
