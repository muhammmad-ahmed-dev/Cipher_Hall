import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Notification } from '../database/entities/index.js';
import { MailService } from '../mail/mail.service.js';

export interface NotifyInput {
  type: string;
  title: string;
  message: string;
  link?: string;
}

/** Button text in the email for each kind of notification. */
const LINK_LABEL: Record<string, string> = {
  COURSE_SUBMITTED: 'Review the course',
  COURSE_APPROVED: 'Open your course',
  COURSE_REJECTED: 'Edit the course',
  ENROLLMENT: 'Open the studio',
  ENROLLED: 'Start the first lesson',
  NEW_COURSE: 'See the course',
  NEW_REVIEW: 'Read the review',
  ROLE_CHANGED: 'Open CipherHall',
  CERTIFICATE: 'See your certificate',
  COURSE_COMPLETED: 'Open the studio',
  UNENROLLED: 'Browse courses',
  WELCOME: 'Get started',
};

/** Frequent game events stay in the app; emailing each one would be noise. */
const IN_APP_ONLY = new Set(['ACHIEVEMENT', 'LEVEL_UP']);

/**
 * In-app notification service used by every other module (enrollments, reviews, approvals...).
 * Each notification is also sent by email to active, verified accounts.
 */
@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification) private readonly repo: Repository<Notification>,
    private readonly mail: MailService,
  ) {}

  /**
   * Pass the caller's EntityManager when notifying from inside a transaction: the row is then
   * written atomically with the change it announces, and never waits on a lock that transaction holds.
   */
  async notify(userId: string, input: NotifyInput, em?: EntityManager) {
    const row = { userId, ...input, title: input.title.slice(0, 120), message: input.message.slice(0, 500), link: input.link ?? null };
    await (em ?? this.repo.manager).insert(Notification, row);
    this.email([userId], input);
  }

  async notifyMany(userIds: string[], input: NotifyInput) {
    if (!userIds.length) return;
    await this.repo.insert(userIds.map((userId) => ({ userId, ...input, title: input.title.slice(0, 120), message: input.message.slice(0, 500), link: input.link ?? null })));
    this.email(userIds, input);
  }

  /** Emails the notification in the background, so the request never waits on the mail service. */
  private email(userIds: string[], input: NotifyInput) {
    if (IN_APP_ONLY.has(input.type)) return;
    void (async () => {
      const people: { email: string; full_name: string }[] = await this.repo.manager.query(
        'SELECT email, full_name FROM users WHERE id = ANY($1) AND is_active AND email_verified',
        [userIds],
      );
      for (const u of people) {
        await this.mail.send({
          to: u.email,
          name: u.full_name,
          subject: input.title,
          heading: input.title,
          lines: [`Hi ${u.full_name.split(' ')[0]},`, input.message],
          link: input.link,
          linkLabel: LINK_LABEL[input.type],
        });
      }
    })().catch(() => undefined);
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
