import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Notification } from '../database/entities/index.js';

export interface NotifyInput {
  type: string;
  title: string;
  message: string;
  link?: string;
}

/** In-app notification service used by every other module (enrollments, reviews, approvals...). */
@Injectable()
export class NotificationsService {
  constructor(@InjectRepository(Notification) private readonly repo: Repository<Notification>) {}

  /**
   * Pass the caller's EntityManager when notifying from inside a transaction: the row is then
   * written atomically with the change it announces, and never waits on a lock that transaction holds.
   */
  async notify(userId: string, input: NotifyInput, em?: EntityManager) {
    const row = { userId, ...input, title: input.title.slice(0, 120), message: input.message.slice(0, 500), link: input.link ?? null };
    await (em ?? this.repo.manager).insert(Notification, row);
  }

  async notifyMany(userIds: string[], input: NotifyInput) {
    if (!userIds.length) return;
    await this.repo.insert(userIds.map((userId) => ({ userId, ...input, link: input.link ?? null })));
  }

  async list(userId: string, limit = 30) {
    const [items, unread] = await Promise.all([
      this.repo.find({ where: { userId }, order: { createdAt: 'DESC' }, take: limit }),
      this.repo.count({ where: { userId, isRead: false } }),
    ]);
    return { items, unread };
  }

  async markRead(userId: string, id: string) {
    const res = await this.repo.update({ id, userId }, { isRead: true });
    if (!res.affected) throw new NotFoundException('Notification not found');
    return { ok: true };
  }

  async markAllRead(userId: string) {
    await this.repo.update({ userId, isRead: false }, { isRead: true });
    return { ok: true };
  }
}
