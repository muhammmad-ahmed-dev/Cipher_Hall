import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { NotificationsService } from '../notifications/notifications.service.js';
import { levelInfo, nextStreak, xpForLevel } from './levels.js';

export interface RewardResult {
  xpGained: number;
  newAchievements: { code: string; title: string; icon: string }[];
  leveledUp: boolean;
  level: number;
}

/**
 * XP, streaks and achievements. Every award is written to the xp_events ledger
 * and the cached users.xp total in the same transaction, so they never disagree.
 */
@Injectable()
export class GamificationService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly notifications: NotificationsService,
  ) {}

  /** Award XP for an activity, update the streak and unlock any achievements now earned. */
  async reward(userId: string, amount: number, reason: string, manager?: EntityManager): Promise<RewardResult> {
    const run = async (em: EntityManager) => {
      const [user] = await em.query(
        `SELECT xp, current_streak, longest_streak, to_char(last_active_date, 'YYYY-MM-DD') AS last
           FROM users WHERE id = $1 FOR UPDATE`,
        [userId],
      );
      const today = new Date().toISOString().slice(0, 10);
      const streak = nextStreak(user.last, user.current_streak, today);
      const before = levelInfo(user.xp).level;
      let xp = user.xp as number;

      if (amount > 0) {
        await em.query('INSERT INTO xp_events (user_id, amount, reason) VALUES ($1, $2, $3)', [userId, amount, reason]);
        xp += amount;
      }
      await em.query(
        'UPDATE users SET xp = $2, current_streak = $3, longest_streak = GREATEST(longest_streak, $3), last_active_date = $4 WHERE id = $1',
        [userId, xp, streak, today],
      );

      const unlocked = await this.checkAchievements(em, userId, xp, streak);
      const bonus = unlocked.reduce((n, a) => n + a.xp_reward, 0);
      if (bonus > 0) {
        await em.query('INSERT INTO xp_events (user_id, amount, reason) VALUES ($1, $2, $3)', [userId, bonus, 'Achievement bonus']);
        await em.query('UPDATE users SET xp = xp + $2 WHERE id = $1', [userId, bonus]);
        xp += bonus;
      }
      const after = levelInfo(xp).level;
      return {
        xpGained: amount + bonus,
        newAchievements: unlocked.map((a) => ({ code: a.code, title: a.title, icon: a.icon })),
        leveledUp: after > before,
        level: after,
      };
    };
    const result = manager ? await run(manager) : await this.db.transaction(run);

    for (const a of result.newAchievements) {
      await this.notifications.notify(userId, {
        type: 'ACHIEVEMENT',
        title: `Achievement unlocked: ${a.title}`,
        message: 'Nice work! Check your achievements on the dashboard.',
        link: '/dashboard',
      }, manager);
    }
    if (result.leveledUp) {
      await this.notifications.notify(userId, {
        type: 'LEVEL_UP',
        title: `Level ${result.level} reached`,
        message: `You are now rank "${levelInfo(xpForLevel(result.level)).rank}". Keep going!`,
        link: '/leaderboard',
      }, manager);
    }
    return result;
  }

  /** Evaluates every achievement rule against the user's current stats in one query. */
  private async checkAchievements(em: EntityManager, userId: string, xp: number, streak: number) {
    const [s] = await em.query(
      `SELECT
         (SELECT count(*) FROM lesson_progress WHERE user_id = $1)::int AS lessons,
         (SELECT count(*) FROM quiz_attempts WHERE user_id = $1 AND passed)::int AS passed,
         (SELECT count(*) FROM quiz_attempts WHERE user_id = $1 AND score = 100)::int AS perfect,
         (SELECT count(*) FROM enrollments WHERE user_id = $1 AND completed_at IS NOT NULL)::int AS completed,
         (SELECT count(*) FROM reviews WHERE user_id = $1)::int AS reviews`,
      [userId],
    );
    const earned: Record<string, boolean> = {
      FIRST_LESSON: s.lessons >= 1,
      FIRST_QUIZ: s.passed >= 1,
      PERFECT_SCORE: s.perfect >= 1,
      COURSE_COMPLETE: s.completed >= 1,
      THREE_COURSES: s.completed >= 3,
      STREAK_3: streak >= 3,
      STREAK_7: streak >= 7,
      XP_500: xp >= 500,
      XP_2000: xp >= 2000,
      CRITIC: s.reviews >= 1,
    };
    const codes = Object.keys(earned).filter((c) => earned[c]);
    if (!codes.length) return [];
    // Insert only those not yet owned; RETURNING tells us which are new.
    return em.query(
      `WITH new AS (
         INSERT INTO user_achievements (user_id, achievement_id)
         SELECT $1, a.id FROM achievements a WHERE a.code = ANY($2)
         ON CONFLICT DO NOTHING
         RETURNING achievement_id)
       SELECT a.code, a.title, a.icon, a.xp_reward FROM achievements a JOIN new ON new.achievement_id = a.id`,
      [userId, codes],
    ) as Promise<{ code: string; title: string; icon: string; xp_reward: number }[]>;
  }

  async achievementsFor(userId: string) {
    return this.db.query(
      `SELECT a.code, a.title, a.description, a.icon, a.xp_reward AS "xpReward", ua.earned_at AS "earnedAt"
         FROM achievements a
         LEFT JOIN user_achievements ua ON ua.achievement_id = a.id AND ua.user_id = $1
        ORDER BY ua.earned_at IS NULL, ua.earned_at DESC, a.id`,
      [userId],
    );
  }

  async leaderboard(limit = 20) {
    const rows: { id: string; full_name: string; avatar_url: string | null; xp: number; current_streak: number; certificates: number }[] =
      await this.db.query(
        `SELECT u.id, u.full_name, u.avatar_url, u.xp, u.current_streak,
                (SELECT count(*) FROM certificates c WHERE c.user_id = u.id)::int AS certificates
           FROM users u
          WHERE u.role = 'STUDENT' AND u.is_active
          ORDER BY u.xp DESC, u.created_at
          LIMIT $1`,
        [limit],
      );
    return rows.map((r, i) => ({
      rank: i + 1,
      id: r.id,
      fullName: r.full_name,
      avatarUrl: r.avatar_url,
      xp: r.xp,
      streak: r.current_streak,
      certificates: r.certificates,
      ...(({ level, rank }) => ({ level, title: rank }))(levelInfo(r.xp)),
    }));
  }
}
