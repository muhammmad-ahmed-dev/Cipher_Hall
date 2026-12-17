import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsNotEmpty, IsString, Length, Matches, MaxLength } from 'class-validator';
import { Role } from '../common/enums.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

/** At least 8 chars with upper, lower, digit and symbol. */
export const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,72}$/;
const PASSWORD_MESSAGE = 'Password must be 8-72 characters and include upper and lower case letters, a number and a symbol';

export class RegisterDto {
  @ApiProperty({ example: 'Ayesha Khan' })
  @Transform(trim)
  @IsString()
  @Length(2, 100)
  fullName: string;

  @ApiProperty({ example: 'ayesha@example.com' })
  @Transform(lower)
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(255)
  email: string;

  @ApiProperty({ example: 'Secure@123' })
  @IsString()
  @Matches(STRONG_PASSWORD, { message: PASSWORD_MESSAGE })
  password: string;

  /** Self-registration may choose Student or Instructor; Admin is never self-assigned. */
  @ApiProperty({ enum: [Role.STUDENT, Role.INSTRUCTOR], default: Role.STUDENT })
  @IsIn([Role.STUDENT, Role.INSTRUCTOR], { message: 'role must be STUDENT or INSTRUCTOR' })
  role: Role.STUDENT | Role.INSTRUCTOR = Role.STUDENT;
}

export class LoginDto {
  @ApiProperty({ example: 'student@cipherhall.dev' })
  @Transform(lower)
  @IsEmail({}, { message: 'Enter a valid email address' })
  email: string;

  @ApiProperty({ example: 'Student@123' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(72)
  password: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @ApiProperty()
  @IsString()
  @Matches(STRONG_PASSWORD, { message: PASSWORD_MESSAGE })
  newPassword: string;
}

export class GoogleSignInDto {
  @ApiProperty({ description: 'The ID token (credential) from Google Identity Services' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4096)
  credential: string;

  /** Used only when the Google account has no CipherHall account yet. */
  @ApiProperty({ enum: [Role.STUDENT, Role.INSTRUCTOR], default: Role.STUDENT })
  @IsIn([Role.STUDENT, Role.INSTRUCTOR], { message: 'role must be STUDENT or INSTRUCTOR' })
  role: Role.STUDENT | Role.INSTRUCTOR = Role.STUDENT;
}

export class EmailDto {
  @ApiProperty({ example: 'ayesha@example.com' })
  @Transform(lower)
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(255)
  email: string;
}

export class VerifyEmailDto extends EmailDto {
  @ApiProperty({ example: '482915', description: 'The 6-digit code from the email' })
  @Transform(trim)
  @Matches(/^\d{6}$/, { message: 'Enter the 6-digit code from the email' })
  code: string;
}

export class ResetPasswordDto extends VerifyEmailDto {
  @ApiProperty({ example: 'NewSecure@123' })
  @IsString()
  @Matches(STRONG_PASSWORD, { message: PASSWORD_MESSAGE })
  newPassword: string;
}
