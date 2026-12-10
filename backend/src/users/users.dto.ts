import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, Length, MaxLength, ValidateIf } from 'class-validator';
import { PaginationQueryDto } from '../common/pagination.dto.js';
import { Role } from '../common/enums.js';

/** "May be omitted, but not null" (plain @IsOptional would let null through). */
export const Omittable = () => ValidateIf((_o, v) => v !== undefined);

export class UpdateProfileDto {
  @ApiPropertyOptional()
  @Omittable()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 100)
  fullName?: string;

  @ApiPropertyOptional()
  @Omittable()
  @IsString()
  @MaxLength(500)
  bio?: string;
}

export class AdminUserQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: Role })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;
}

export class AdminUpdateUserDto {
  @ApiPropertyOptional({ enum: Role })
  @Omittable()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional()
  @Omittable()
  @IsBoolean()
  isActive?: boolean;
}
