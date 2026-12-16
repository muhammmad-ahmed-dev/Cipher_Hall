# CipherHall: viva notes

Short answers to the questions the guidelines say you must be able to explain, each with where to point in the code. Every member should be able to give all of them.

## 1. Why did you design the database this way?

- The old site kept each course as one nested object in an HTML page; we split every repeating group (lessons, sections, objectives, questions, options) into its own table → 1NF, and removed partial and transitive dependencies → 3NF/BCNF ([DATABASE.md](DATABASE.md#normalization)).
- Rules live in the database too: enums, CHECKs, unique pairs, one correct option per question (partial unique index), `RESTRICT`/`CASCADE`/`SET NULL` chosen per relationship.
- One deliberate exception: `users.xp` caches the `xp_events` ledger for the leaderboard, updated in the same transaction.
- UUID keys so IDs in URLs cannot be guessed.

## 2. Why these entities?

Each maps to a real thing in the domain or a requirement: users/roles (auth), categories/courses/lessons/sections/quizzes (content), enrollments/lesson_progress/quiz_attempts/attempt_answers (learning records, also the recommender's input), certificates/achievements/xp_events (motivation and proof), reviews (quality and popularity), notifications, tutor_messages (conversation history and AI usage data). 22 tables; ERD in [DIAGRAMS.md § 3](DIAGRAMS.md#3-entity-relationship-diagram).

## 3. Why this API architecture?

REST over JSON, grouped by resource (`/courses`, `/lessons/:id/quiz`, `/enrollments`), with HTTP verbs and status codes used as intended (201 create, 204 delete, 409 conflict). NestJS modules keep each feature separate: controller (HTTP only) → service (rules, transactions) → database. Stateless JWT means the API can scale horizontally. Documented with Swagger at `/api/docs`.

## 4. How does authentication work?

1. Register/login → `AuthService` hashes with bcrypt / compares the hash ([auth.service.ts](../backend/src/auth/auth.service.ts)). Unknown emails are checked against a dummy hash so timing does not reveal accounts.
2. Server signs a JWT (`sub`, `role`) with `JWT_SECRET`.
3. React stores it and the axios interceptor sends `Authorization: Bearer` ([api.js](../frontend/src/lib/api.js)).
4. Global `JwtAuthGuard` verifies it on every request and checks the account is still active; `RolesGuard` checks `@Roles()`; services check ownership/enrollment. `@Public()` marks the 10 open routes.
5. On any 401 the frontend clears the token and redirects to `/login?next=…`.

## 5. How does React talk to NestJS?

One axios instance with `baseURL = VITE_API_URL`. Pages call the `useApi` hook for reads (loading, error and data per request) and `api.post/patch` for writes; forms validate with Zod first, then show server errors from the standard error body. CORS on the API allows only the frontend's origin. Sequence diagram: [DIAGRAMS.md § 7](DIAGRAMS.md#7-api-request-flow).

## 6. How does the AI feature work?

- **Recommender:** TF-IDF vector per course; learner profile = weighted average of the courses they took; score = 0.55 content similarity + 0.20 weak track (quiz avg < 70%) + 0.15 next level + 0.10 popularity; max 2 per track; each result carries reasons. Evaluated leave-one-out: right course in top 5 for 64% of learners vs 18% for a popularity baseline (Admin › AI evaluation).
- **Tutor:** Claude answers using the lesson text as context; if there is no key or the call fails, TF-IDF retrieval picks the most relevant sentences from the lesson. Details: [AI.md](AI.md).

## 7. How are errors handled?

- DTO + `ValidationPipe` reject bad input with every rule listed (400).
- Guards throw 401/403; services throw 404/409/400 with clear messages.
- `AllExceptionsFilter` turns everything into one shape `{ statusCode, error, message, path, timestamp }` and maps PostgreSQL errors (unique → 409, FK/check → 400); 500s hide internals.
- Multi-table writes run in transactions, so failures roll back.
- Frontend: `errorMessage()` shows the server's message in toasts and forms; error and empty states on every page; AI failure falls back silently.

## 8. How did you test it?

71 unit tests (grading, levels, TF-IDF, recommender, retrieval, sanitizer, roles and auth guards, error filter), 13 end-to-end tests against real PostgreSQL, 63 Postman requests with 110 assertions covering success and failure cases, and 38 manual test cases. All automated tests run in GitHub Actions on every push before deployment. [TESTING.md](TESTING.md)

## 9. What would you improve?

- Refresh tokens in httpOnly cookies instead of localStorage.
- Email verification and password reset by email.
- Real-time notifications with WebSockets instead of polling.
- Hands-on lab VMs for exercises.
- Evaluate the recommender on real usage data and A/B test the weights.
- Caching (Redis) and a paid always-on instance to remove cold starts.

## Demo script (about 8 minutes)

1. Landing → catalog search and filters (public).
2. Sign in as **student** → dashboard (XP, streak, recommendations with reasons) → open a lesson → ask the tutor → take a quiz → mark complete (animated XP reward; press Ctrl+K anywhere to search).
3. Certificates → open the verify page in a private window (public check).
4. Sign in as **instructor** → Studio → create a course, add a lesson with a code section, build a quiz → submit for review.
5. Sign in as **admin** → review queue → approve → instructor gets a notification; users tab; AI evaluation chart.
6. Show `/api/docs` (Swagger), a Postman run, and a green GitHub Actions run.
7. Show a 403 (student opening `/admin`) to prove role protection.
