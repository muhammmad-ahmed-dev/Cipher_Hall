# CipherHall: integration checklist

Every requirement in the CS-301L *Lab Projects Guidelines* mapped to where it is implemented. Links point to the exact file and line. Numbers in brackets are the guideline sections and rubric rows.

**Stack:** React 19 (Vite) → REST (JSON over HTTPS) → NestJS 12 → PostgreSQL (Supabase). Deployed on Vercel (web) and Render (API), with GitHub Actions CI/CD.

## Rubric at a glance

| # | Rubric row (marks) | Status | Main evidence |
|---|---|---|---|
| 1 | Problem analysis and requirements (3) | Done | [REQUIREMENTS.md](REQUIREMENTS.md): FR-01 to FR-20, NFR-01 to NFR-10, users, scope |
| 2 | System design and architecture (3) | Done | [DIAGRAMS.md](DIAGRAMS.md): all 9 required diagrams |
| 3 | Frontend development (4) | Done | React section below |
| 4 | Backend development (3) | Done | NestJS section below |
| 5 | Database design and implementation (3) | Done | [schema.sql](../database/schema.sql), [DATABASE.md](DATABASE.md) |
| 6 | API development and integration (4) | Done | [API.md](API.md), Swagger at `/api/docs`, [Postman collection](postman/CipherHall.postman_collection.json) |
| 7 | Security implementation (4) | Done | Security section below |
| 8 | AI / intelligent feature (3) | Done | Recommender + tutor, evaluated against a baseline ([AI.md](AI.md)) |
| 9 | Testing and deployment (3) | Done | [TESTING.md](TESTING.md), [ci.yml](../.github/workflows/ci.yml), [SETUP_AND_DEPLOY.md](SETUP_AND_DEPLOY.md) |
| 10 | Report and documentation (5) | Drafted | Full report drafted as a shared doc; figures in [report/figures](report/figures); group fills in names, registration numbers, URLs and Postman/GitHub screenshots |
| 11 | Demonstration and viva (15) | Group to prepare | [VIVA_NOTES.md](VIVA_NOTES.md), demo accounts in the README |

## Frontend (React) [§11, rubric 3]

| Requirement | Where |
|---|---|
| React components, reusable | [components/ui.jsx](../frontend/src/components/ui.jsx#L19) (Button, Field, Modal, Tabs, Badge, Ring…), [charts.jsx](../frontend/src/components/charts.jsx#L85), [CourseCard.jsx](../frontend/src/components/CourseCard.jsx) |
| Props | Every component; e.g. `CourseCard({ course, progress })`, `ChartFrame({ title, legend, table })` |
| State management | `useState` per page; shared auth state in Context; server state through the `useApi` hook |
| Hooks (custom) | [`useApi`](../frontend/src/lib/hooks.js#L10) (fetch + cache per request), `useDocumentTitle`, `useDebounced` in [Admin.jsx](../frontend/src/pages/admin/Admin.jsx) |
| Context API | [AuthContext.jsx:6](../frontend/src/context/AuthContext.jsx#L6): `AuthProvider` / `useAuth` (user, login, register, logout, refresh) |
| Routing | [main.jsx](../frontend/src/main.jsx#L24): React Router 7, lazy-loaded pages, nested layout, 404 route |
| Protected frontend routes | [guards.jsx:10](../frontend/src/components/guards.jsx#L10) `ProtectedRoute` (sign-in + role), [main.jsx:66](../frontend/src/main.jsx#L66) staff-only and [main.jsx:71](../frontend/src/main.jsx#L71) admin-only branches, 403 page |
| Form handling | react-hook-form in [Auth.jsx:71](../frontend/src/pages/Auth.jsx#L71), [Profile.jsx:41](../frontend/src/pages/Profile.jsx#L41), [CourseEditor.jsx:36](../frontend/src/pages/instructor/CourseEditor.jsx#L36); controlled forms for the lesson and quiz editors |
| Client-side validation | Zod schemas mirroring the server DTOs: [Auth.jsx:15](../frontend/src/pages/Auth.jsx#L15), password rules in [Profile.jsx](../frontend/src/pages/Profile.jsx), lesson/quiz validators in [CourseEditor.jsx](../frontend/src/pages/instructor/CourseEditor.jsx) |
| API integration | [lib/api.js](../frontend/src/lib/api.js#L15): axios instance, JWT request interceptor, 401 response interceptor that signs out and redirects to `/login?next=` |
| Responsive UI | Tailwind breakpoints everywhere; mobile navigation drawer in [Layout.jsx](../frontend/src/components/Layout.jsx) |
| Dashboards | Student [Dashboard.jsx](../frontend/src/pages/Dashboard.jsx), instructor [Studio.jsx](../frontend/src/pages/instructor/Studio.jsx), admin [Admin.jsx](../frontend/src/pages/admin/Admin.jsx) |
| Accessibility | Skip link, labelled inputs, `role="alert"` errors, keyboard-usable tabs and dialogs, reduced-motion support, every chart has a table view |

## Backend (NestJS) [§12, rubric 4]

| Requirement | Where |
|---|---|
| Modules | 11 feature modules imported in [app.module.ts:24](../backend/src/app.module.ts#L24) (auth, users, courses, learning, gamification, certificates, notifications, analytics, ai, storage, health), plus the framework modules ConfigModule, TypeOrmModule, JwtModule and ThrottlerModule |
| Controllers | e.g. [courses.controller.ts](../backend/src/courses/courses.controller.ts), [auth.controller.ts](../backend/src/auth/auth.controller.ts) |
| Services (business logic) | e.g. [courses.service.ts](../backend/src/courses/courses.service.ts) (review workflow), [learning.service.ts](../backend/src/learning/learning.service.ts), [gamification.service.ts](../backend/src/gamification/gamification.service.ts) |
| Dependency injection | Constructor injection throughout; shared providers exported by modules (`StorageService`, `NotificationsService`, `CourseAccessService`) |
| DTOs | [auth.dto.ts](../backend/src/auth/auth.dto.ts), [courses.dto.ts](../backend/src/courses/courses.dto.ts), [learning.dto.ts](../backend/src/learning/learning.dto.ts), [users.dto.ts](../backend/src/users/users.dto.ts): class-validator rules with Swagger metadata |
| ValidationPipe | [app.setup.ts:23](../backend/src/app.setup.ts#L23): global, `whitelist`, `forbidNonWhitelisted`, `transform` |
| Middleware | [request-logger.middleware.ts:11](../backend/src/common/request-logger.middleware.ts#L11), applied to every route in [app.module.ts:74](../backend/src/app.module.ts#L74); helmet and CORS in [app.setup.ts:18](../backend/src/app.setup.ts#L18) |
| Guards | Global [JwtAuthGuard](../backend/src/common/guards/jwt-auth.guard.ts#L25), [RolesGuard](../backend/src/common/guards/roles.guard.ts#L13) and ThrottlerGuard registered in [app.module.ts:67](../backend/src/app.module.ts#L67) |
| Error handling | [AllExceptionsFilter](../backend/src/common/http-exception.filter.ts#L12): one error shape `{ statusCode, error, message, path, timestamp }`, database errors mapped to 400/409, no stack traces leaked |
| REST APIs | 48 endpoints, see [API.md](API.md); OpenAPI/Swagger at `/api/docs` ([app.setup.ts:37](../backend/src/app.setup.ts#L37)) |
| Environment validation | [config/env.validation.ts](../backend/src/config/env.validation.ts): the app refuses to start with a missing or short `JWT_SECRET` |
| Transactions and integrity | Lesson completion, XP, achievements and certificate issue in one transaction ([gamification.service.ts](../backend/src/gamification/gamification.service.ts)); notifications written through the same `EntityManager` |

## Database (PostgreSQL) [§9.2–9.4, rubric 5]

| Requirement | Where |
|---|---|
| SQL schema | [database/schema.sql](../database/schema.sql): 22 tables, 5 enum types, CHECK / UNIQUE / FK constraints, indexes |
| ERD | [DIAGRAMS.md § 3](DIAGRAMS.md#3-entity-relationship-diagram), generated from the schema |
| Database schema diagram | [DIAGRAMS.md § 5](DIAGRAMS.md#5-database-schema) |
| Normalization (1NF–3NF, BCNF) | [DATABASE.md](DATABASE.md#normalization) |
| Constraints and integrity | e.g. one correct option per question (partial unique index), `published_has_date`, `code_needs_language`, deferrable lesson ordering |
| Seed / sample data | [seed.ts](../backend/src/database/seed.ts) + [seed-data/courses.json](../database/seed-data/courses.json): 60 courses, 1,915 lessons, 39 users, realistic progress history |
| Supabase hardening | Row Level Security enabled on every table with no policies, so the public anon key cannot read data ([schema.sql](../database/schema.sql), end of file) |

## Security [§14, rubric 7]

| Requirement | Where |
|---|---|
| Authentication | Email + password, JWT (HS256) issued in [auth.service.ts:74](../backend/src/auth/auth.service.ts#L74) |
| Password protection | bcrypt hashing ([auth.service.ts:34](../backend/src/auth/auth.service.ts#L34)); timing-safe login that checks a dummy hash for unknown emails ([auth.service.ts:57](../backend/src/auth/auth.service.ts#L57)); strong-password rule in DTO and form |
| JWT / session management | Verified on every request by [jwt-auth.guard.ts:44](../backend/src/common/guards/jwt-auth.guard.ts#L44); suspended accounts rejected; frontend clears the token on any 401 |
| Role-based access | `@Roles()` on 20+ routes, e.g. [courses.controller.ts:115](../backend/src/courses/courses.controller.ts#L115); ownership checks in [course-access.service.ts](../backend/src/courses/course-access.service.ts); self-registration as ADMIN refused |
| Input validation | DTOs + ValidationPipe; unknown fields rejected; UUID params validated |
| XSS protection | Lesson HTML sanitized on save ([common/html.ts:8](../backend/src/common/html.ts#L8)) and again on render with DOMPurify ([LessonPlayer.jsx:23](../frontend/src/pages/LessonPlayer.jsx#L23)); tutor output rendered as React elements, never `innerHTML` |
| Protected API endpoints | Global guards: everything requires a JWT unless marked `@Public()` |
| Protected frontend routes | `ProtectedRoute` with role check, 403 page for the wrong role |
| Other | helmet headers, CORS allow-list, rate limiting (120 requests/min), upload type and size checks, CSP and security headers on Vercel ([vercel.json](../frontend/vercel.json)) |
| Evidence that unauthorized users are blocked | e2e tests ([app.e2e-spec.ts](../backend/test/app.e2e-spec.ts)) and Postman failure cases: 401 without or with a forged token, 403 for the wrong role, 403 for a lesson of a course you are not enrolled in |

## AI / intelligent feature [§15, rubric 8]

| Item | Where |
|---|---|
| Recommender (hybrid: TF-IDF content similarity + weak-area boost + level progression + popularity) | [recommender.ts](../backend/src/ai/engine/recommender.ts), [tfidf.ts](../backend/src/ai/engine/tfidf.ts) |
| Explainable output | Each recommendation carries reasons and per-component scores, shown on the dashboard |
| Similar courses | `GET /api/ai/similar/:courseId` on the course page |
| Lesson tutor | [tutor.service.ts](../backend/src/ai/tutor.service.ts): Claude answers grounded in the lesson; falls back to TF-IDF extractive QA ([retrieval.ts](../backend/src/ai/engine/retrieval.ts)) with no key or on any API error |
| Evaluation metrics | [evaluation.ts](../backend/src/ai/engine/evaluation.ts): leave-one-out HitRate@k, Precision@k, MRR and catalog coverage vs a popularity baseline; live in Admin › AI evaluation |
| Integration flow | React → `GET /api/ai/recommendations` → RecommendationService → engine → JSON → dashboard ([DIAGRAMS.md § 8](DIAGRAMS.md#8-ai-feature-flow)) |

## Other integrations named in the guidelines [§7]

| Component | Where |
|---|---|
| File storage | [storage.module.ts:22](../backend/src/storage/storage.module.ts#L22): Supabase Storage in production, local disk in development; avatars and course covers |
| Notification service | [notifications.service.ts:15](../backend/src/notifications/notifications.service.ts#L15): course approved/rejected, submitted for review, certificate earned, level up, achievement, role changed; bell with unread count in the header |
| External API | Anthropic Claude API for the tutor |
| CI/CD pipeline | [.github/workflows/ci.yml](../.github/workflows/ci.yml) |
| Health check | `GET /api/health` (database round-trip, uptime, tutor mode) |

## Testing [§13, §16, rubric 9]

| Item | Where |
|---|---|
| Unit tests (84 backend + 27 frontend) | `*.spec.ts` / `*.test.js` beside the code: quiz grading, levels, TF-IDF, recommender + evaluation, retrieval, HTML sanitizer, roles guard, JWT guard, exception filter, env validation, pagination, course mapping, formatters, reward bus, API client |
| End-to-end tests (13) | [test/app.e2e-spec.ts](../backend/test/app.e2e-spec.ts) against a real PostgreSQL |
| API tests (Postman) | [CipherHall.postman_collection.json](postman/CipherHall.postman_collection.json): 63 requests, 110 assertions, success and failure cases; runs in CI with Newman |
| Test case table | [TESTING.md](TESTING.md) |

## Deployment, GitHub and Agile [§18, §19]

| Item | Where |
|---|---|
| GitHub Actions | [ci.yml](../.github/workflows/ci.yml): lint → unit → build → schema + seed → e2e → Newman, frontend lint + unit + build, then deploy hook on `main` |
| Deployment | [render.yaml](../render.yaml) (API), [vercel.json](../frontend/vercel.json) (web), Supabase (database + storage); steps in [SETUP_AND_DEPLOY.md](SETUP_AND_DEPLOY.md) |
| Environment configuration | [backend/.env.example](../backend/.env.example), [frontend/.env.example](../frontend/.env.example); secrets never committed |
| Meaningful commits | **To do before submission:** this copy of the project has no `.git` folder. Push it to the group's GitHub repository (or restore the original clone) so `git log` shows the history; follow the Conventional Commits style in [AGILE.md](AGILE.md) |
| Branching strategy, sprints, user stories, Issues/Projects | [AGILE.md](AGILE.md) and [scripts/github/create-issues.sh](../scripts/github/create-issues.sh) |
