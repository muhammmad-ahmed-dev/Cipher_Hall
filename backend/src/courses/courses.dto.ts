import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { CourseLevel, CourseStatus } from '../common/enums.js';
import { PaginationQueryDto } from '../common/pagination.dto.js';
import { Omittable } from '../users/users.dto.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const normalizeTags = ({ value }: { value: unknown }) =>
  Array.isArray(value) ? [...new Set(value.map((t) => String(t).trim().toLowerCase()).filter(Boolean))] : value;

export class CourseQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Free-text search over title, description and tags' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ description: 'Category slug' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string;

  @ApiPropertyOptional({ enum: CourseLevel })
  @IsOptional()
  @IsEnum(CourseLevel)
  level?: CourseLevel;

  @ApiPropertyOptional({ enum: ['popular', 'rating', 'newest', 'title'], default: 'popular' })
  @IsOptional()
  @IsIn(['popular', 'rating', 'newest', 'title'])
  sort: 'popular' | 'rating' | 'newest' | 'title' = 'popular';
}

/** Admin course list: every course, any status, from any instructor. */
export class AdminCourseQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Matches the title or the instructor name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: CourseStatus })
  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;
}

export class CreateCourseDto {
  @ApiProperty({ example: 'Intro to Threat Modeling' })
  @Transform(trim)
  @IsString()
  @Length(5, 150)
  title: string;

  @ApiProperty()
  @Transform(trim)
  @IsString()
  @MinLength(20, { message: 'Description must be at least 20 characters' })
  @MaxLength(5000)
  description: string;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId: number;

  @ApiProperty({ enum: CourseLevel })
  @IsEnum(CourseLevel)
  level: CourseLevel;

  @ApiPropertyOptional({ type: [String], example: ['stride', 'risk'] })
  @IsOptional()
  @Transform(normalizeTags)
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  tags: string[] = [];
}

export class UpdateCourseDto {
  @ApiPropertyOptional()
  @Omittable()
  @Transform(trim)
  @IsString()
  @Length(5, 150)
  title?: string;

  @ApiPropertyOptional()
  @Omittable()
  @Transform(trim)
  @IsString()
  @MinLength(20)
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional()
  @Omittable()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId?: number;

  @ApiPropertyOptional({ enum: CourseLevel })
  @Omittable()
  @IsEnum(CourseLevel)
  level?: CourseLevel;

  @ApiPropertyOptional({ type: [String] })
  @Omittable()
  @Transform(normalizeTags)
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  tags?: string[];
}

export class ReviewDecisionDto {
  @ApiProperty({ enum: ['APPROVE', 'REJECT'] })
  @IsIn(['APPROVE', 'REJECT'])
  decision: 'APPROVE' | 'REJECT';

  @ApiPropertyOptional({ description: 'Feedback for the instructor (required when rejecting)' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class CreateReviewDto {
  @ApiProperty({ minimum: 1, maximum: 5 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}
