import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CourseStatus, Role, type AuthUser } from '../common/enums.js';

export interface CourseAccess {
  courseId: string;
  title: string;
  status: CourseStatus;
  instructorId: string;
  isOwner: boolean;
  isAdmin: boolean;
  isEnrolled: boolean;
  enrollmentId: string | null;
}

/**
 * Central authorization rules for course content (one place to explain in the viva):
 *  - Students may read lesson content only for PUBLISHED courses they are enrolled in.
 *  - The owning instructor and administrators may read and edit any of their courses.
 *  - Unpublished courses are invisible (404) to everyone else.
 */
@Injectable()
export class CourseAccessService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async resolve(user: AuthUser | undefined, courseId: string): Promise<CourseAccess> {
    const [row] = await this.db.query(
      `SELECT c.id, c.title, c.status, c.instructor_id, e.id AS enrollment_id
         FROM courses c
         LEFT JOIN enrollments e ON e.course_id = c.id AND e.user_id = $2
        WHERE c.id = $1`,
      [courseId, user?.id ?? null],
    );
    if (!row) throw new NotFoundException('Course not found');
    const access: CourseAccess = {
      courseId: row.id,
      title: row.title,
      status: row.status,
      instructorId: row.instructor_id,
      isOwner: !!user && row.instructor_id === user.id,
      isAdmin: user?.role === Role.ADMIN,
      isEnrolled: !!row.enrollment_id,
      enrollmentId: row.enrollment_id,
    };
    if (access.status !== CourseStatus.PUBLISHED && !access.isOwner && !access.isAdmin) {
      throw new NotFoundException('Course not found');
    }
    return access;
  }

  async courseIdOfLesson(lessonId: string): Promise<string> {
    const [row] = await this.db.query('SELECT course_id FROM lessons WHERE id = $1', [lessonId]);
    if (!row) throw new NotFoundException('Lesson not found');
    return row.course_id;
  }

  /** Read access to lesson content. */
  async assertCanLearn(user: AuthUser, courseId: string): Promise<CourseAccess> {
    const access = await this.resolve(user, courseId);
    if (!access.isEnrolled && !access.isOwner && !access.isAdmin) {
      throw new ForbiddenException('Enroll in this course to access its lessons');
    }
    return access;
  }

  /** Write access: owning instructor or admin. */
  async assertCanEdit(user: AuthUser, courseId: string): Promise<CourseAccess> {
    const access = await this.resolve(user, courseId);
    if (!access.isOwner && !access.isAdmin) throw new ForbiddenException('Only the course instructor or an administrator can modify this course');
    return access;
  }
}
