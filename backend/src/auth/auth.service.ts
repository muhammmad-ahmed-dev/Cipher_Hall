import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import type { AuthUser } from '../common/enums.js';
import { User } from '../database/entities/index.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { UsersService } from '../users/users.service.js';
import { ChangePasswordDto, LoginDto, RegisterDto } from './auth.dto.js';

const BCRYPT_ROUNDS = 12;
// Compared against when the email is unknown, so a wrong email takes as long
// as a wrong password and response times don't reveal which accounts exist.
const DUMMY_HASH = bcrypt.hashSync('timing-safe-dummy-password', BCRYPT_ROUNDS);

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
    private readonly usersService: UsersService,
    private readonly notifications: NotificationsService,
  ) {}

  async register(dto: RegisterDto) {
    const exists = await this.users.createQueryBuilder('u').where('lower(u.email) = :email', { email: dto.email }).getExists();
    if (exists) throw new ConflictException('An account with this email already exists');

    const user = await this.users.save(
      this.users.create({
        fullName: dto.fullName,
        email: dto.email,
        passwordHash: await bcrypt.hash(dto.password, BCRYPT_ROUNDS),
        role: dto.role,
      }),
    );
    await this.notifications.notify(user.id, {
      type: 'WELCOME',
      title: 'Welcome to CipherHall',
      message:
        dto.role === 'INSTRUCTOR'
          ? 'Create your first course from the Instructor Studio and submit it for review.'
          : 'Enroll in a course to unlock AI recommendations tailored to you.',
      link: dto.role === 'INSTRUCTOR' ? '/studio' : '/courses',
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
    return this.issueToken(user);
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
