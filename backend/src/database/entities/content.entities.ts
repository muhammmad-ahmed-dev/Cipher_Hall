import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import { SectionKind } from '../../common/enums.js';
import type { Course } from './catalog.entities.js';

@Entity('lessons')
export class Lesson {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'course_id', type: 'uuid' })
  courseId: string;

  @ManyToOne('Course', 'lessons', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course: Relation<Course>;

  @Column({ type: 'int' })
  position: number;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text', default: '' })
  overview: string;

  @Column({ name: 'duration_minutes', type: 'int', default: 30 })
  durationMinutes: number;

  @OneToMany('LessonObjective', 'lesson', { cascade: true })
  objectives: Relation<LessonObjective>[];

  @OneToMany('LessonSection', 'lesson', { cascade: true })
  sections: Relation<LessonSection>[];

  @OneToOne('Quiz', 'lesson')
  quiz: Relation<Quiz> | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

@Entity('lesson_objectives')
export class LessonObjective {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'lesson_id', type: 'uuid' })
  lessonId: string;

  @ManyToOne('Lesson', 'objectives', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lesson_id' })
  lesson: Relation<Lesson>;

  @Column({ type: 'int' })
  position: number;

  @Column({ type: 'varchar', length: 400 })
  text: string;
}

@Entity('lesson_sections')
export class LessonSection {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'lesson_id', type: 'uuid' })
  lessonId: string;

  @ManyToOne('Lesson', 'sections', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lesson_id' })
  lesson: Relation<Lesson>;

  @Column({ type: 'int' })
  position: number;

  @Column({ type: 'enum', enum: SectionKind, enumName: 'section_kind', default: SectionKind.TEXT })
  kind: SectionKind;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text' })
  body: string;

  @Column({ name: 'image_url', type: 'text', nullable: true })
  imageUrl: string | null;

  @Column({ name: 'code_language', type: 'varchar', length: 30, nullable: true })
  codeLanguage: string | null;
}

@Entity('quizzes')
export class Quiz {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'lesson_id', type: 'uuid', unique: true })
  lessonId: string;

  @OneToOne('Lesson', 'quiz', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lesson_id' })
  lesson: Relation<Lesson>;

  @Column({ name: 'passing_score', type: 'int', default: 70 })
  passingScore: number;

  @OneToMany('Question', 'quiz', { cascade: true })
  questions: Relation<Question>[];
}

@Entity('questions')
export class Question {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'quiz_id', type: 'uuid' })
  quizId: string;

  @ManyToOne('Quiz', 'questions', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'quiz_id' })
  quiz: Relation<Quiz>;

  @Column({ type: 'int' })
  position: number;

  @Column({ type: 'text' })
  prompt: string;

  @Column({ type: 'text', default: '' })
  explanation: string;

  @OneToMany('QuestionOption', 'question', { cascade: true })
  options: Relation<QuestionOption>[];
}

@Entity('question_options')
export class QuestionOption {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'question_id', type: 'uuid' })
  questionId: string;

  @ManyToOne('Question', 'options', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'question_id' })
  question: Relation<Question>;

  @Column({ type: 'int' })
  position: number;

  @Column({ type: 'text' })
  label: string;

  @Column({ name: 'is_correct', type: 'boolean', default: false })
  isCorrect: boolean;
}
