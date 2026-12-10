/**
 * Generates docs/postman/CipherHall.postman_collection.json (Postman v2.1).
 *
 *   node scripts/postman/build-collection.mjs
 *
 * Every request asserts its status code; success AND failure cases are covered
 * (400 validation, 401 no/invalid token, 403 wrong role, 404 not found, 409 conflict).
 * Requests run in order and pass ids/tokens to each other through collection variables,
 * so the whole collection runs unattended in CI with Newman against a freshly seeded database.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const out = resolve(root, 'docs/postman/CipherHall.postman_collection.json')

const AUTH = { student: '{{studentToken}}', instructor: '{{instructorToken}}', admin: '{{adminToken}}', other: '{{otherInstructorToken}}', bad: 'not-a-real-token' }

/** One request with a status assertion plus optional extra test lines. */
function req(name, method, path, { auth, body, status, tests = [], description } = {}) {
  const headers = [{ key: 'Content-Type', value: 'application/json' }]
  if (auth) headers.push({ key: 'Authorization', value: `Bearer ${AUTH[auth]}` })
  const [rawPath, query] = path.split('?')
  return {
    name,
    request: {
      method,
      header: body ? headers : headers.filter((h) => h.key !== 'Content-Type'),
      url: {
        raw: `{{baseUrl}}${path}`,
        host: ['{{baseUrl}}'],
        path: rawPath.split('/').filter(Boolean),
        ...(query ? { query: query.split('&').map((kv) => ({ key: kv.split('=')[0], value: kv.split('=')[1] })) } : {}),
      },
      ...(body ? { body: { mode: 'raw', raw: JSON.stringify(body, null, 2), options: { raw: { language: 'json' } } } } : {}),
      ...(description ? { description } : {}),
    },
    event: [
      {
        listen: 'test',
        script: {
          type: 'text/javascript',
          exec: [
            `pm.test('Status is ${status}', () => pm.response.to.have.status(${status}));`,
            ...(status >= 400 ? ["pm.test('Error body has the standard shape', () => { const b = pm.response.json(); pm.expect(b).to.include.keys('statusCode', 'error', 'message', 'path', 'timestamp'); });"] : []),
            ...tests,
          ],
        },
      },
    ],
  }
}

const folder = (name, description, item) => ({ name, description, item })
const json = 'const body = pm.response.json();'

const collection = {
  info: {
    name: 'CipherHall API',
    description:
      'REST API of the CipherHall cybersecurity learning platform (NestJS + PostgreSQL).\n\nSet `baseUrl` (default http://localhost:3000/api) and run the whole collection in order: it signs in the seeded demo accounts, creates a course as an instructor, approves it as an admin, and completes it as a student. Swagger docs: {{baseUrl}}/docs',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  variable: [
    { key: 'baseUrl', value: 'http://localhost:3000/api' },
    { key: 'studentToken', value: '' },
    { key: 'instructorToken', value: '' },
    { key: 'otherInstructorToken', value: '' },
    { key: 'adminToken', value: '' },
    { key: 'newEmail', value: '' },
    { key: 'categoryId', value: '' },
    { key: 'courseId', value: '' },
    { key: 'courseSlug', value: '' },
    { key: 'publishedCourseId', value: '' },
    { key: 'lessonId', value: '' },
    { key: 'quizId', value: '' },
    { key: 'answers', value: '' },
    { key: 'certificateCode', value: '' },
    { key: 'lockedLessonId', value: '' },
  ],
  item: [
    folder('Health', 'Liveness and database check.', [
      req('Health check', 'GET', '/health', { status: 200, tests: [json, "pm.test('Database is up', () => pm.expect(body.database).to.eql('up'));"] }),
    ]),

    folder('Auth', 'Registration, sign-in (JWT) and the current user.', [
      req('Register a student', 'POST', '/auth/register', {
        status: 201,
        body: { fullName: 'Postman Student', email: 'postman.{{$timestamp}}@example.com', password: 'Str0ng!Pass' },
        tests: [json, "pm.collectionVariables.set('newEmail', body.user.email);", "pm.test('Returns a JWT and a student', () => { pm.expect(body.accessToken).to.be.a('string'); pm.expect(body.user.role).to.eql('STUDENT'); pm.expect(body.user).to.not.have.property('passwordHash'); });"],
      }),
      req('Register with the same email (409)', 'POST', '/auth/register', { status: 409, body: { fullName: 'Postman Student', email: '{{newEmail}}', password: 'Str0ng!Pass' } }),
      req('Register with a weak password (400)', 'POST', '/auth/register', {
        status: 400,
        body: { fullName: 'Weak', email: 'weak.{{$timestamp}}@example.com', password: 'password' },
        tests: [json, "pm.test('Explains the password rule', () => pm.expect(JSON.stringify(body.message)).to.include('Password'));"],
      }),
      req('Register as ADMIN is refused (400)', 'POST', '/auth/register', { status: 400, body: { fullName: 'Mallory', email: 'mallory.{{$timestamp}}@example.com', password: 'Str0ng!Pass', role: 'ADMIN' } }),
      req('Sign in as student', 'POST', '/auth/login', { status: 200, body: { email: 'student@cipherhall.dev', password: 'Student@123' }, tests: [json, "pm.collectionVariables.set('studentToken', body.accessToken);"] }),
      req('Sign in with a wrong password (401)', 'POST', '/auth/login', { status: 401, body: { email: 'student@cipherhall.dev', password: 'Wrong@1234' } }),
      req('Sign in with an unknown field (400)', 'POST', '/auth/login', { status: 400, body: { email: 'student@cipherhall.dev', password: 'Student@123', isAdmin: true } }),
      req('Sign in as instructor', 'POST', '/auth/login', { status: 200, body: { email: 'instructor@cipherhall.dev', password: 'Instructor@123' }, tests: [json, "pm.collectionVariables.set('instructorToken', body.accessToken);"] }),
      req('Sign in as a second instructor', 'POST', '/auth/login', { status: 200, body: { email: 'anya.sharma@cipherhall.dev', password: 'Instructor@123' }, tests: [json, "pm.collectionVariables.set('otherInstructorToken', body.accessToken);"] }),
      req('Sign in as admin', 'POST', '/auth/login', { status: 200, body: { email: 'admin@cipherhall.dev', password: 'Admin@12345' }, tests: [json, "pm.collectionVariables.set('adminToken', body.accessToken);"] }),
      req('Current user', 'GET', '/auth/me', { auth: 'student', status: 200, tests: [json, "pm.test('Includes level and XP', () => pm.expect(body).to.include.keys('level', 'xp', 'rank'));"] }),
      req('Current user without a token (401)', 'GET', '/auth/me', { status: 401 }),
      req('Current user with a forged token (401)', 'GET', '/auth/me', { auth: 'bad', status: 401 }),
    ]),

    folder('Catalog', 'Public course catalog.', [
      req('List categories', 'GET', '/categories', { status: 200, tests: [json, "const cat = body.find((c) => c.slug === 'governance-architecture'); pm.collectionVariables.set('categoryId', cat.id);", "pm.test('Has 12 tracks', () => pm.expect(body.length).to.eql(12));"] }),
      req('Search courses', 'GET', '/courses?search=sql&sort=rating&limit=5', { status: 200, tests: [json, "pm.test('Paginated result', () => pm.expect(body).to.include.keys('items', 'total', 'page', 'totalPages'));"] }),
      req('Filter by an invalid level (400)', 'GET', '/courses?level=EXPERT', { status: 400 }),
      req('Course detail', 'GET', '/courses/zero-trust-architecture', { status: 200, tests: [json, "pm.collectionVariables.set('lockedLessonId', body.lessons[0].id);", "pm.test('Has a syllabus', () => pm.expect(body.lessons.length).to.be.above(0));"] }),
      req('Course that does not exist (404)', 'GET', '/courses/no-such-course', { status: 404 }),
      req('Leaderboard', 'GET', '/leaderboard?limit=5', { status: 200, tests: [json, "pm.test('Ranked', () => pm.expect(body[0].rank).to.eql(1));"] }),
    ]),

    folder('Instructor', 'Course authoring and the review workflow (DRAFT to PENDING_REVIEW).', [
      req('Create a course', 'POST', '/courses', {
        auth: 'instructor',
        status: 201,
        body: { title: 'Threat Modeling with STRIDE {{$timestamp}}', description: 'Identify threats early in design with STRIDE and data flow diagrams.', categoryId: '{{categoryId}}', level: 'INTERMEDIATE', tags: ['stride', 'threat modeling'] },
        tests: [json, "pm.collectionVariables.set('courseId', body.id); pm.collectionVariables.set('courseSlug', body.slug);", "pm.test('Starts as a draft', () => pm.expect(body.status).to.eql('DRAFT'));"],
      }),
      req('Create a course with missing fields (400)', 'POST', '/courses', { auth: 'instructor', status: 400, body: { title: 'x' } }),
      req('Students cannot create courses (403)', 'POST', '/courses', { auth: 'student', status: 403, body: { title: 'Not allowed', description: 'Students cannot author courses on CipherHall.', categoryId: 1, level: 'BEGINNER' } }),
      req('Submit with no lessons (400)', 'POST', '/courses/{{courseId}}/submit', { auth: 'instructor', status: 400 }),
      req('Add a lesson (HTML is sanitized)', 'POST', '/courses/{{courseId}}/lessons', {
        auth: 'instructor',
        status: 201,
        body: { title: 'What is STRIDE?', durationMinutes: 20, objectives: ['Name the six STRIDE threat types'], sections: [{ kind: 'TEXT', title: 'The six threats', body: '<p>Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege.</p><script>alert(1)</script>' }] },
        tests: [json, "pm.collectionVariables.set('lessonId', body.id);", "pm.test('Script tag removed', () => pm.expect(body.sections[0].body).to.not.include('<script'));"],
      }),
      req('Set the lesson quiz', 'PUT', '/lessons/{{lessonId}}/quiz', {
        auth: 'instructor',
        status: 200,
        body: { passingScore: 60, questions: [{ prompt: 'What does the T in STRIDE stand for?', explanation: 'Tampering is unauthorized modification of data.', options: ['Tampering', 'Tracing', 'Trust'], correctIndex: 0 }] },
      }),
      req("Another instructor cannot edit this course (404, drafts stay hidden)", 'PATCH', '/courses/{{courseId}}', { auth: 'other', status: 404, body: { title: 'Hijacked' } }),
      req('Submit for review', 'POST', '/courses/{{courseId}}/submit', { auth: 'instructor', status: 200, tests: [json, "pm.test('Now pending review', () => pm.expect(body.status).to.eql('PENDING_REVIEW'));"] }),
      req('My courses', 'GET', '/instructor/courses', { auth: 'instructor', status: 200 }),
      req('Instructor analytics', 'GET', '/analytics/instructor', { auth: 'instructor', status: 200, tests: [json, "pm.test('Has totals', () => pm.expect(body).to.have.property('totals'));"] }),
    ]),

    folder('Admin', 'Review queue, users, platform analytics and AI evaluation.', [
      req('Pending review queue', 'GET', '/admin/courses/pending', { auth: 'admin', status: 200, tests: [json, "pm.test('Contains the new course', () => pm.expect(body.map((c) => c.id)).to.include(pm.collectionVariables.get('courseId')));"] }),
      req('Students cannot see the queue (403)', 'GET', '/admin/courses/pending', { auth: 'student', status: 403 }),
      req('Reject without a note (400)', 'PATCH', '/courses/{{courseId}}/review', { auth: 'admin', status: 400, body: { decision: 'REJECT' } }),
      req('Approve the course', 'PATCH', '/courses/{{courseId}}/review', { auth: 'admin', status: 200, body: { decision: 'APPROVE', note: 'Clear and well structured.' }, tests: [json, "pm.test('Published', () => pm.expect(body.status).to.eql('PUBLISHED'));"] }),
      req('List users', 'GET', '/users?limit=5&role=STUDENT', { auth: 'admin', status: 200 }),
      req('Platform analytics', 'GET', '/analytics/admin', { auth: 'admin', status: 200, tests: [json, "pm.test('Has KPIs', () => pm.expect(body.totals).to.include.keys('users', 'enrollments', 'certificates'));"] }),
      req('Recommender evaluation (HitRate@k, MRR)', 'GET', '/ai/evaluation?k=5', {
        auth: 'admin',
        status: 200,
        tests: [json, "pm.test('Model beats the popularity baseline', () => pm.expect(body.model.hitRate).to.be.above(body.popularityBaseline.hitRate));"],
      }),
      req('Students cannot run the evaluation (403)', 'GET', '/ai/evaluation', { auth: 'student', status: 403 }),
    ]),

    folder('Learning', 'Enroll, study, take the quiz, complete the course.', [
      req('Enroll in the new course', 'POST', '/enrollments', { auth: 'student', status: 201, body: { courseId: '{{courseId}}' } }),
      req('Enroll twice (409)', 'POST', '/enrollments', { auth: 'student', status: 409, body: { courseId: '{{courseId}}' } }),
      req('Enroll with an invalid id (400)', 'POST', '/enrollments', { auth: 'student', status: 400, body: { courseId: 'not-a-uuid' } }),
      req('My learning', 'GET', '/enrollments/me', { auth: 'student', status: 200 }),
      req('Open the lesson', 'GET', '/lessons/{{lessonId}}', { auth: 'student', status: 200 }),
      req('Open a lesson of a course I am not enrolled in (403)', 'GET', '/lessons/{{lockedLessonId}}', { auth: 'student', status: 403 }),
      req('Get the quiz (no answer key)', 'GET', '/lessons/{{lessonId}}/quiz', {
        auth: 'student',
        status: 200,
        tests: [
          json,
          "pm.test('Answer key is hidden', () => pm.expect(JSON.stringify(body)).to.not.include('isCorrect'));",
          "pm.collectionVariables.set('quizId', body.id);",
          "pm.collectionVariables.set('answers', JSON.stringify(body.questions.map((q) => ({ questionId: q.id, optionId: q.options.find((o) => o.label === 'Tampering').id }))));",
        ],
      }),
      req('Submit quiz answers', 'POST', '/quizzes/{{quizId}}/attempts', {
        auth: 'student',
        status: 201,
        body: '__ANSWERS__',
        tests: [json, "pm.test('Passed with 100%', () => { pm.expect(body.passed).to.eql(true); pm.expect(body.score).to.eql(100); });"],
      }),
      req('Complete the lesson (issues the certificate)', 'POST', '/lessons/{{lessonId}}/complete', {
        auth: 'student',
        status: 200,
        tests: [json, "pm.test('Course completed', () => pm.expect(body.courseCompleted).to.eql(true));", "pm.collectionVariables.set('certificateCode', body.certificateCode);"],
      }),
      req('Review the course', 'PUT', '/courses/{{courseId}}/reviews', { auth: 'student', status: 200, body: { rating: 5, comment: 'Short and useful.' } }),
      req('Review with rating 6 (400)', 'PUT', '/courses/{{courseId}}/reviews', { auth: 'student', status: 400, body: { rating: 6 } }),
    ]),

    folder('Certificates', 'Public verification.', [
      req('My certificates', 'GET', '/certificates/me', { auth: 'student', status: 200 }),
      req('Verify a certificate (public)', 'GET', '/certificates/verify/{{certificateCode}}', { status: 200, tests: [json, "pm.test('Valid', () => pm.expect(body.valid).to.eql(true));"] }),
      req('Verify an unknown code (404)', 'GET', '/certificates/verify/CH-0000-0000', { status: 404 }),
    ]),

    folder('AI', 'Recommendations, similar courses and the lesson tutor.', [
      req('Personal recommendations', 'GET', '/ai/recommendations?limit=4', { auth: 'student', status: 200, tests: [json, "pm.test('Explained', () => pm.expect(body.items[0].reasons.length).to.be.above(0));"] }),
      req('Similar courses (public)', 'GET', '/ai/similar/{{courseId}}?limit=3', { status: 200 }),
      req('Ask the tutor', 'POST', '/ai/tutor/{{lessonId}}', { auth: 'student', status: 200, body: { question: 'What does tampering mean in STRIDE?' }, tests: [json, "pm.test('Has an answer and a source', () => { pm.expect(body.answer).to.be.a('string'); pm.expect(['llm', 'retrieval']).to.include(body.source); });"] }),
      req('Ask with an empty question (400)', 'POST', '/ai/tutor/{{lessonId}}', { auth: 'student', status: 400, body: { question: '' } }),
      req('Ask about a lesson I am not enrolled in (403)', 'POST', '/ai/tutor/{{lockedLessonId}}', { auth: 'student', status: 403, body: { question: 'What is zero trust?' } }),
      req('Tutor history', 'GET', '/ai/tutor/{{lessonId}}/history', { auth: 'student', status: 200 }),
    ]),

    folder('Notifications and profile', 'In-app notifications and the user profile.', [
      req('My notifications', 'GET', '/notifications', { auth: 'student', status: 200, tests: [json, "pm.test('Has unread count', () => pm.expect(body).to.have.property('unread'));"] }),
      req('Mark all as read', 'POST', '/notifications/read-all', { auth: 'student', status: 200 }),
      req('Update my profile', 'PATCH', '/users/me', { auth: 'student', status: 200, body: { bio: 'Aspiring penetration tester.' } }),
      req('Update profile with null name (400)', 'PATCH', '/users/me', { auth: 'student', status: 400, body: { fullName: null } }),
      req('My analytics', 'GET', '/analytics/me', { auth: 'student', status: 200 }),
    ]),
  ],
}

// The quiz answers are built at run time from the previous response.
const text = JSON.stringify(collection, null, 2)
  .replace('"raw": "\\"__ANSWERS__\\""', '"raw": "{\\n  \\"answers\\": {{answers}}\\n}"')
  // Numeric variables must not be quoted inside raw JSON bodies.
  .replaceAll('\\"{{categoryId}}\\"', '{{categoryId}}')
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, text + '\n')
const count = collection.item.reduce((n, f) => n + f.item.length, 0)
console.log(`Wrote ${out} (${count} requests in ${collection.item.length} folders)`)
