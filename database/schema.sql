-- =====================================================================
-- CipherHall v2 - PostgreSQL schema (Supabase compatible, PostgreSQL 15+)
-- Normalized to 3NF. Run with:  npm run db:schema   (from /backend)
-- or paste into the Supabase SQL editor.
-- =====================================================================

-- Reset: drop only CipherHall's own objects (safe on a shared Supabase project)
DROP TABLE IF EXISTS email_codes, tutor_messages, notifications, xp_events, user_achievements, achievements,
  certificates, reviews, attempt_answers, quiz_attempts, lesson_progress, enrollments,
  question_options, questions, quizzes, lesson_sections, lesson_objectives, lessons,
  course_tags, courses, tags, categories, users CASCADE;
DROP TYPE IF EXISTS user_role, course_level, course_status, section_kind, chat_role CASCADE;

-- ---------- Enumerated types ----------
CREATE TYPE user_role     AS ENUM ('STUDENT', 'INSTRUCTOR', 'ADMIN');
CREATE TYPE course_level  AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');
CREATE TYPE course_status AS ENUM ('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'REJECTED');
CREATE TYPE section_kind  AS ENUM ('TEXT', 'CODE');
CREATE TYPE chat_role     AS ENUM ('user', 'assistant');

-- ---------- Shared trigger: keep updated_at current ----------
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================================
-- USERS & ROLES
-- =====================================================================
CREATE TABLE users (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name        varchar(100) NOT NULL CHECK (length(trim(full_name)) >= 2),
  email            varchar(255) NOT NULL,
  password_hash    varchar(100) NOT NULL,
  role             user_role    NOT NULL DEFAULT 'STUDENT',
  bio              varchar(500),
  avatar_url       text,
  is_active        boolean      NOT NULL DEFAULT true,
  -- false only between signing up and entering the emailed code (when email is configured)
  email_verified   boolean      NOT NULL DEFAULT true,
  -- Cached gamification totals (ledger lives in xp_events; see report 9.4)
  xp               integer      NOT NULL DEFAULT 0 CHECK (xp >= 0),
  current_streak   integer      NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak   integer      NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  last_active_date date,
  created_at       timestamptz  NOT NULL DEFAULT now(),
  updated_at       timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT users_email_format CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);
CREATE UNIQUE INDEX users_email_unique ON users (lower(email));
CREATE INDEX users_xp_idx ON users (xp DESC);
CREATE TRIGGER users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =====================================================================
-- CATALOG
-- =====================================================================
CREATE TABLE categories (
  id          serial PRIMARY KEY,
  slug        varchar(60)  NOT NULL UNIQUE,
  name        varchar(80)  NOT NULL UNIQUE,
  description varchar(300),
  icon        varchar(40)  NOT NULL DEFAULT 'shield'
);

CREATE TABLE tags (
  id   serial PRIMARY KEY,
  name varchar(40) NOT NULL UNIQUE
);

CREATE TABLE courses (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          varchar(120)  NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title         varchar(150)  NOT NULL,
  description   text          NOT NULL,
  category_id   integer       NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  instructor_id uuid          NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  level         course_level  NOT NULL DEFAULT 'BEGINNER',
  status        course_status NOT NULL DEFAULT 'DRAFT',
  thumbnail_url text,
  review_note   varchar(500),               -- admin feedback when rejected
  published_at  timestamptz,
  created_at    timestamptz   NOT NULL DEFAULT now(),
  updated_at    timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT published_has_date CHECK (status <> 'PUBLISHED' OR published_at IS NOT NULL)
);
CREATE INDEX courses_category_idx   ON courses (category_id);
CREATE INDEX courses_instructor_idx ON courses (instructor_id);
CREATE INDEX courses_status_idx     ON courses (status);
CREATE TRIGGER courses_updated_at BEFORE UPDATE ON courses FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- M:N  courses <-> tags
CREATE TABLE course_tags (
  course_id uuid    NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  tag_id    integer NOT NULL REFERENCES tags(id)    ON DELETE CASCADE,
  PRIMARY KEY (course_id, tag_id)
);
CREATE INDEX course_tags_tag_idx ON course_tags (tag_id);

-- =====================================================================
-- CONTENT
-- =====================================================================
CREATE TABLE lessons (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id        uuid         NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  position         integer      NOT NULL CHECK (position >= 1),
  title            varchar(200) NOT NULL,
  overview         text         NOT NULL DEFAULT '',
  duration_minutes integer      NOT NULL DEFAULT 30 CHECK (duration_minutes BETWEEN 1 AND 600),
  created_at       timestamptz  NOT NULL DEFAULT now(),
  updated_at       timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT lessons_position_unique UNIQUE (course_id, position) DEFERRABLE INITIALLY DEFERRED
);
CREATE TRIGGER lessons_updated_at BEFORE UPDATE ON lessons FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE lesson_objectives (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid    NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  position  integer NOT NULL CHECK (position >= 1),
  text      varchar(400) NOT NULL,
  UNIQUE (lesson_id, position)
);

CREATE TABLE lesson_sections (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id     uuid         NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  position      integer      NOT NULL CHECK (position >= 1),
  kind          section_kind NOT NULL DEFAULT 'TEXT',
  title         varchar(200) NOT NULL,
  body          text         NOT NULL,           -- sanitized HTML (TEXT) or source code (CODE)
  image_url     text,
  code_language varchar(30),
  UNIQUE (lesson_id, position),
  CONSTRAINT code_needs_language CHECK (kind <> 'CODE' OR code_language IS NOT NULL)
);

-- 1:1 lesson -> quiz
CREATE TABLE quizzes (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id     uuid    NOT NULL UNIQUE REFERENCES lessons(id) ON DELETE CASCADE,
  passing_score integer NOT NULL DEFAULT 70 CHECK (passing_score BETWEEN 1 AND 100)
);

CREATE TABLE questions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id     uuid    NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  position    integer NOT NULL CHECK (position >= 1),
  prompt      text    NOT NULL,
  explanation text    NOT NULL DEFAULT '',
  UNIQUE (quiz_id, position)
);

CREATE TABLE question_options (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid    NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  position    integer NOT NULL CHECK (position >= 1),
  label       text    NOT NULL,
  is_correct  boolean NOT NULL DEFAULT false,
  UNIQUE (question_id, position)
);
-- Business rule enforced by the database: at most one correct option per question
CREATE UNIQUE INDEX one_correct_option ON question_options (question_id) WHERE is_correct;

-- =====================================================================
-- LEARNING ACTIVITY
-- =====================================================================
CREATE TABLE enrollments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  course_id    uuid        NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  enrolled_at  timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  UNIQUE (user_id, course_id),
  CHECK (completed_at IS NULL OR completed_at >= enrolled_at)
);
CREATE INDEX enrollments_course_idx ON enrollments (course_id);

CREATE TABLE lesson_progress (
  user_id      uuid        NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  lesson_id    uuid        NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  completed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id)
);

CREATE TABLE quiz_attempts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  quiz_id    uuid        NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  score      integer     NOT NULL CHECK (score BETWEEN 0 AND 100),
  passed     boolean     NOT NULL,   -- historical fact: passing_score may change later
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX quiz_attempts_user_idx ON quiz_attempts (user_id, created_at DESC);

CREATE TABLE attempt_answers (
  attempt_id         uuid NOT NULL REFERENCES quiz_attempts(id)    ON DELETE CASCADE,
  question_id        uuid NOT NULL REFERENCES questions(id)        ON DELETE CASCADE,
  selected_option_id uuid          REFERENCES question_options(id) ON DELETE SET NULL,
  is_correct         boolean NOT NULL,
  PRIMARY KEY (attempt_id, question_id)
);

CREATE TABLE reviews (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  course_id  uuid        NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  rating     smallint    NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    varchar(1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, course_id)
);
CREATE INDEX reviews_course_idx ON reviews (course_id);

CREATE TABLE certificates (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid        NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  course_id         uuid        NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  verification_code varchar(20) NOT NULL UNIQUE,
  issued_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, course_id)
);

-- =====================================================================
-- GAMIFICATION
-- =====================================================================
CREATE TABLE achievements (
  id          serial PRIMARY KEY,
  code        varchar(40)  NOT NULL UNIQUE,
  title       varchar(80)  NOT NULL,
  description varchar(200) NOT NULL,
  icon        varchar(40)  NOT NULL DEFAULT 'award',
  xp_reward   integer      NOT NULL DEFAULT 0 CHECK (xp_reward >= 0)
);

CREATE TABLE user_achievements (
  user_id        uuid        NOT NULL REFERENCES users(id)        ON DELETE CASCADE,
  achievement_id integer     NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  earned_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, achievement_id)
);

-- Append-only XP ledger (source of truth for users.xp)
CREATE TABLE xp_events (
  id         bigserial PRIMARY KEY,
  user_id    uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount     integer     NOT NULL CHECK (amount <> 0),
  reason     varchar(60) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX xp_events_user_idx ON xp_events (user_id, created_at DESC);

-- =====================================================================
-- NOTIFICATIONS & AI
-- =====================================================================
-- One-time 6-digit codes for email verification and password reset (stored hashed)
CREATE TABLE email_codes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose    varchar(10) NOT NULL CHECK (purpose IN ('VERIFY', 'RESET')),
  code_hash  char(64) NOT NULL,
  attempts   integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, purpose)
);

CREATE TABLE notifications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       varchar(40)  NOT NULL,
  title      varchar(120) NOT NULL,
  message    varchar(500) NOT NULL,
  link       varchar(300),
  is_read    boolean      NOT NULL DEFAULT false,
  created_at timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON notifications (user_id, is_read, created_at DESC);

CREATE TABLE tutor_messages (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  lesson_id  uuid        NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  role       chat_role   NOT NULL,
  content    text        NOT NULL,
  source     varchar(20) NOT NULL DEFAULT 'llm',  -- 'llm' or 'retrieval' (offline fallback)
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tutor_messages_thread_idx ON tutor_messages (user_id, lesson_id, created_at);

-- Supabase: the API talks to Postgres directly with its own auth, so Row Level
-- Security is enabled with no policies. This blocks the public anon key from
-- reading any table through Supabase's auto-generated REST API.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
