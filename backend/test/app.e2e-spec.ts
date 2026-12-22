import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { existsSync } from 'node:fs';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';

/**
 * End-to-end tests against the real application and a seeded PostgreSQL database
 * (`npm run db:reset`). CI runs them against a Postgres service container.
 */
if (!process.env.DATABASE_URL && existsSync('.env')) process.loadEnvFile('.env');
const suite = process.env.DATABASE_URL ? describe : describe.skip;

suite('CipherHall API (e2e)', () => {
  let app: NestExpressApplication;
  let http: ReturnType<NestExpressApplication['getHttpServer']>;
  let studentToken: string;

  const login = async (email: string, password: string) =>
    (await request(http).post('/api/auth/login').send({ email, password }).expect(200)).body.accessToken as string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(moduleRef.createNestApplication<NestExpressApplication>());
    await app.init();
    http = app.getHttpServer();
    studentToken = await login('student@cipherhall.dev', 'Student@123');
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('health', () => {
    it('GET /api/health reports the database as up', async () => {
      const res = await request(http).get('/api/health').expect(200);
      expect(res.body).toMatchObject({ status: 'ok', database: 'up' });
    });
  });

  describe('authentication', () => {
    it('rejects a wrong password with 401 and the standard error body', async () => {
      const res = await request(http).post('/api/auth/login').send({ email: 'student@cipherhall.dev', password: 'nope-nope' }).expect(401);
      expect(res.body).toMatchObject({ statusCode: 401, error: 'UNAUTHORIZED', path: '/api/auth/login' });
      expect(res.body.timestamp).toBeDefined();
    });

    it('validates the register body and lists every problem (400)', async () => {
      const res = await request(http).post('/api/auth/register').send({ email: 'not-an-email' }).expect(400);
      expect(Array.isArray(res.body.message)).toBe(true);
      expect(res.body.message.length).toBeGreaterThan(1);
    });

    it('refuses self-registration as ADMIN (400)', async () => {
      await request(http)
        .post('/api/auth/register')
        .send({ fullName: 'Mallory', email: `mallory${Date.now()}@example.com`, password: 'Str0ng!Pass', role: 'ADMIN' })
        .expect(400);
    });

    it('rejects unknown fields (forbidNonWhitelisted)', async () => {
      await request(http).post('/api/auth/login').send({ email: 'student@cipherhall.dev', password: 'Student@123', isAdmin: true }).expect(400);
    });

    it('registers a new student, returns a token, and rejects the same email twice (409)', async () => {
      const email = `e2e.${Date.now()}@example.com`;
      const body = { fullName: 'E2E Student', email, password: 'Str0ng!Pass' };
      const res = await request(http).post('/api/auth/register').send(body).expect(201);
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({ email, role: 'STUDENT' });
      expect(res.body.user.passwordHash).toBeUndefined();
      await request(http).post('/api/auth/register').send({ ...body, email: email.toUpperCase() }).expect(409);
    });
  });

  describe('authorization', () => {
    it('requires a token for protected routes (401)', async () => {
      await request(http).get('/api/enrollments/me').expect(401);
    });

    it('rejects a forged token (401)', async () => {
      await request(http).get('/api/auth/me').set('Authorization', 'Bearer eyJhbGciOiJIUzI1NiJ9.e30.forged').expect(401);
    });

    it('forbids a student from admin routes (403)', async () => {
      const res = await request(http).get('/api/analytics/admin').set('Authorization', `Bearer ${studentToken}`).expect(403);
      expect(res.body.message).toMatch(/ADMIN/);
    });

    it('validates route parameters (400 on a malformed UUID)', async () => {
      await request(http).get('/api/lessons/not-a-uuid').set('Authorization', `Bearer ${studentToken}`).expect(400);
    });
  });

  describe('catalog and learning', () => {
    it('searches published courses publicly', async () => {
      const res = await request(http).get('/api/courses').query({ search: 'sql', limit: 3 }).expect(200);
      expect(res.body.items.length).toBeGreaterThan(0);
      expect(res.body.items.every((c: { status?: string }) => c.status === undefined || c.status === 'PUBLISHED')).toBe(true);
    });

    it('never sends the quiz answer key to a student', async () => {
      const mine = await request(http).get('/api/enrollments/me').set('Authorization', `Bearer ${studentToken}`).expect(200);
      const course = mine.body.find((e: { nextLessonId: string | null }) => e.nextLessonId) ?? mine.body[0];
      const detail = await request(http).get(`/api/courses/${course.slug}`).set('Authorization', `Bearer ${studentToken}`).expect(200);
      const withQuiz = detail.body.lessons.find((l: { hasQuiz?: boolean }) => l.hasQuiz) ?? detail.body.lessons[0];
      const quiz = await request(http).get(`/api/lessons/${withQuiz.id}/quiz`).set('Authorization', `Bearer ${studentToken}`);
      if (quiz.status === 404) return; // lesson without a quiz
      expect(quiz.status).toBe(200);
      expect(JSON.stringify(quiz.body)).not.toMatch(/isCorrect|explanation/);
    });

    it('gives the correct answers only after the student passes', async () => {
      const as = (token: string) => ({ Authorization: `Bearer ${token}` });
      const adminToken = await login('admin@cipherhall.dev', 'Admin@12345');
      const mine = await request(http).get('/api/enrollments/me').set(as(studentToken)).expect(200);
      const detail = await request(http).get(`/api/courses/${mine.body[0].slug}`).set(as(studentToken)).expect(200);
      const lesson = detail.body.lessons.find((l: { hasQuiz?: boolean }) => l.hasQuiz);
      expect(lesson).toBeDefined();
      const key = (await request(http).get(`/api/lessons/${lesson.id}/quiz`).set(as(adminToken)).expect(200)).body as {
        id: string;
        questions: { id: string; options: { id: string; isCorrect: boolean }[] }[];
      };
      const attempt = (pick: (o: { isCorrect: boolean }) => boolean) =>
        request(http)
          .post(`/api/quizzes/${key.id}/attempts`)
          .set(as(studentToken))
          .send({ answers: key.questions.map((q) => ({ questionId: q.id, optionId: q.options.find(pick)!.id })) })
          .expect(201);

      const failed = await attempt((o) => !o.isCorrect);
      expect(failed.body).toMatchObject({ score: 0, passed: false });
      expect(failed.body.results).toHaveLength(key.questions.length);
      expect(JSON.stringify(failed.body)).not.toMatch(/correctOptionId|explanation/);

      const passed = await attempt((o) => o.isCorrect);
      expect(passed.body).toMatchObject({ score: 100, passed: true });
      expect(passed.body.results[0]).toHaveProperty('correctOptionId');
      expect(passed.body.results[0]).toHaveProperty('explanation');
    });

    it('returns explainable AI recommendations', async () => {
      const res = await request(http).get('/api/ai/recommendations').set('Authorization', `Bearer ${studentToken}`).expect(200);
      expect(res.body.items.length).toBeGreaterThan(0);
      expect(res.body.items[0].reasons.length).toBeGreaterThan(0);
    });
  });
});
