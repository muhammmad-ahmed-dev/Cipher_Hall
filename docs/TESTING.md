# CipherHall: testing

Material for report sections 13, 16 and 17.

## Summary

| Level | Tool | Count | Where | Runs in CI |
|---|---|---|---|---|
| Unit (backend) | Vitest | 84 tests, 12 files | `backend/src/**/*.spec.ts` | Yes |
| Unit (frontend) | Vitest | 27 tests, 3 files | `frontend/src/**/*.test.js` | Yes |
| End-to-end | Vitest + Supertest, real PostgreSQL | 13 tests | `backend/test/app.e2e-spec.ts` | Yes |
| API | Postman / Newman | 63 requests, 110 assertions | `docs/postman/CipherHall.postman_collection.json` | Yes |
| Static analysis | oxlint (both apps) | – | `npm run lint` | Yes |
| Manual UI | Browser, 3 roles, desktop + mobile widths | Table below | – | No |

Commands: `npm test` in both `backend/` and `frontend/` runs the unit suites; `npm run test:e2e` (in `backend/`) runs the end-to-end suite; and with the API running in `NODE_ENV=test`:

```bash
npx newman@6 run ../docs/postman/CipherHall.postman_collection.json --env-var baseUrl=http://localhost:3000/api
```

## Backend unit tests

| File | What it proves |
|---|---|
| `learning/quiz-grader.spec.ts` | Scores, pass/fail at the threshold, unanswered = wrong, unknown option rejected |
| `gamification/levels.spec.ts` | XP → level curve, rank names, progress fraction |
| `ai/engine/tfidf.spec.ts` | Tokenizing, IDF weighting, cosine similarity |
| `ai/engine/recommender.spec.ts` | Content match, weak-area boost, progression, cold start, diversity, reasons; evaluation metrics |
| `ai/engine/retrieval.spec.ts` | Tutor fallback picks the right passage, admits unknown topics, answers summary questions |
| `common/html.spec.ts` | Sanitizer removes `<script>`, event handlers and `javascript:` URLs, keeps safe formatting |
| `common/guards/roles.guard.spec.ts` | Allowed role passes, other roles get 403, routes without `@Roles` open to any signed-in user |
| `common/guards/jwt-auth.guard.spec.ts` | Protected routes require a valid token, public routes do not, disabled accounts are rejected and roles come from the database |
| `common/http-exception.filter.spec.ts` | HTTP exceptions keep their status/messages, database error codes map safely (no SQL leaked) and unexpected errors return a generic 500 |
| `config/env.validation.spec.ts` | Startup refuses missing/non-postgres `DATABASE_URL` or short `JWT_SECRET` and reports every problem at once |
| `courses/course-queries.spec.ts` | Course card database rows map to the API shape (category, instructor, aggregates, review note) |
| `common/pagination.dto.spec.ts` | Page/limit defaults, query-string coercion, validation bounds and `paginate()` total pages |

## Frontend unit tests

| File | What it proves |
|---|---|
| `lib/format.test.js` | Number, duration (including missing duration → `0 min`), date and relative-time formatting; initials; operator IDs; label maps |
| `lib/rewards.test.js` | Reward bus normalizes events, ignores empty results, notifies multiple listeners and stops after unsubscribe |
| `lib/api.test.js` | `errorMessage` fallbacks, `assetUrl` resolution, token storage and axios bearer/401 interceptors |

## Functional test cases

| ID | Feature | Steps | Expected result | Actual | Status |
|---|---|---|---|---|---|
| TC-01 | Register | Register a student with valid data | 201, signed in, lands on dashboard | As expected | Pass |
| TC-02 | Register validation | Submit with missing name and weak password | 400, each rule listed under its field | As expected | Pass |
| TC-03 | Duplicate email | Register an existing email | 409 "account already exists" | As expected | Pass |
| TC-04 | Register as admin | POST role `ADMIN` | 400, role must be STUDENT or INSTRUCTOR | As expected | Pass |
| TC-05 | Valid login | Sign in as each demo account | 200 + JWT, role's home page | As expected | Pass |
| TC-06 | Invalid login | Wrong password | 401 "Invalid email or password" | As expected | Pass |
| TC-07 | Suspended account | Admin suspends user; user calls API | 401 on the next request | As expected | Pass |
| TC-08 | No token | GET `/enrollments/me` without token | 401 | As expected | Pass |
| TC-09 | Forged token | Token signed with another secret | 401 "Invalid or expired token" | As expected | Pass |
| TC-10 | Wrong role | Student calls admin route | 403 | As expected | Pass |
| TC-11 | Frontend route guard | Student opens `/admin` | 403 page; signed-out user redirected to `/login?next=` | As expected | Pass |
| TC-12 | Invalid ID | `GET /courses/not-a-uuid/reviews` | 400 "uuid is expected" | As expected | Pass |
| TC-13 | Catalog search | Search "network", filter level | Matching published courses only | As expected | Pass |
| TC-14 | Enroll | Student enrolls in a published course | 201, course on dashboard | As expected | Pass |
| TC-15 | Enroll twice | Enroll again | 409 | As expected | Pass |
| TC-16 | Lesson access | Open a lesson without enrolling | 403 with Enroll button | As expected | Pass |
| TC-17 | Complete lesson | Mark complete | Progress rises, XP awarded once | As expected | Pass |
| TC-18 | Quiz grading | Submit answers | Server score, per-question feedback | As expected | Pass |
| TC-19 | Answer key hidden | Student GETs quiz | No `isCorrect` / explanations in response | As expected | Pass |
| TC-20 | Certificate | Complete every lesson | Certificate code issued, notification sent | As expected | Pass |
| TC-21 | Verify certificate | `/verify/<code>`; then a fake code | Details shown; "No certificate matches" | As expected | Pass |
| TC-22 | Create course | Instructor creates course | 201 DRAFT, unique slug | As expected | Pass |
| TC-23 | Not owner | Instructor edits another's course | 403 | As expected | Pass |
| TC-24 | Lesson XSS | Save section with `<img onerror>` | Handler stripped on save | As expected | Pass |
| TC-25 | Invalid section kind | Save section kind `IMAGE` | 400 "must be TEXT, CODE" | As expected | Pass |
| TC-26 | Submit empty course | Submit with no lessons | 400; button disabled in UI | As expected | Pass |
| TC-27 | Reject without note | Admin rejects with empty note | 400 note required | As expected | Pass |
| TC-28 | Approve | Admin approves pending course | PUBLISHED, instructor notified | As expected | Pass |
| TC-29 | Delete with students | Instructor deletes enrolled course | 409, admin only | As expected | Pass |
| TC-30 | Admin self-change | Admin changes own role | 400 | As expected | Pass |
| TC-31 | Avatar upload | PNG under 2 MB; then text file as PNG | 201; 400 "Only PNG, JPEG, WEBP or GIF" | As expected | Pass |
| TC-32 | Change password | Wrong current, then correct | 400; 200 and new password works | As expected | Pass |
| TC-33 | Recommendations | Student opens dashboard | Ranked courses with reasons | As expected | Pass |
| TC-34 | Tutor offline | No API key, ask about the lesson | Answer from lesson text, labelled offline | As expected | Pass |
| TC-35 | Tutor summary | "What is the main idea of this lesson?" | Overview + objectives | As expected | Pass |
| TC-36 | Rate limit | 11 logins in a minute (production mode) | 429 | As expected | Pass |
| TC-37 | Notifications | Click a notification | Opens a real page (no 404) | As expected | Pass |
| TC-38 | Responsive | Pages at 375 px and 1024 px | No horizontal scroll, drawer nav on mobile | As expected | Pass |
| TC-39 | Command palette | Ctrl+K, type "xss", Enter | Matching courses listed; Enter opens the first | As expected | Pass |
| TC-40 | Keyboard quiz | Answer with keys 1–4, Enter to move, submit | Each key selects; score dial shows the server's score | As expected | Pass |
| TC-41 | Lesson to lesson | Click Next lesson | New lesson cross-fades in; no blank loading screen | As expected | Pass |
| TC-42 | Sign out | Sign out on a protected page | Lands on the home page (no redirect loop) | As expected | Pass |
| TC-43 | Deep-link sign-in | Open a course signed out, sign in | Returns to that course | As expected | Pass |
| TC-44 | Dialog keyboard | Open the delete dialog, press Escape | Dialog closes; nothing deleted | As expected | Pass |
| TC-45 | Reward display | Reward event with XP, a badge and a level change | XP chip, badge card and level-up screen, cards above the overlay | As expected | Pass |

## API testing (Postman)

The collection runs in order and chains tokens and IDs through collection variables. Folders: Health, Auth, Catalog, Instructor, Admin, Learning, Certificates, AI, Notifications and profile. It covers each case the guidelines list: valid and invalid login, missing field, unauthorized, forbidden, invalid ID, not found, conflict, and full create/read/update/delete on courses, lessons and quizzes. Each request asserts its status; each error also asserts the standard error body.

**Evidence for the report:** run the collection in the Postman Collection Runner and screenshot the summary and one success and one failure request (e.g. *Login – valid* and *Login – wrong password*). In CI, the Newman output is in the backend job log.

## Validation and security testing

| Check | Result |
|---|---|
| Unknown body fields | 400 "property x should not exist" (whitelist) |
| Wrong types / ranges | 400 with each failing rule |
| SQL injection in search (`' OR 1=1 --`) | Treated as text: parameterised queries, empty result |
| Stored XSS in lesson HTML | Stripped on the server, sanitized again in the browser |
| Upload disguised file | Content sniffed; non-image rejected |
| Supabase anon key | RLS on all tables, no data returned |

## Performance

Measured on 10 Dec 2026 against the API and PostgreSQL on the same laptop, via `127.0.0.1` (on Windows, `localhost` adds a ~2 s IPv6 fallback per request in some clients). 20 timed requests per endpoint after one warm-up (8 for the evaluation and tutor):

| Request | Median | p95 |
|---|---|---|
| Health check (database round trip) | 3 ms | 4 ms |
| Leaderboard | 5 ms | 5 ms |
| Student enrollments | 9 ms | 10 ms |
| Lesson with sections and outline | 9 ms | 35 ms |
| Tutor answer, retrieval mode | 10 ms | 12 ms |
| AI recommendations (model cached) | 14 ms | 16 ms |
| Course detail with lessons | 14 ms | 15 ms |
| Catalog page (12 courses, aggregates) | 16 ms | 16 ms |
| Full recommender evaluation (33 learners) | 97 ms | 127 ms |

Frontend build (Vite 8): React is in its own chunk (257.9 kB, 81.9 kB gzip), as are Framer Motion (180.3 kB, 62.8 kB gzip) and the charts (453.2 kB, 127.9 kB gzip). The app’s main chunk is 62.4 kB (19.9 kB gzip) and the lesson player 59.0 kB. No chunk is over Vite’s 500 kB warning limit.

## Usability

Checked with the three demo roles: keyboard-only navigation (skip link, visible focus, dialogs trap focus), labels on every input, errors announced with `role="alert"`, reduced-motion respected, every chart has a table view, and layouts checked at phone, tablet and desktop widths.
