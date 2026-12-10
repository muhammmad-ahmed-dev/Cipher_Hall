# CipherHall: system diagrams

The nine diagrams the guidelines require (§23), written in Mermaid so they stay in step with the code. GitHub renders them on this page. To export a PNG or SVG for the report, paste a block into <https://mermaid.live> and use *Actions → PNG/SVG*.

1. [System architecture](#1-system-architecture)
2. [Use case diagram](#2-use-case-diagram)
3. [Entity relationship diagram](#3-entity-relationship-diagram)
4. [Data flow diagrams](#4-data-flow-diagrams)
5. [Database schema](#5-database-schema)
6. [Frontend navigation and components](#6-frontend-navigation-and-components)
7. [API request flow](#7-api-request-flow)
8. [AI feature flow](#8-ai-feature-flow)
9. [Deployment and CI/CD](#9-deployment-and-cicd)

---

## 1. System architecture

Three tiers: a React single-page app, a NestJS REST API, and PostgreSQL. All business rules, authentication and authorization live in the API; the browser never talks to the database.

```mermaid
flowchart TB
  subgraph Client["Client tier: Vercel CDN"]
    SPA["React 19 SPA<br/>React Router, Context API,<br/>react-hook-form + Zod, Recharts"]
  end

  subgraph API["Application tier: Render web service"]
    direction TB
    MW["Middleware<br/>helmet, CORS, request logger"]
    GD["Global guards<br/>Throttler, JWT auth, Roles"]
    PP["ValidationPipe + DTOs"]
    CT["Controllers<br/>(11 feature modules)"]
    SV["Services<br/>business rules, transactions"]
    AI["AI engine<br/>TF-IDF recommender,<br/>tutor + retrieval fallback"]
    EF["Exception filter<br/>one JSON error shape"]
    MW --> GD --> PP --> CT --> SV
    SV --> AI
    CT -.errors.-> EF
  end

  subgraph Data["Data tier: Supabase"]
    PG[("PostgreSQL<br/>22 tables, RLS on")]
    ST[("Storage bucket<br/>avatars, covers")]
  end

  LLM["Anthropic Claude API<br/>(optional)"]

  SPA -- "HTTPS REST, JSON<br/>Authorization: Bearer JWT" --> MW
  SV -- "SQL over TLS<br/>(session pooler)" --> PG
  SV -- "upload / public URL" --> ST
  AI -- "Messages API" --> LLM
  SPA -. "images" .-> ST
```

| Concern | How it is handled |
|---|---|
| Authentication | `POST /api/auth/login` returns a signed JWT; the SPA stores it and sends it on every request |
| Authorization | Global `JwtAuthGuard` + `RolesGuard`; ownership checks in services |
| External API | Anthropic Claude for the tutor (falls back to local retrieval) |
| File storage | Supabase Storage in production, local disk in development |
| Notifications | Written to the `notifications` table in the same transaction as the event; polled by the header bell |
| CI/CD | GitHub Actions tests every push; a Render deploy hook ships `main` |

---

## 2. Use case diagram

Mermaid has no UML use-case type, so actors are labelled nodes on the left and use cases are stadium shapes; the system boundary is everything right of the actors except the Claude API. Generalisation: Student, Instructor and Admin all inherit the Visitor use cases, and Instructor and Admin can also manage their profile (UC-12). Draw it in a UML tool (draw.io, StarUML) for the report if the examiner expects stick figures; the actors, use cases and links are the same.

```mermaid
flowchart LR
  V(["Actor: Visitor"])
  S(["Actor: Student"])
  I(["Actor: Instructor"])
  A(["Actor: Admin"])

  UC1(["UC-01 Register / sign in"])
  UC2(["UC-02 Browse and search catalog"])
  UC3(["UC-03 Verify a certificate"])
  UC4(["UC-04 View leaderboard"])
  UC5(["UC-05 Enroll in a course"])
  UC6(["UC-06 Study a lesson"])
  UC7(["UC-07 Take a quiz"])
  UC8(["UC-08 Ask the AI tutor"])
  UC9(["UC-09 Get AI recommendations"])
  UC10(["UC-10 Review a course"])
  UC12(["UC-12 Manage profile"])
  UC13(["UC-13 Create and edit course"])
  UC14(["UC-14 Author lessons and quizzes"])
  UC15(["UC-15 Submit course for review"])
  UC16(["UC-16 View course analytics"])
  UC17(["UC-17 Approve or reject course"])
  UC18(["UC-18 Manage users and roles"])
  UC19(["UC-19 View platform analytics"])
  UC20(["UC-20 Evaluate recommender"])
  UC11(["UC-11 Earn certificate, XP, badges"])
  C(["External: Claude API"])

  V --- UC1 & UC2 & UC3 & UC4
  S --- UC5 & UC6 & UC7 & UC8 & UC9 & UC10 & UC12
  I --- UC12 & UC13 & UC14 & UC15 & UC16
  A --- UC13 & UC17 & UC18 & UC19 & UC20
  UC6 -. "include" .-> UC11
  UC7 -. "include" .-> UC11
  UC8 --- C
```

Detailed use case descriptions (preconditions, main and alternative flows, postconditions) are in [REQUIREMENTS.md](REQUIREMENTS.md#use-cases).

---

## 3. Entity relationship diagram

Generated from [database/schema.sql](../database/schema.sql). Crow's-foot notation shows both **cardinality** and **participation**: `||` exactly one (mandatory), `o|` zero or one (optional), `|{` one or more, `o{` zero or more.

```mermaid
erDiagram
  USERS ||--o{ COURSES : "teaches"
  CATEGORIES ||--o{ COURSES : "classifies"
  COURSES ||--o{ COURSE_TAGS : "is tagged"
  TAGS ||--o{ COURSE_TAGS : "labels"
  COURSES ||--o{ LESSONS : "contains"
  LESSONS ||--o{ LESSON_OBJECTIVES : "states"
  LESSONS ||--o{ LESSON_SECTIONS : "is made of"
  LESSONS ||--o| QUIZZES : "is assessed by"
  QUIZZES ||--|{ QUESTIONS : "asks"
  QUESTIONS ||--|{ QUESTION_OPTIONS : "offers"
  USERS ||--o{ ENROLLMENTS : "enrolls"
  COURSES ||--o{ ENROLLMENTS : "has"
  USERS ||--o{ LESSON_PROGRESS : "completes"
  LESSONS ||--o{ LESSON_PROGRESS : "completed in"
  USERS ||--o{ QUIZ_ATTEMPTS : "makes"
  QUIZZES ||--o{ QUIZ_ATTEMPTS : "receives"
  QUIZ_ATTEMPTS ||--|{ ATTEMPT_ANSWERS : "records"
  QUESTIONS ||--o{ ATTEMPT_ANSWERS : "answered in"
  QUESTION_OPTIONS |o--o{ ATTEMPT_ANSWERS : "selected in"
  USERS ||--o{ REVIEWS : "writes"
  COURSES ||--o{ REVIEWS : "receives"
  USERS ||--o{ CERTIFICATES : "earns"
  COURSES ||--o{ CERTIFICATES : "awards"
  USERS ||--o{ USER_ACHIEVEMENTS : "unlocks"
  ACHIEVEMENTS ||--o{ USER_ACHIEVEMENTS : "unlocked as"
  USERS ||--o{ XP_EVENTS : "gains"
  USERS ||--o{ NOTIFICATIONS : "receives"
  USERS ||--o{ TUTOR_MESSAGES : "asks"
  LESSONS ||--o{ TUTOR_MESSAGES : "is discussed in"

  USERS {
    uuid id PK
    varchar full_name
    varchar email UK "case-insensitive unique"
    varchar password_hash "bcrypt"
    user_role role "STUDENT, INSTRUCTOR, ADMIN"
    varchar bio
    text avatar_url
    boolean is_active
    int xp "cached total of xp_events"
    int current_streak
    int longest_streak
    date last_active_date
    timestamptz created_at
    timestamptz updated_at
  }
  CATEGORIES {
    serial id PK
    varchar slug UK
    varchar name UK
    varchar icon
    varchar description
  }
  TAGS {
    serial id PK
    varchar name UK
  }
  COURSES {
    uuid id PK
    varchar slug UK
    varchar title
    text description
    int category_id FK
    uuid instructor_id FK
    course_level level
    course_status status "DRAFT, PENDING_REVIEW, PUBLISHED, REJECTED"
    text thumbnail_url
    varchar review_note
    timestamptz published_at
    timestamptz created_at
    timestamptz updated_at
  }
  COURSE_TAGS {
    uuid course_id PK,FK
    int tag_id PK,FK
  }
  LESSONS {
    uuid id PK
    uuid course_id FK
    int position "unique per course"
    varchar title
    text overview
    int duration_minutes
    timestamptz created_at
    timestamptz updated_at
  }
  LESSON_OBJECTIVES {
    uuid id PK
    uuid lesson_id FK
    int position
    varchar text
  }
  LESSON_SECTIONS {
    uuid id PK
    uuid lesson_id FK
    int position
    section_kind kind "TEXT or CODE"
    varchar title
    text body "sanitized HTML or code"
    text image_url
    varchar code_language
  }
  QUIZZES {
    uuid id PK
    uuid lesson_id FK,UK "one quiz per lesson"
    int passing_score
  }
  QUESTIONS {
    uuid id PK
    uuid quiz_id FK
    int position
    text prompt
    text explanation
  }
  QUESTION_OPTIONS {
    uuid id PK
    uuid question_id FK
    int position
    text label
    boolean is_correct "one true per question"
  }
  ENROLLMENTS {
    uuid id PK
    uuid user_id FK
    uuid course_id FK
    timestamptz enrolled_at
    timestamptz completed_at
  }
  LESSON_PROGRESS {
    uuid user_id PK,FK
    uuid lesson_id PK,FK
    timestamptz completed_at
  }
  QUIZ_ATTEMPTS {
    uuid id PK
    uuid user_id FK
    uuid quiz_id FK
    int score
    boolean passed
    timestamptz created_at
  }
  ATTEMPT_ANSWERS {
    uuid attempt_id PK,FK
    uuid question_id PK,FK
    uuid selected_option_id FK
    boolean is_correct
  }
  REVIEWS {
    uuid id PK
    uuid user_id FK
    uuid course_id FK
    smallint rating "1 to 5"
    varchar comment
    timestamptz created_at
  }
  CERTIFICATES {
    uuid id PK
    uuid user_id FK
    uuid course_id FK
    varchar verification_code UK
    timestamptz issued_at
  }
  ACHIEVEMENTS {
    serial id PK
    varchar code UK
    varchar title
    varchar description
    varchar icon
    int xp_reward
  }
  USER_ACHIEVEMENTS {
    uuid user_id PK,FK
    int achievement_id PK,FK
    timestamptz earned_at
  }
  XP_EVENTS {
    bigserial id PK
    uuid user_id FK
    int amount
    varchar reason
    timestamptz created_at
  }
  NOTIFICATIONS {
    uuid id PK
    uuid user_id FK
    varchar type
    varchar title
    varchar message
    varchar link
    boolean is_read
    timestamptz created_at
  }
  TUTOR_MESSAGES {
    uuid id PK
    uuid user_id FK
    uuid lesson_id FK
    chat_role role "user or assistant"
    text content
    varchar source "llm or retrieval"
    timestamptz created_at
  }
```

Participation notes the diagram cannot show on its own:

- A course must have a category and an instructor (total participation, `NOT NULL` FK); a category or user may have no courses (partial).
- `QUIZZES ||--|{ QUESTIONS` and `QUESTIONS ||--|{ QUESTION_OPTIONS` are mandatory by business rule: the API refuses a quiz with no questions or a question with fewer than 2 options (`QuizDto`), and a partial unique index allows only one correct option.
- `ATTEMPT_ANSWERS.selected_option_id` is optional (`ON DELETE SET NULL`) so an attempt survives an option being edited away.
- Unique pairs make these many-to-many links at most once per pair: one enrollment, one review and one certificate per (user, course).

---

## 4. Data flow diagrams

### Context diagram (level 0)

```mermaid
flowchart LR
  ST["Student"]
  IN["Instructor"]
  AD["Admin"]
  VI["Visitor / employer"]
  CL["Claude API"]
  SB["Supabase Storage"]
  P(("0<br/>CipherHall<br/>system"))

  ST -- "credentials, enrollments, lesson completions,<br/>quiz answers, tutor questions, reviews" --> P
  P -- "courses, lessons, scores, XP, badges,<br/>certificates, recommendations, tutor answers" --> ST
  IN -- "course details, lessons, quizzes, cover images" --> P
  P -- "review outcome, course analytics, notifications" --> IN
  AD -- "review decisions, role and status changes" --> P
  P -- "pending courses, platform analytics, model metrics" --> AD
  VI -- "certificate code" --> P
  P -- "certificate validity" --> VI
  P -- "lesson context + question" --> CL
  CL -- "answer text" --> P
  P -- "image files" --> SB
  SB -- "public URL" --> P
```

### Level 1 diagram

Level 1 decomposes process 0 into seven processes. It is drawn in two parts so it stays readable; together they show every process, data store and flow. Data stores D1–D6 are shared between the parts.

**Part A: accounts, authoring and administration (processes 1, 2, 3, 7)**

```mermaid
flowchart LR
  U["Any user"]
  IN["Instructor"]
  AD["Admin"]

  P1(("1.0<br/>Authenticate"))
  P2(("2.0<br/>Manage courses<br/>and content"))
  P3(("3.0<br/>Review and<br/>publish"))
  P7(("7.0<br/>Analytics and<br/>notifications"))

  D1[("D1 Users")]
  D2[("D2 Courses, lessons, quizzes")]
  D5[("D5 Notifications")]

  U -- "email, password" --> P1
  P1 -- "look up, verify hash" --> D1
  P1 -- "JWT" --> U
  IN -- "course, lessons, quiz, cover" --> P2
  P2 -- "insert / update" --> D2
  P2 -- "submitted course" --> P3
  AD -- "approve / reject + note" --> P3
  P3 -- "status, published_at, note" --> D2
  P3 -- "outcome message" --> D5
  AD -- "role or status change" --> P7
  P7 -- "updated role, is_active" --> D1
  D5 -- "unread items" --> P7
  D2 -- "course stats" --> P7
  P7 -- "bell, course analytics" --> IN
  P7 -- "platform analytics" --> AD
```

**Part B: learning, gamification and AI (processes 4, 5, 6)**

```mermaid
flowchart LR
  ST["Student"]
  CL["Claude API"]

  P4(("4.0<br/>Learn and<br/>assess"))
  P5(("5.0<br/>Gamify and<br/>certify"))
  P6(("6.0<br/>AI recommend<br/>and tutor"))

  D1[("D1 Users")]
  D2[("D2 Courses, lessons, quizzes")]
  D3[("D3 Enrollments, progress, attempts")]
  D4[("D4 XP events, achievements, certificates")]
  D5[("D5 Notifications")]
  D6[("D6 Tutor messages")]

  ST -- "enroll, complete lesson, quiz answers" --> P4
  D2 -- "lesson content, answer key" --> P4
  P4 -- "progress, attempt, answers" --> D3
  P4 -- "graded result, progress" --> ST
  P4 -- "completion, score" --> P5
  P5 -- "xp event, badge, certificate" --> D4
  P5 -- "cached XP, streak" --> D1
  P5 -- "level up, badge, certificate" --> D5
  P5 -- "XP, level, certificate code" --> ST
  ST -- "question" --> P6
  D2 -- "course and lesson text" --> P6
  D3 -- "history, quiz scores" --> P6
  P6 -- "lesson context + question" --> CL
  CL -- "answer" --> P6
  P6 -- "question and answer" --> D6
  P6 -- "ranked courses + reasons, answer" --> ST
```

---

## 5. Database schema

The physical view: tables grouped by domain, foreign keys labelled with their delete rule. Column-level detail is in the ERD above and in [DATABASE.md](DATABASE.md#table-reference).

```mermaid
flowchart LR
  subgraph Identity
    users["users<br/>PK id uuid<br/>UK lower(email)<br/>IDX xp DESC"]
  end

  subgraph Catalog["Catalog and content"]
    categories["categories<br/>PK id serial"]
    tags["tags<br/>PK id serial"]
    courses["courses<br/>PK id · UK slug<br/>IDX category, instructor, status"]
    course_tags["course_tags<br/>PK (course_id, tag_id)"]
    lessons["lessons<br/>PK id<br/>UK (course_id, position) deferrable"]
    lesson_objectives["lesson_objectives"]
    lesson_sections["lesson_sections<br/>CHECK code needs language"]
    quizzes["quizzes<br/>UK lesson_id"]
    questions["questions"]
    question_options["question_options<br/>partial UK one correct"]
  end

  subgraph Learning["Learning records"]
    enrollments["enrollments<br/>UK (user_id, course_id)"]
    lesson_progress["lesson_progress<br/>PK (user_id, lesson_id)"]
    quiz_attempts["quiz_attempts<br/>IDX (user_id, created_at)"]
    attempt_answers["attempt_answers<br/>PK (attempt_id, question_id)"]
    reviews["reviews<br/>UK (user_id, course_id)"]
    certificates["certificates<br/>UK verification_code"]
  end

  subgraph Engagement["Gamification, notifications, AI"]
    achievements["achievements<br/>UK code"]
    user_achievements["user_achievements"]
    xp_events["xp_events<br/>append-only ledger"]
    notifications["notifications<br/>IDX (user_id, is_read, created_at)"]
    tutor_messages["tutor_messages<br/>IDX (user_id, lesson_id, created_at)"]
  end

  courses -- "category_id RESTRICT" --> categories
  courses -- "instructor_id RESTRICT" --> users
  course_tags -- "CASCADE" --> courses
  course_tags -- "CASCADE" --> tags
  lessons -- "CASCADE" --> courses
  lesson_objectives -- "CASCADE" --> lessons
  lesson_sections -- "CASCADE" --> lessons
  quizzes -- "CASCADE" --> lessons
  questions -- "CASCADE" --> quizzes
  question_options -- "CASCADE" --> questions
  enrollments -- "CASCADE" --> users
  enrollments -- "CASCADE" --> courses
  lesson_progress -- "CASCADE" --> lessons
  quiz_attempts -- "CASCADE" --> quizzes
  attempt_answers -- "CASCADE" --> quiz_attempts
  attempt_answers -- "SET NULL" --> question_options
  reviews -- "CASCADE" --> courses
  certificates -- "CASCADE" --> courses
  user_achievements -- "CASCADE" --> achievements
  xp_events -- "CASCADE" --> users
  notifications -- "CASCADE" --> users
  tutor_messages -- "CASCADE" --> lessons
```

`RESTRICT` on a course's instructor and category stops a delete that would orphan published content; everything that belongs to a course or a user goes with it (`CASCADE`). Edges from the learning and engagement tables to `users` are all `CASCADE` and are drawn only once (on `enrollments` and `xp_events`) to keep the picture readable.

---

## 6. Frontend navigation and components

### Navigation and route guards

```mermaid
flowchart TB
  L["/ Landing"]
  subgraph Public
    C["/courses Catalog"]
    CD["/courses/:slug Course detail"]
    LB["/leaderboard"]
    VF["/verify/:code Certificate check"]
  end
  subgraph Guest["GuestOnly (signed-out)"]
    LI["/login"]
    RG["/register"]
  end
  subgraph Auth["ProtectedRoute (any signed-in user)"]
    DB["/dashboard"]
    LP["/learn/:lessonId Lesson player<br/>+ quiz + AI tutor drawer"]
    CE["/certificates"]
    PR["/profile"]
  end
  subgraph Staff["ProtectedRoute roles = INSTRUCTOR, ADMIN"]
    SD["/studio?tab=courses|analytics"]
    NE["/studio/courses/new"]
    ED["/studio/courses/:slug?tab=details|lessons"]
  end
  subgraph Admin["ProtectedRoute roles = ADMIN"]
    AC["/admin?tab=overview|reviews|users|ai"]
  end
  NF["* 404 page"]
  FB["403 page (wrong role)"]

  L --> C --> CD -- "enroll" --> LP
  L --> LI & RG
  LI -- "landingPath(role, ?next)" --> DB & SD & AC
  DB --> LP & CE & CD
  CE --> VF
  SD --> NE --> ED
  ED -- "preview" --> CD
  Staff -. "student" .-> FB
  Admin -. "non-admin" .-> FB
  Auth -. "signed out: /login?next=…" .-> LI
```

### Component tree

```mermaid
flowchart TB
  main["main.jsx<br/>BrowserRouter · lazy routes · MotionConfig (reduced motion)"] --> AP["AuthProvider (Context)<br/>user, login, logout, refresh"]
  AP --> CP["CommandPaletteProvider (Context)<br/>Ctrl+K search over pages and courses"]
  CP --> LY["Layout<br/>header, side nav, mobile drawer, XP chip,<br/>notification bell, animated route outlet, footer"]
  LY --> RL["RewardLayer<br/>XP chip, badge cards, level-up screen"]
  LY --> G["ProtectedRoute / GuestOnly<br/>(useIsPresent: no redirect while a page exits)"]
  G --> Pages

  subgraph Pages
    direction LR
    PCat["Catalog"] --> CC["CourseCard"]
    PDet["CourseDetail"] --> MM["MissionMap"]
    PDet --> CC
    PLes["LessonPlayer"] --> QP["QuizPanel<br/>one question at a time, keyboard"]
    PLes --> TD["TutorDrawer"]
    PLes --> MM
    PDash["Dashboard"] --> CH["charts: TrendChart,<br/>BarList, GroupedBars"]
    PDash --> CC
    PStu["Studio / CourseEditor"] --> CH
    PAdm["Admin"] --> CH
  end

  subgraph Shared["Shared building blocks"]
    UI["ui.jsx: Button, Field, Modal, Tabs, Badge,<br/>StatusBadge, Ring, ProgressBar, AnimatedNumber, EmptyState"]
    BR["brand.jsx: Logo, CipherText"]
    HK["hooks.js: useApi, useDocumentTitle"]
    RW["rewards.js: announceRewards event bus"]
    AX["api.js: axios + JWT interceptors"]
  end
  Pages -.uses.-> UI & HK & BR
  PLes -. "lesson and quiz results" .-> RW
  RW -.-> RL
  HK --> AX
```

---

## 7. API request flow

How one authenticated request, here *a student completes a lesson*, travels through the stack, including the failure paths.

```mermaid
sequenceDiagram
  autonumber
  actor U as Student
  participant R as React (LessonPlayer)
  participant X as axios interceptor
  participant N as NestJS pipeline
  participant C as LearningController
  participant S as LearningService
  participant G as GamificationService
  participant DB as PostgreSQL

  U->>R: Click "Mark complete"
  R->>X: api.post('/lessons/:id/complete')
  X->>N: POST /api/lessons/:id/complete<br/>Authorization: Bearer JWT
  Note over N: RequestLoggerMiddleware → ThrottlerGuard<br/>→ JwtAuthGuard (verify token, user active?)<br/>→ RolesGuard (@Roles STUDENT)<br/>→ ParseUUIDPipe on :id
  alt token missing, invalid or account suspended
    N-->>X: 401 { statusCode, error, message, path, timestamp }
    X-->>R: clear token, redirect /login?next=…
  else wrong role
    N-->>R: 403 Forbidden
  else passes
    N->>C: complete(user, id)
    C->>S: completeLesson(user, id)
    S->>DB: is the user enrolled in this lesson's course?
    alt not enrolled
      S-->>R: 403 "Enroll in this course to track progress"
    else enrolled
      S->>DB: BEGIN
      S->>DB: INSERT lesson_progress ON CONFLICT DO NOTHING
      S->>DB: count done / total lessons
      opt last lesson
        S->>DB: UPDATE enrollments SET completed_at
        S->>DB: INSERT certificates (unique code)
      end
      S->>G: reward(xp, em)
      G->>DB: INSERT xp_events, UPDATE users.xp + streak
      G->>DB: INSERT user_achievements, notifications (if earned)
      S->>DB: COMMIT
      S-->>C: progress, xp, level, new badges, certificate code
      C-->>R: 200 JSON
      R-->>U: progress bar, XP toast, level-up / certificate dialog
    end
  end
```

The same chain applies to every endpoint. Any exception thrown anywhere in it is turned into the standard error body by `AllExceptionsFilter`, which also maps PostgreSQL errors: unique violation → 409, foreign key or check violation → 400.

---

## 8. AI feature flow

### Course recommender

```mermaid
flowchart TB
  A["Dashboard loads<br/>GET /api/ai/recommendations"] --> B["RecommendationService"]
  B --> M{"model cached<br/>and < 5 min old?"}
  M -- "no" --> F["Load published courses:<br/>title, description, tags, lesson titles,<br/>ratings, enrollment counts"]
  F --> T["Fit TF-IDF index<br/>(tokenize, stop words, idf)"]
  T --> M2["Cache model"]
  M -- "yes" --> H
  M2 --> H["Load learner history:<br/>enrollments + progress, ratings,<br/>quiz average per category"]
  H --> CS{"any history?"}
  CS -- "no" --> CO["Cold start:<br/>popularity + beginner-friendly"]
  CS -- "yes" --> P["Learner profile =<br/>weighted centroid of enrolled<br/>course vectors"]
  P --> SC["Score every unseen course<br/>0.55 content cosine<br/>+ 0.20 weak-area boost (quiz avg < 70%)<br/>+ 0.15 level progression<br/>+ 0.10 popularity (Bayesian rating)"]
  SC --> DV["Diversify: max 2 per category"]
  CO --> DV
  DV --> R["Top-k with reasons<br/>and component scores"]
  R --> UI["Dashboard cards:<br/>'Because you liked…', 'Builds on your weak area…'"]

  subgraph Eval["Offline evaluation (Admin › AI evaluation)"]
    E1["For each student with ≥ 3 enrollments:<br/>hide the newest"] --> E2["Recommend from the rest"]
    E2 --> E3["HitRate@k, Precision@k, MRR,<br/>catalog coverage"]
    E3 --> E4["Compare with popularity baseline"]
  end
```

### AI tutor

```mermaid
sequenceDiagram
  autonumber
  actor U as Student
  participant D as TutorDrawer (React)
  participant T as TutorService
  participant DB as PostgreSQL
  participant CL as Claude API
  participant RT as Retrieval engine

  U->>D: Ask "What is a salted hash?"
  D->>T: POST /api/ai/tutor/:lessonId { question }
  T->>DB: enrolled, instructor or admin? load lesson text
  alt ANTHROPIC_API_KEY set
    T->>DB: last 10 exchanges for this lesson
    T->>CL: system prompt = lesson text + rules,<br/>messages = history + question
    alt answer returned
      CL-->>T: answer
    else error, timeout, rate limit or refusal
      CL-->>T: failure (logged)
      T->>RT: fall back
    end
  else no key
    T->>RT: TF-IDF rank sections,<br/>pick best sentences
  end
  RT-->>T: extractive answer + section titles
  T->>DB: INSERT tutor_messages (question, answer, source)
  T-->>D: { answer, source: llm|retrieval, sources, latencyMs }
  D-->>U: answer with source badge
```

---

## 9. Deployment and CI/CD

```mermaid
flowchart LR
  Dev["Developer<br/>feature branch"] -- "push / PR" --> GH["GitHub repo"]

  subgraph CI["GitHub Actions: ci.yml"]
    direction TB
    subgraph BE["backend job (Postgres 17 service)"]
      b1["npm ci"] --> b2["lint (oxlint)"] --> b3["unit tests (Vitest)"] --> b4["build"] --> b5["schema + seed"] --> b6["e2e tests"] --> b7["start API"] --> b8["Newman: Postman collection"]
    end
    subgraph FE["frontend job"]
      f1["npm ci"] --> f2["lint"] --> f3["vite build"]
    end
    DP["deploy job<br/>(main only, needs both)"]
    BE --> DP
    FE --> DP
  end

  GH --> CI
  DP -- "POST deploy hook" --> RD["Render<br/>NestJS API<br/>health check /api/health"]
  GH -- "Git integration" --> VC["Vercel<br/>React build, CDN,<br/>SPA rewrite, security headers"]

  RD -- "DATABASE_URL (pooler, TLS)" --> SPG[("Supabase Postgres")]
  RD -- "service role key" --> SST[("Supabase Storage")]
  RD -- "ANTHROPIC_API_KEY" --> CLA["Claude API"]
  VC -- "VITE_API_URL" --> RD
  User["Users' browsers"] --> VC
```

Branching: `main` is always deployable; work happens on `feature/*` branches merged by pull request after CI passes (see [AGILE.md](AGILE.md#branching-strategy)).
