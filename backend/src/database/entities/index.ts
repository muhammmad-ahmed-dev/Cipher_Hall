import {
  Achievement,
  AttemptAnswer,
  Certificate,
  Enrollment,
  LessonProgress,
  Notification,
  QuizAttempt,
  Review,
  TutorMessage,
  UserAchievement,
  XpEvent,
} from './activity.entities.js';
import { Category, Course, Tag } from './catalog.entities.js';
import { Lesson, LessonObjective, LessonSection, Question, QuestionOption, Quiz } from './content.entities.js';
import { User } from './user.entity.js';

export * from './activity.entities.js';
export * from './catalog.entities.js';
export * from './content.entities.js';
export * from './user.entity.js';

/** Every entity, registered once with TypeORM in AppModule. */
export const ALL_ENTITIES = [
  User,
  Category,
  Tag,
  Course,
  Lesson,
  LessonObjective,
  LessonSection,
  Quiz,
  Question,
  QuestionOption,
  Enrollment,
  LessonProgress,
  QuizAttempt,
  AttemptAnswer,
  Review,
  Certificate,
  Achievement,
  UserAchievement,
  XpEvent,
  Notification,
  TutorMessage,
];
