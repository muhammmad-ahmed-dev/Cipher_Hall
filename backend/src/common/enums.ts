export enum Role {
  STUDENT = 'STUDENT',
  INSTRUCTOR = 'INSTRUCTOR',
  ADMIN = 'ADMIN',
}

export enum CourseLevel {
  BEGINNER = 'BEGINNER',
  INTERMEDIATE = 'INTERMEDIATE',
  ADVANCED = 'ADVANCED',
}

export enum CourseStatus {
  DRAFT = 'DRAFT',
  PENDING_REVIEW = 'PENDING_REVIEW',
  PUBLISHED = 'PUBLISHED',
  REJECTED = 'REJECTED',
}

export enum SectionKind {
  TEXT = 'TEXT',
  CODE = 'CODE',
}

/** The authenticated user attached to each request by JwtAuthGuard. */
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  fullName: string;
}
