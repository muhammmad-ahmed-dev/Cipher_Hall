import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AuthUser } from '../common/enums.js';
import { paginate } from '../common/pagination.dto.js';
import { User } from '../database/entities/index.js';
import { levelInfo } from '../gamification/levels.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { StorageService, type UploadedImage } from '../storage/storage.module.js';
import { AdminUpdateUserDto, AdminUserQueryDto, UpdateProfileDto } from './users.dto.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly storage: StorageService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Safe public shape of a user: never includes the password hash. */
  toProfile(u: User) {
    return {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      role: u.role,
      bio: u.bio,
      avatarUrl: u.avatarUrl,
      isActive: u.isActive,
      currentStreak: u.currentStreak,
      longestStreak: u.longestStreak,
      createdAt: u.createdAt,
      ...levelInfo(u.xp),
    };
  }

  async getProfile(id: string) {
    const user = await this.users.findOneBy({ id });
    if (!user) throw new NotFoundException('User not found');
    return this.toProfile(user);
  }

  async updateProfile(id: string, dto: UpdateProfileDto) {
    await this.users.update(id, dto);
    return this.getProfile(id);
  }

  async updateAvatar(id: string, file: UploadedImage | undefined) {
    const url = await this.storage.saveImage(file, 'avatars');
    await this.users.update(id, { avatarUrl: url });
    return this.getProfile(id);
  }

  // ---------- admin ----------
  async list(q: AdminUserQueryDto) {
    const qb = this.users.createQueryBuilder('u').orderBy('u.createdAt', 'DESC');
    if (q.role) qb.andWhere('u.role = :role', { role: q.role });
    if (q.search) qb.andWhere('(u.fullName ILIKE :s OR u.email ILIKE :s)', { s: `%${q.search}%` });
    const [rows, total] = await qb.skip((q.page - 1) * q.limit).take(q.limit).getManyAndCount();
    return paginate(rows.map((u) => this.toProfile(u)), total, q.page, q.limit);
  }

  async adminUpdate(admin: AuthUser, id: string, dto: AdminUpdateUserDto) {
    if (id === admin.id) throw new BadRequestException('Administrators cannot change their own role or status');
    const user = await this.users.findOneBy({ id });
    if (!user) throw new NotFoundException('User not found');
    await this.users.update(id, dto);
    if (dto.role && dto.role !== user.role) {
      await this.notifications.notify(id, {
        type: 'ROLE_CHANGED',
        title: 'Your role was updated',
        message: `An administrator changed your role to ${dto.role}.`,
        link: '/dashboard',
      });
    }
    return this.getProfile(id);
  }
}
