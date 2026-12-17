import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { Repository } from 'typeorm';
import type { AuthUser } from '../common/enums.js';
import { User } from '../database/entities/index.js';
import { MailService } from '../mail/mail.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { UsersService } from '../users/users.service.js';
import { ConfigService } from '@nestjs/config';
import { ChangePasswordDto, GoogleSignInDto, LoginDto, RegisterDto, ResetPasswordDto, VerifyEmailDto } from './auth.dto.js';

const BCRYPT_ROUNDS = 12;
// Compared against when the email is unknown, so a wrong email takes as long
// as a wrong password and response times don't reveal which accounts exist.
const DUMMY_HASH = bcrypt.hashSync('timing-safe-dummy-password', BCRYPT_ROUNDS);

type CodePurpose = 'VERIFY' | 'RESET';
const CODE_MINUTES = 15;
const CODE_ATTEMPTS = 5;
const RESEND_SECONDS = 60;
const hashCode = (userId: string, code: string) => createHash('sha256').update(`${userId}:${code}`).digest('hex');

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly log = new Logger('Auth');

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
    private readonly usersService: UsersService,
    private readonly notifications: NotificationsService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  // ================= Google =================

  /**
   * Signs in with a Google ID token. Google checks the signature; we check the token was issued
   * for this app and that Google has verified the email. A new email gets a new account.
   */
  async google(dto: GoogleSignInDto) {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    if (!clientId) throw new BadRequestException('Google sign-in is not set up on this server');
    const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(dto.credential)}`, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
    const info = res?.ok ? ((await res.json()) as { aud?: string; iss?: string; email?: string; email_verified?: string | boolean; name?: string; picture?: string; exp?: string }) : null;
    const valid =
      info &&
      info.aud === clientId &&
      ['accounts.google.com', 'https://accounts.google.com'].includes(info.iss ?? '') &&
      String(info.email_verified) === 'true' &&
      Number(info.exp) * 1000 > Date.now() &&
      info.email;
    if (!valid) throw new UnauthorizedException('Google sign-in failed. Try again.');

    const email = info.email!.toLowerCase();
    let user = await this.byEmail(email);
    if (user) {
      if (!user.isActive) throw new UnauthorizedException('This account has been deactivated. Contact an administrator.');
      if (!user.emailVerified) await this.users.update(user.id, { emailVerified: true });
      return this.issueToken(user);
    }
    const name = (info.name?.trim() || email.split('@')[0]).slice(0, 100);
    user = await this.users.save(
      this.users.create({
        fullName: name.length >= 2 ? name : 'CipherHall learner',
        email,
        // No password: a random one nobody knows. "Forgot your password?" can set one later.
        passwordHash: await bcrypt.hash(randomBytes(32).toString('hex'), BCRYPT_ROUNDS),
        role: dto.role,
        avatarUrl: info.picture ?? null,
        emailVerified: true,
      }),
    );
    return this.welcome(user);
  }

  /**
   * Brings a database made before email codes existed up to date (same statements as schema.sql).
   * Existing accounts default to verified, so nobody already signed up is locked out.
   */
  async onModuleInit() {
    try {
      await this.users.query(`
        ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT true;
        CREATE TABLE IF NOT EXISTS email_codes (
          id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          purpose    varchar(10) NOT NULL CHECK (purpose IN ('VERIFY', 'RESET')),
          code_hash  char(64) NOT NULL,
          attempts   integer NOT NULL DEFAULT 0,
          expires_at timestamptz NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now(),
          UNIQUE (user_id, purpose)
        );
        ALTER TABLE email_codes ENABLE ROW LEVEL SECURITY;`);
    } catch (err) {
      this.log.error(`Could not prepare the email code table: ${(err as Error).message}`);
    }
  }

  async register(dto: RegisterDto) {
    const exists = await this.users.createQueryBuilder('u').where('lower(u.email) = :email', { email: dto.email }).getExists();
    if (exists) throw new ConflictException('An account with this email already exists');

    const user = await this.users.save(
      this.users.create({
        fullName: dto.fullName,
        email: dto.email,
        passwordHash: await bcrypt.hash(dto.password, BCRYPT_ROUNDS),
        role: dto.role,
        // With email on, the account opens only after the emailed code is entered.
        emailVerified: !this.mail.enabled,
      }),
    );
    if (!user.emailVerified) {
      await this.sendCode(user, 'VERIFY');
      return { verificationRequired: true, email: user.email };
    }
    return this.welcome(user);
  }

  private async welcome(user: User) {
    await this.notifications.notify(user.id, {
      type: 'WELCOME',
      title: 'Welcome to CipherHall',
      message:
        user.role === 'INSTRUCTOR'
          ? 'Create your first course from the Instructor Studio and submit it for review.'
          : 'Enroll in a course to unlock AI recommendations tailored to you.',
      link: user.role === 'INSTRUCTOR' ? '/studio' : '/courses',
    });
    return this.issueToken(user);
  }

  async login(dto: LoginDto) {
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('lower(u.email) = :email', { email: dto.email })
      .getOne();

    const ok = await bcrypt.compare(dto.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new UnauthorizedException('Invalid email or password');
    if (!user.isActive) throw new UnauthorizedException('This account has been deactivated. Contact an administrator.');
    if (!user.emailVerified) {
      await this.sendCode(user, 'VERIFY');
      throw new ForbiddenException('Confirm your email first. We sent a new 6-digit code to your inbox.');
    }
    return this.issueToken(user);
  }

  // ================= email codes =================

  /** Checks the sign-up code, opens the account and signs the user in. */
  async verifyEmail(dto: VerifyEmailDto) {
    const user = await this.byEmail(dto.email);
    if (!user || user.emailVerified) throw new BadRequestException('This code is wrong or has expired');
    await this.useCode(user, 'VERIFY', dto.code);
    await this.users.update(user.id, { emailVerified: true });
    user.emailVerified = true;
    return this.welcome(user);
  }

  /** Sends a fresh sign-up code. Answers the same whether or not the account exists. */
  async resendCode(email: string) {
    const user = await this.byEmail(email);
    if (user && !user.emailVerified && user.isActive) await this.sendCode(user, 'VERIFY');
  }

  /** Emails a reset code. Answers the same whether or not the account exists. */
  async forgotPassword(email: string) {
    const user = await this.byEmail(email);
    if (user?.isActive) await this.sendCode(user, 'RESET');
  }

  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.byEmail(dto.email);
    if (!user?.isActive) throw new BadRequestException('This code is wrong or has expired');
    await this.useCode(user, 'RESET', dto.code);
    // The code proves the inbox belongs to them, so an unverified account is verified too.
    await this.users.update(user.id, { passwordHash: await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS), emailVerified: true });
    await this.users.query("DELETE FROM email_codes WHERE user_id = $1", [user.id]);
    return { message: 'Password updated. Sign in with your new password.' };
  }

  private byEmail(email: string) {
    return this.users.createQueryBuilder('u').where('lower(u.email) = :email', { email: email.toLowerCase() }).getOne();
  }

  /** Stores a new 6-digit code (hashed) and emails it. At most one email a minute per purpose. */
  private async sendCode(user: User, purpose: CodePurpose) {
    const [recent] = await this.users.query(
      `SELECT 1 FROM email_codes WHERE user_id = $1 AND purpose = $2 AND created_at > now() - make_interval(secs => $3)`,
      [user.id, purpose, RESEND_SECONDS],
    );
    if (recent) return;
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.users.query(
      `INSERT INTO email_codes (user_id, purpose, code_hash, expires_at) VALUES ($1, $2, $3, now() + make_interval(mins => $4))
       ON CONFLICT (user_id, purpose) DO UPDATE SET code_hash = EXCLUDED.code_hash, attempts = 0, expires_at = EXCLUDED.expires_at, created_at = now()`,
      [user.id, purpose, hashCode(user.id, code), CODE_MINUTES],
    );
    const first = user.fullName.split(' ')[0];
    await this.mail.send(
      purpose === 'VERIFY'
        ? {
            to: user.email, name: user.fullName, code,
            subject: `${code} is your CipherHall code`,
            heading: 'Confirm your email',
            lines: [`Hi ${first},`, `Enter this code on CipherHall to finish creating your account. It works for ${CODE_MINUTES} minutes.`],
          }
        : {
            to: user.email, name: user.fullName, code,
            subject: `${code} is your CipherHall password reset code`,
            heading: 'Reset your password',
            lines: [`Hi ${first},`, `Enter this code on CipherHall with your new password. It works for ${CODE_MINUTES} minutes.`, 'If you did not ask to reset your password, ignore this email: your password stays the same.'],
          },
    );
  }

  /** Accepts a code once. Five wrong tries or the time limit make it unusable. */
  private async useCode(user: User, purpose: CodePurpose, code: string) {
    // For an UPDATE, TypeORM's postgres driver returns [rows, affectedCount].
    const [[row]] = await this.users.query(
      `UPDATE email_codes SET attempts = attempts + 1 WHERE user_id = $1 AND purpose = $2 AND expires_at > now() AND attempts < $3
       RETURNING id, code_hash`,
      [user.id, purpose, CODE_ATTEMPTS],
    );
    const ok = row && timingSafeEqual(Buffer.from(row.code_hash), Buffer.from(hashCode(user.id, code)));
    if (!ok) throw new BadRequestException('This code is wrong or has expired');
    await this.users.query('DELETE FROM email_codes WHERE id = $1', [row.id]);
  }

  async changePassword(current: AuthUser, dto: ChangePasswordDto) {
    const user = await this.users.createQueryBuilder('u').addSelect('u.passwordHash').where('u.id = :id', { id: current.id }).getOneOrFail();
    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      throw new BadRequestException('Current password is incorrect');
    }
    if (dto.currentPassword === dto.newPassword) throw new BadRequestException('New password must be different');
    await this.users.update(user.id, { passwordHash: await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS) });
    return { message: 'Password updated' };
  }

  private async issueToken(user: User) {
    const accessToken = await this.jwt.signAsync({ sub: user.id, email: user.email, role: user.role, name: user.fullName });
    return { accessToken, user: await this.usersService.getProfile(user.id) };
  }
}
