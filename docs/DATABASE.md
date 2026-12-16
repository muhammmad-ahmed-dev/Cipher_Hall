# CipherHall: database design

- **DBMS:** PostgreSQL 15+ (Supabase in production, PostgreSQL 17/18 locally and in CI)
- **Schema script:** [database/schema.sql](../database/schema.sql): 22 tables, 5 enum types, 13 secondary indexes, Row Level Security
- **Seed:** [backend/src/database/seed.ts](../backend/src/database/seed.ts) with [database/seed-data/courses.json](../database/seed-data/courses.json)
- **Diagrams:** ERD and schema diagram in [DIAGRAMS.md](DIAGRAMS.md#3-entity-relationship-diagram)

```bash
cd backend
npm run db:schema   # drop and recreate CipherHall's tables (only its own objects)
npm run db:seed     # demo users, 60 courses, ~1,900 lessons, quizzes, realistic history
npm run db:reset    # both
```

## Design decisions

| Decision | Reason |
|---|---|
| UUID primary keys for users, courses, lessons and activity | IDs appear in URLs and API responses; UUIDs cannot be guessed or enumerated (`/courses/1`, `/courses/2`…), and rows can be created without a round-trip for the next sequence value |
| `serial` keys for small lookup tables (categories, tags, achievements) | Short, stable, never exposed as secrets |
| PostgreSQL enum types for role, level, status, section kind | The database itself rejects an invalid value, not only the API |
| Business rules as constraints | One correct option per question (partial unique index), a published course must have `published_at`, code sections need a language, ratings 1–5, scores 0–100. A bug in the API cannot store invalid data |
| `ON DELETE` chosen per relationship | `RESTRICT` where deletion would orphan published content (a course's instructor and category); `CASCADE` for things owned by a parent (lessons of a course, answers of an attempt); `SET NULL` where history must survive an edit (the option a student picked) |
| Deferrable unique `(course_id, position)` on lessons | Lessons can be reordered or renumbered inside one transaction without a temporary clash |
| Append-only `xp_events` ledger | Every XP change is auditable; `users.xp` is a cached total (see [Denormalization](#deliberate-denormalization)) |
| Case-insensitive unique email | `UNIQUE INDEX ON users (lower(email))`: `Alice@x.com` and `alice@x.com` are one account |
| Row Level Security on every table, no policies | The API connects as the database owner and enforces its own rules. RLS with no policies means Supabase's public REST endpoint, reachable with the anon key, returns nothing |

## Table reference

| # | Entity | Purpose | Primary key | Main attributes | Foreign keys |
|---|---|---|---|---|---|
| 1 | `users` | Accounts for all three roles, with cached gamification totals | `id` uuid | full_name, email (unique, case-insensitive), password_hash (bcrypt), role, bio, avatar_url, is_active, xp, current_streak, longest_streak, last_active_date | – |
| 2 | `categories` | Learning tracks (Web Security, Cryptography…) | `id` serial | slug (unique), name (unique), description, icon | – |
| 3 | `tags` | Free-form topic labels | `id` serial | name (unique) | – |
| 4 | `courses` | A course and its review workflow state | `id` uuid | slug (unique), title, description, level, status, thumbnail_url, review_note, published_at | category_id → categories, instructor_id → users |
| 5 | `course_tags` | Course ↔ tag (M:N) | (course_id, tag_id) | – | course_id → courses, tag_id → tags |
| 6 | `lessons` | Ordered lessons of a course | `id` uuid | position (unique per course), title, overview, duration_minutes | course_id → courses |
| 7 | `lesson_objectives` | Learning objectives of a lesson | `id` uuid | position, text | lesson_id → lessons |
| 8 | `lesson_sections` | Content blocks of a lesson | `id` uuid | position, kind (TEXT/CODE), title, body, image_url, code_language | lesson_id → lessons |
| 9 | `quizzes` | At most one quiz per lesson | `id` uuid | lesson_id (unique), passing_score | lesson_id → lessons |
| 10 | `questions` | Questions of a quiz | `id` uuid | position, prompt, explanation | quiz_id → quizzes |
| 11 | `question_options` | Answer choices | `id` uuid | position, label, is_correct (one true per question) | question_id → questions |
| 12 | `enrollments` | Student ↔ course (M:N with data) | `id` uuid | enrolled_at, completed_at; unique (user_id, course_id) | user_id → users, course_id → courses |
| 13 | `lesson_progress` | Which lessons a student completed | (user_id, lesson_id) | completed_at | user_id → users, lesson_id → lessons |
| 14 | `quiz_attempts` | Each graded attempt | `id` uuid | score (0–100), passed, created_at | user_id → users, quiz_id → quizzes |
| 15 | `attempt_answers` | The answer given to each question in an attempt | (attempt_id, question_id) | selected_option_id, is_correct | attempt_id → quiz_attempts, question_id → questions, selected_option_id → question_options |
| 16 | `reviews` | Star rating and comment, one per student per course | `id` uuid | rating (1–5), comment; unique (user_id, course_id) | user_id → users, course_id → courses |
| 17 | `certificates` | Issued on course completion | `id` uuid | verification_code (unique, `CH-XXXX-XXXX`), issued_at; unique (user_id, course_id) | user_id → users, course_id → courses |
| 18 | `achievements` | Badge definitions | `id` serial | code (unique), title, description, icon, xp_reward | – |
| 19 | `user_achievements` | Badges a user has earned | (user_id, achievement_id) | earned_at | user_id → users, achievement_id → achievements |
| 20 | `xp_events` | Append-only XP ledger | `id` bigserial | amount (≠ 0), reason, created_at | user_id → users |
| 21 | `notifications` | In-app notifications | `id` uuid | type, title, message, link, is_read, created_at | user_id → users |
| 22 | `tutor_messages` | AI tutor conversation log | `id` uuid | role (user/assistant), content, source (llm/retrieval), created_at | user_id → users, lesson_id → lessons |

### Relationships and cardinality

| Relationship | Cardinality | Participation |
|---|---|---|
| Instructor teaches courses | 1 : N | Course total (must have an instructor); user partial |
| Category classifies courses | 1 : N | Course total; category partial |
| Course has tags | M : N via `course_tags` | Both partial |
| Course contains lessons | 1 : N | Lesson total; course partial in the DB, at least 1 to submit for review (API rule) |
| Lesson has a quiz | 1 : 0..1 | Quiz total (must belong to a lesson); lesson partial |
| Quiz has questions; question has options | 1 : N | Total on both sides (API requires ≥ 1 question and 2–6 options) |
| Student enrolls in courses | M : N via `enrollments` | Both partial |
| Student completes lessons | M : N via `lesson_progress` | Both partial |
| Student attempts quizzes | 1 : N attempts per (student, quiz) | Attempt total on both |
| Attempt records answers | 1 : N | Answer total; option optional (`SET NULL`) |
| Student reviews course / earns certificate | at most 1 per (student, course) | Both partial |
| User earns achievements | M : N via `user_achievements` | Both partial |

### Indexes

Every primary key and unique constraint has an index. Added for the queries the app runs most:

| Index | Serves |
|---|---|
| `users (lower(email))` unique | Sign-in lookup, duplicate check |
| `users (xp DESC)` | Leaderboard |
| `courses (category_id)`, `(instructor_id)`, `(status)` | Catalog filters, instructor studio, review queue |
| `course_tags (tag_id)` | Courses by tag |
| `enrollments (course_id)` | Enrollment counts, instructor analytics |
| `reviews (course_id)` | Course ratings |
| `quiz_attempts (user_id, created_at DESC)` | A student's recent attempts, weak-area detection |
| `xp_events (user_id, created_at DESC)` | XP history chart |
| `notifications (user_id, is_read, created_at DESC)` | Bell: unread count and latest items |
| `tutor_messages (user_id, lesson_id, created_at)` | Conversation history for one lesson |
| `question_options (question_id) WHERE is_correct` unique | Enforces one correct answer |

## Normalization

The schema is in **third normal form** and every table also satisfies **BCNF**, with one deliberate, documented exception.

### First normal form (1NF)

*Every attribute is atomic and there are no repeating groups.*

The old CipherHall kept each course as one nested JavaScript object inside its HTML page: lessons, objectives, sections, quiz questions and options were all arrays nested inside the course. The migration script ([scripts/migrate-legacy](../scripts/migrate-legacy/extract-courses.mjs)) flattens every repeating group into its own table with a key:

| Repeating group | 1NF table |
|---|---|
| `course.lessons[]` | `lessons (course_id, position)` |
| `lesson.objectives[]` | `lesson_objectives` |
| `lesson.sections[]` | `lesson_sections` |
| `lesson.quiz.questions[].options[]` | `quizzes` → `questions` → `question_options` |
| A course's list of topics | `tags` + `course_tags` (no lists inside a column) |
| A student's completed lessons | `lesson_progress (user_id, lesson_id)`, one row per lesson, not an array |

### Second normal form (2NF)

*1NF, and no non-key attribute depends on only part of a composite key.*

Only four tables have composite primary keys. In each, every non-key attribute depends on the whole key:

| Table | Key | Non-key attributes | Depends on |
|---|---|---|---|
| `course_tags` | (course_id, tag_id) | none | – |
| `lesson_progress` | (user_id, lesson_id) | completed_at | the pair: *when this user finished this lesson* |
| `attempt_answers` | (attempt_id, question_id) | selected_option_id, is_correct | the pair: *the answer to this question in this attempt* |
| `user_achievements` | (user_id, achievement_id) | earned_at | the pair |

The tag's name lives in `tags`, not in `course_tags`, because it depends on `tag_id` alone; that is exactly the partial dependency 2NF removes.

### Third normal form (3NF)

*2NF, and no non-key attribute depends on another non-key attribute (no transitive dependencies).*

| Possible transitive dependency | How the schema avoids it |
|---|---|
| `courses.instructor_id → instructor name, avatar` | Only the FK is stored; name and avatar stay in `users` |
| `courses.category_id → category name, icon` | Only the FK is stored; the rest is in `categories` |
| `enrollments → course title` | Not stored; joined from `courses` |
| `certificates → holder name, course title, instructor` | Not stored; the verify endpoint joins them, so a renamed course shows its current name |
| `question_options.is_correct → attempt_answers.is_correct` | Looks transitive, but it is a historical fact: the correct option may be edited later, and the attempt must keep the grade it was given. Same for `quiz_attempts.passed` vs `quizzes.passing_score` |
| Course rating, enrollment count, lesson count | Computed with aggregates at read time, never stored |

### BCNF

Every determinant is a candidate key. The only non-primary determinants are the unique columns (`users.lower(email)`, `courses.slug`, `categories.slug`/`name`, `tags.name`, `quizzes.lesson_id`, `certificates.verification_code`, `achievements.code`), and each is a candidate key, so BCNF holds.

### Deliberate denormalization

`users.xp`, `users.current_streak`, `users.longest_streak` and `users.last_active_date` can all be derived from `xp_events`, so strictly they are redundant. They are kept because:

- the leaderboard, the header XP chip and every recommendation would otherwise sum the whole ledger on each request;
- they are only ever changed by `GamificationService.reward()`, inside the **same transaction** that inserts the `xp_events` row ([gamification.service.ts](../backend/src/gamification/gamification.service.ts)), so the cache and the ledger cannot disagree;
- `xp_events` stays the source of truth: the cached totals can be rebuilt from it at any time with a `SUM` per user.

## Data integrity in transactions

Operations that touch several tables run in one transaction, so a failure leaves nothing half-written:

| Operation | Tables written together |
|---|---|
| Complete a lesson | `lesson_progress`, `enrollments.completed_at`, `certificates`, `xp_events`, `users`, `user_achievements`, `notifications` |
| Submit a quiz | `quiz_attempts`, `attempt_answers`, `xp_events`, `users`, `user_achievements` |
| Save a lesson | `lessons`, `lesson_objectives`, `lesson_sections` (replaced) |
| Save a quiz | `quizzes`, `questions`, `question_options` (replaced) |
| Delete a lesson | `lessons` delete + renumbering of the remaining positions |

## Seed data

`npm run db:seed` creates a realistic, reproducible data set: the 60 courses of the original CipherHall migrated from its JSON export (about 1,900 lessons with objectives, sections and quizzes), 5 instructors, 1 admin, 33 students with enrollments, lesson progress, quiz attempts, reviews, certificates, XP history and notifications spread over the last 90 days. The history gives the dashboards, analytics and the recommender's offline evaluation real data to work with. The demo accounts are listed in the [README](../README.md#demo-accounts).
