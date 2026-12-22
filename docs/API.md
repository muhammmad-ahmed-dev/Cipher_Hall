# CipherHall REST API

- **Base URL:** `http://localhost:3000/api` locally, `https://cipherhall-api-vswy.onrender.com/api` in production (web app: https://cipher-hall.vercel.app)
- **Interactive docs (Swagger / OpenAPI 3):** `/api/docs`; raw JSON at `/api/docs-json`
- **Postman collection:** [postman/CipherHall.postman_collection.json](postman/CipherHall.postman_collection.json) (63 requests, 110 assertions)

57 endpoints in 10 groups. Every response is JSON; uploads use `multipart/form-data`.

## Conventions

| Topic | Rule |
|---|---|
| Authentication | `Authorization: Bearer <accessToken>` from `POST /auth/login` or `/auth/register`. Tokens are HS256 JWTs valid for `JWT_EXPIRES_IN` (1 day by default). |
| Public routes | Only the 10 routes marked **Public** below work without a token. Everything else returns 401 without one. |
| Roles | `STUDENT`, `INSTRUCTOR`, `ADMIN`. A route that lists roles returns 403 for any other role. "Any" means any signed-in role. |
| Ownership | Course and lesson writes also require being the course's instructor or an admin (403 otherwise). |
| Validation | Bodies are checked against DTOs. Unknown fields are rejected, types are converted, and every rule that fails is listed in `message`. IDs in the path must be UUIDs. |
| Pagination | `?page=1&limit=12` (limit 1–100). Paged responses are `{ items, total, page, limit, totalPages }`. |
| Rate limit | 120 requests per minute per IP overall; 10 per minute on `/auth/login` and `/auth/register` (brute-force protection); 20 per minute on the tutor. Over the limit returns 429. |
| Status codes | 200 OK, 201 Created, 204 No Content, 400 validation or business rule, 401 not signed in, 403 wrong role / not owner / not enrolled, 404 not found, 409 conflict, 429 too many requests, 503 database down. |

### Error body

Every error, from any layer (validation, guards, services, database), has the same shape:

```json
{
  "statusCode": 400,
  "error": "BAD_REQUEST",
  "message": ["fullName must be longer than or equal to 2 characters", "Enter a valid email address"],
  "path": "/api/auth/register",
  "timestamp": "2026-12-09T13:44:08.735Z"
}
```

`message` is a string, or a list of strings for validation errors. PostgreSQL errors are translated: a unique violation becomes 409, a foreign key, check or invalid-input violation becomes 400. Internal errors return 500 with a generic message; the stack trace stays in the server log.

---

## Endpoint reference

### Health

| Method | Path | Auth | Description | Success | Errors |
|---|---|---|---|---|---|
| GET | `/health` | Public | Database round-trip, uptime, tutor mode | 200 | 503 database down |

### Auth

| Method | Path | Auth | Body | Success | Errors |
|---|---|---|---|---|---|
| POST | `/auth/register` | Public | `fullName`, `email`, `password`, `role` (`STUDENT` or `INSTRUCTOR`) | 201 `{ accessToken, user }` | 400 validation or `role: ADMIN`; 409 email taken |
| POST | `/auth/login` | Public | `email`, `password` | 200 `{ accessToken, user }` | 400 validation; 401 wrong credentials or suspended; 403 email not confirmed (a new code is emailed) |
| POST | `/auth/google` | Public | `credential` (Google ID token), `role?` for a new account | 200 `{ accessToken, user }` | 400 not set up; 401 token invalid or for another app |
| POST | `/auth/verify-email` | Public | `email`, `code` (6 digits) | 200 `{ accessToken, user }` | 400 wrong or expired code (5 tries, 15 minutes) |
| POST | `/auth/resend-code` | Public | `email` | 204 (same for unknown emails) | 429 |
| POST | `/auth/forgot-password` | Public | `email` | 204, reset code emailed (same for unknown emails) | 429 |
| POST | `/auth/reset-password` | Public | `email`, `code`, `newPassword` | 200 | 400 wrong code or weak password |
| GET | `/auth/me` | Any | – | 200 user with level and XP | 401 |
| POST | `/auth/change-password` | Any | `currentPassword`, `newPassword` | 200 | 400 wrong current password, same password, weak password |

Password rule (register, change-password): 8–72 characters with upper and lower case letters, a digit and a symbol.

### Users and profile

| Method | Path | Auth | Params / body | Success | Errors |
|---|---|---|---|---|---|
| GET | `/users/me` | Any | – | 200 profile | 401 |
| PATCH | `/users/me` | Any | `fullName?` (2–100), `bio?` (≤ 500) | 200 profile | 400 |
| POST | `/users/me/avatar` | Any | multipart `file` (PNG/JPEG/WebP/GIF, ≤ 2 MB) | 201 profile with `avatarUrl` | 400 no file, wrong type, too large, content not an image |
| GET | `/users` | ADMIN | `?page&limit&search&role` | 200 paged users | 403 |
| PATCH | `/users/:id` | ADMIN | `role?`, `isActive?` | 200 user | 400 changing yourself; 404 |

### Catalog and course management

| Method | Path | Auth | Params / body | Success | Errors |
|---|---|---|---|---|---|
| GET | `/categories` | Public | – | 200 categories with course counts | – |
| GET | `/courses` | Public | `?page&limit&search&category&level&sort` (`popular`, `rating`, `newest`, `title`) | 200 paged published courses | 400 bad query |
| GET | `/courses/:slug` | Public | slug or id; adds `viewer` progress when signed in | 200 course with lessons | 404 (drafts are hidden from everyone but the owner and admins) |
| GET | `/courses/:id/reviews` | Public | – | 200 reviews | 400 bad UUID |
| PUT | `/courses/:id/reviews` | STUDENT | `rating` (1–5), `comment?` | 200 (create or update) | 403 not enrolled |
| GET | `/instructor/courses` | INSTRUCTOR, ADMIN | – | 200 own courses, every status | 403 |
| POST | `/courses` | INSTRUCTOR, ADMIN | `title`, `description`, `categoryId`, `level`, `tags?` | 201 course (DRAFT) | 400 unknown category |
| PATCH | `/courses/:id` | owner or ADMIN | any of the create fields | 200 | 403 not owner; 404 |
| DELETE | `/courses/:id` | owner or ADMIN | – | 204 | 403; 404; 409 has enrolled students (admin only) |
| POST | `/courses/:id/thumbnail` | owner or ADMIN | multipart `file` | 201 `{ thumbnailUrl }` | 400 file rules; 403 |
| POST | `/courses/:id/submit` | owner or ADMIN | – | 200 `{ status: PENDING_REVIEW }` | 400 wrong status or no lessons |
| GET | `/admin/courses` | ADMIN | `search?` (title or instructor), `status?`, `page`, `limit` | 200 every course from every instructor, any status, paginated | 400 bad status; 403 |
| GET | `/admin/courses/pending` | ADMIN | – | 200 review queue | 403 |
| PATCH | `/courses/:id/review` | ADMIN | `decision` (`APPROVE`/`REJECT`), `note` (required to reject) | 200 `{ status }` | 400 not pending, missing note |

Course lifecycle: `DRAFT` → submit → `PENDING_REVIEW` → approve → `PUBLISHED`, or reject → `REJECTED` (with the note) → edit and submit again. Each transition notifies the other party.

### Learning: enrollments, lessons, quizzes

| Method | Path | Auth | Params / body | Success | Errors |
|---|---|---|---|---|---|
| POST | `/enrollments` | STUDENT | `courseId` | 201 enrollment | 400 course not published; 409 already enrolled |
| GET | `/enrollments/me` | Any | – | 200 courses with progress, next lesson, certificate | 401 |
| GET | `/lessons/:id` | enrolled, owner or ADMIN | – | 200 lesson, sections, objectives, outline, prev/next | 403 not enrolled; 404 |
| POST | `/lessons/:id/complete` | STUDENT (enrolled) | – | 200 progress, XP gained, level, new badges, certificate code | 403 not enrolled |
| GET | `/lessons/:id/quiz` | enrolled, owner or ADMIN | – | 200 quiz (answers and explanations only for owner/admin) | 403; 404 no quiz |
| POST | `/quizzes/:id/attempts` | STUDENT (enrolled) | `answers: [{ questionId, optionId }]` | 201 score, passed, right or wrong per question, XP (correct options and explanations only after a pass) | 400; 403; 404 |
| POST | `/courses/:courseId/lessons` | owner or ADMIN | `title`, `overview?`, `durationMinutes`, `objectives?`, `sections` (1–40, `TEXT` or `CODE`) | 201 lesson | 400; 403 |
| PATCH | `/lessons/:id` | owner or ADMIN | any lesson field; `sections` replaces all | 200 | 400; 403; 404 |
| DELETE | `/lessons/:id` | owner or ADMIN | – | 204 (remaining lessons renumbered) | 403; 404 |
| PUT | `/lessons/:id/quiz` | owner or ADMIN | `passingScore` (1–100), `questions` (1–30, each 2–6 options and a `correctIndex`) | 200 quiz (replaces the old one) | 400 `correctIndex` out of range |

With `BREVO_API_KEY` and `MAIL_FROM` set, `POST /auth/register` returns `{ verificationRequired: true, email }` instead of a token, and the account opens after `/auth/verify-email`. Codes are stored as SHA-256 hashes. Every notification except achievements and level-ups is also emailed. Without those variables (local development, CI) registration signs in at once and emails are only logged.

Lesson section HTML is sanitized on the server before it is stored (scripts, event handlers and `javascript:` URLs are removed).

### Student management

| Method | Path | Auth | Params / body | Success | Errors |
|---|---|---|---|---|---|
| GET | `/courses/:id/students` | owner or ADMIN | – | 200 `{ course, students }`, each with progress, quiz average, last activity and certificate code | 403 another instructor's course or a student; 404 |
| DELETE | `/courses/:id/students/:userId` | owner or ADMIN | – | 204; the learner is notified | 403; 404 not enrolled |
| GET | `/users/:id/learning` | ADMIN | – | 200 `{ user, enrollments, certificates, achievements, quiz }` | 403; 404 |

Unenrolling deletes the enrollment and the learner's lesson progress in that course, so a later enrollment starts from the first lesson. Certificates already issued, quiz history and the XP ledger are kept as records. Finishing the course again returns the same certificate and pays no second course bonus.

### Certificates and gamification

| Method | Path | Auth | Description | Success | Errors |
|---|---|---|---|---|---|
| GET | `/certificates/me` | Any | My certificates | 200 | 401 |
| GET | `/certificates/verify/:code` | Public | Check a code such as `CH-1A2B-3C4D` | 200 holder, course, instructor, date | 404 unknown or malformed code |
| GET | `/leaderboard` | Public | Top learners by XP with level and rank | 200 | – |
| GET | `/achievements/me` | Any | All badges with earned dates | 200 | 401 |

### Notifications

| Method | Path | Auth | Description | Success | Errors |
|---|---|---|---|---|---|
| GET | `/notifications` | Any | `{ items, unread }`: latest notifications and the unread count | 200 | 401 |
| PATCH | `/notifications/:id/read` | Any | Mark one as read (only your own) | 200 | 404 |
| POST | `/notifications/read-all` | Any | Mark all as read | 200 | 401 |

### AI

| Method | Path | Auth | Params / body | Success | Errors |
|---|---|---|---|---|---|
| GET | `/ai/recommendations` | Any | `?limit` (default 6) | 200 `{ strategy, weights, weakAreas, items: [{ course, score, reasons, components }] }` | 401 |
| GET | `/ai/similar/:courseId` | Public | `?limit` (≤ 8) | 200 similar courses with similarity | 400 bad UUID |
| POST | `/ai/tutor/:lessonId` | enrolled, owner or ADMIN | `question` (3–1000 chars) | 200 `{ answer, source: llm\|retrieval, sources, model, latencyMs }` | 403 not enrolled; 404 |
| GET | `/ai/tutor/:lessonId/history` | same | – | 200 earlier questions and answers | 403 |
| GET | `/ai/evaluation` | ADMIN | `?k` (default 5) | 200 model vs popularity baseline: hitRate, precisionAtK, mrr, catalogCoverage | 403 |

### Analytics

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/analytics/me` | Any | Personal stats: XP history, quiz average by track, streak, activity |
| GET | `/analytics/instructor` | INSTRUCTOR, ADMIN | Enrollments by day, completion rate per course, hardest lessons |
| GET | `/analytics/admin` | ADMIN | Users by role, enrollments and completions by day, tracks, top courses, tutor usage |

---

## Request and response examples

Responses below were captured from the running API; long strings are shortened with "…".

### Sign in (success)

```http
POST /api/auth/login
Content-Type: application/json

{ "email": "student@cipherhall.dev", "password": "Student@123" }
```

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…",
  "user": {
    "id": "54170b4a-2aa5-41f5-835b-059172752872",
    "fullName": "Demo Student",
    "email": "student@cipherhall.dev",
    "role": "STUDENT",
    "isActive": true,
    "currentStreak": 5,
    "longestStreak": 8,
    "level": 8,
    "rank": "Operator",
    "xp": 3110,
    "currentLevelXp": 2450,
    "nextLevelXp": 3200,
    "progress": 0.88
  }
}
```

### Sign in (wrong password) → 401

```json
{
  "statusCode": 401,
  "error": "UNAUTHORIZED",
  "message": "Invalid email or password",
  "path": "/api/auth/login",
  "timestamp": "2026-12-09T13:44:08.448Z"
}
```

The same message is returned whether the email exists or not, and the server checks a dummy bcrypt hash for unknown emails, so neither the message nor the response time reveals which accounts exist.

### Register with missing fields → 400

```http
POST /api/auth/register
Content-Type: application/json

{ "email": "x@y.z" }
```

```json
{
  "statusCode": 400,
  "error": "BAD_REQUEST",
  "message": [
    "fullName must be longer than or equal to 2 characters",
    "fullName must be a string",
    "Enter a valid email address",
    "Password must be 8-72 characters and include upper and lower case letters, a number and a symbol",
    "password must be a string"
  ],
  "path": "/api/auth/register",
  "timestamp": "2026-12-09T13:44:08.735Z"
}
```

### Protected route without a token → 401

```http
GET /api/enrollments/me
```

```json
{ "statusCode": 401, "error": "UNAUTHORIZED", "message": "Authentication token is missing", "path": "/api/enrollments/me", "timestamp": "…" }
```

### Wrong role → 403

```http
GET /api/admin/courses/pending
Authorization: Bearer <student token>
```

```json
{ "statusCode": 403, "error": "FORBIDDEN", "message": "This action requires one of these roles: ADMIN", "path": "/api/admin/courses/pending", "timestamp": "…" }
```

### Invalid ID → 400

```http
GET /api/courses/not-a-uuid/reviews
```

```json
{ "statusCode": 400, "error": "BAD_REQUEST", "message": "Validation failed (uuid is expected)", "path": "/api/courses/not-a-uuid/reviews", "timestamp": "…" }
```

### Search the catalog

```http
GET /api/courses?category=web-security&sort=popular&limit=1
```

```json
{
  "items": [
    {
      "id": "b87fe4af-9fc9-4289-82ee-9bbf7052e473",
      "slug": "web-application-security",
      "title": "Web Application Security – Full 20 Lesson Syllabus",
      "level": "INTERMEDIATE",
      "status": "PUBLISHED",
      "category": { "id": 3, "slug": "web-security", "name": "Web Security", "icon": "globe" },
      "instructor": { "id": "c05fc79e-…", "fullName": "Dr. Evelyn Reed", "avatarUrl": null },
      "lessonCount": 20,
      "totalMinutes": 1945,
      "enrollmentCount": 8,
      "avgRating": 5,
      "reviewCount": 4,
      "tags": ["api security", "csrf", "owasp", "privilege escalation", "risk", "xss"]
    }
  ],
  "total": 4,
  "page": 1,
  "limit": 1,
  "totalPages": 4
}
```

### Create a course (instructor)

```http
POST /api/courses
Authorization: Bearer <instructor token>
Content-Type: application/json

{
  "title": "Threat Modeling with STRIDE",
  "description": "Find design flaws before attackers do, using the STRIDE method on real architectures.",
  "categoryId": 1,
  "level": "INTERMEDIATE",
  "tags": ["threat modeling", "stride"]
}
```

201 returns the new course with `status: "DRAFT"` and a generated `slug`.

### AI recommendations

```http
GET /api/ai/recommendations?limit=1
Authorization: Bearer <student token>
```

```json
{
  "strategy": "hybrid",
  "weights": { "content": 0.55, "weak": 0.2, "progression": 0.15, "popularity": 0.1 },
  "weakAreas": [],
  "items": [
    {
      "course": { "slug": "tcp-ip-protocols-deep-dive", "title": "TCP/IP Protocols: A Deep Dive", "level": "INTERMEDIATE", "…": "…" },
      "score": 0.353,
      "reasons": [
        "Next level after completing \"Computer Networking Basics\"",
        "Builds on what you studied in \"Computer Networking Basics\""
      ],
      "components": { "content": 0.265, "weak": 0, "progression": 1, "popularity": 0.575 }
    }
  ]
}
```

### Ask the tutor

```http
POST /api/ai/tutor/0b785dd9-1930-4d1c-b4e1-94acc0c73f76
Authorization: Bearer <student token>
Content-Type: application/json

{ "question": "What is the main idea of this lesson?" }
```

```json
{
  "answer": "In short, this lesson covers: …",
  "source": "retrieval",
  "sources": ["Overview"],
  "model": "tf-idf-retrieval",
  "latencyMs": 3
}
```

With `ANTHROPIC_API_KEY` or `OPENROUTER_API_KEY` set, `source` is `"llm"` and `model` is the name of the model that answered.

---

## Testing the API with Postman

1. Import [CipherHall.postman_collection.json](postman/CipherHall.postman_collection.json).
2. Set the collection variable `baseUrl` (default `http://localhost:3000/api`).
3. Reset the database first (`npm run db:reset` in `backend/`) so the demo accounts exist and the run starts clean.
4. Run the whole collection with the Collection Runner, in order. Requests pass tokens and IDs to later requests through collection variables.

The collection covers each case the guidelines ask for: valid and invalid login, missing fields, unauthorized (no token, forged token), forbidden (wrong role, not enrolled), invalid ID, not found, conflict, and full CRUD on courses, lessons and quizzes. Every request asserts its status code; every error response also asserts the error body shape.

From the command line (this is what CI runs):

```bash
npx newman@6 run docs/postman/CipherHall.postman_collection.json --env-var baseUrl=http://localhost:3000/api
```

The API must run with `NODE_ENV=test` for a full Newman run: the collection signs in more than 10 times within a minute, which the login rate limit would otherwise answer with 429. Test mode turns rate limiting off; nothing else changes.
