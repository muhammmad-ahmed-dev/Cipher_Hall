# CipherHall: problem analysis and requirements

Material for report sections 3–8 (introduction, existing systems, requirements, feasibility, use cases).

## 1. Background

Demand for cybersecurity skills keeps growing, and most people start learning on their own from scattered videos, blog posts and capture-the-flag sites. Free material exists, but it rarely tells a learner **what to study next**, **whether they understood it**, or gives them **proof** of what they finished.

CipherHall started as a static HTML site with 60 cybersecurity courses, each a 200–600 KB page carrying its whole course as a JavaScript object. It had real content but no backend of its own: every quiz's correct answers were in the page source, and the browser wrote its own progress and points straight to the database (`course_progress.upsert`, `points_history.insert` with the public key), so any learner could set their own score. There were no instructor or admin roles and no way to add or review content without editing HTML. This project rebuilds it as a full-stack application, migrating the 60 courses into a normalized database.

## 2. Problem statement

Self-taught cybersecurity learners lack a single place that (a) organizes reliable content into tracks and levels, (b) checks understanding with graded quizzes that cannot be bypassed, (c) adapts what it suggests to each learner's history and weak areas, (d) answers questions about the lesson they are reading, and (e) issues verifiable proof of completion. Instructors lack a simple way to publish courses with quality review, and administrators lack visibility into how the platform is used.

## 3. Proposed solution

A three-tier web application:

- **React** single-page app for students, instructors and admins;
- **NestJS** REST API that owns every rule: authentication, roles, enrollment, grading, XP, certificates, course review;
- **PostgreSQL** (Supabase) with a normalized schema and integrity constraints;
- **AI**: a hybrid recommender that explains its suggestions and is evaluated against a baseline, and a lesson tutor grounded in the lesson text (Claude, with an offline fallback).

## 4. Objectives

1. Let students enroll, study lessons, take server-graded quizzes and track progress.
2. Motivate learning with XP, levels, streaks, badges and a leaderboard.
3. Issue certificates with a public verification page.
4. Recommend the next course with reasons, and measure recommendation quality.
5. Answer questions about the current lesson with an AI tutor.
6. Let instructors author courses, lessons and quizzes, and submit them for review.
7. Let admins review courses, manage users and see platform analytics.
8. Secure every endpoint with JWT authentication, role-based access and validation.
9. Deploy with automated tests and a CI/CD pipeline.

## 5. Scope

**In scope:** the three roles above; course catalog with search, filters and sort; lesson player with text and code sections; multiple-choice quizzes; gamification; certificates; reviews; notifications; dashboards and analytics; AI recommender and tutor; file uploads for avatars and course covers; deployment.

**Out of scope:** payments, live classes or video hosting, hands-on virtual lab machines, discussion forums, mobile apps, single sign-on, email delivery (notifications are in-app).

## 6. Target users

| User | Need |
|---|---|
| **Student** (university students, career changers, IT staff) | Structured path, feedback, motivation, proof of completion |
| **Instructor** (faculty, security professionals) | Publish and maintain courses, see how students do |
| **Admin** (platform owner) | Quality control of published content, user management, usage insight |
| **Visitor / employer** | Browse courses, verify a candidate's certificate |

## 7. Existing systems

Compared from the public, free-tier experience of each platform type in December 2026. Treat the third-party columns as a general guide and re-check any row you quote in the report.

| Feature | General MOOCs (Coursera, edX) | Hands-on cyber platforms (TryHackMe, Hack The Box Academy) | CipherHall v1 (old site) | **CipherHall v2** |
|---|---|---|---|---|
| Cybersecurity-focused tracks | Partial | Yes | Yes | **Yes** |
| Server-graded quizzes | Yes | Yes | No (answers in page source) | **Yes** |
| Progress that cannot be forged | Yes | Yes | No (browser writes its own score) | **Yes, recorded by the API** |
| Explained course recommendations | Limited | Limited | No | **Yes, with reasons and offline metrics** |
| Tutor grounded in the current lesson | Varies, often paid | Varies | No | **Yes, works offline too** |
| Gamification (XP, levels, streaks, badges) | Limited | Yes | No | **Yes** |
| Publicly verifiable certificate | Usually paid | Paid or limited | No | **Yes, free** |
| Instructor publishing with admin review | Partner-only | No | No | **Yes** |
| Free and self-hostable | No | No | Yes | **Yes** |

**Gap addressed:** an open, self-hostable platform that combines server-graded learning, explainable AI guidance, a lesson-grounded tutor and verifiable certificates, with an instructor and review workflow.

## 8. Functional requirements

| ID | Requirement | Role |
|---|---|---|
| FR-01 | The system shall let a visitor register as a Student or Instructor with name, email and a strong password. | Visitor |
| FR-02 | The system shall authenticate users with email and password and issue a JWT. | All |
| FR-03 | The system shall let users view and edit their profile, upload an avatar and change their password. | All |
| FR-04 | The system shall list published courses with search, category and level filters, sorting and pagination. | All |
| FR-05 | The system shall show course details: description, instructor, lessons, rating, reviews and similar courses. | All |
| FR-06 | The system shall let a student enroll in a published course once. | Student |
| FR-07 | The system shall show lesson content only to enrolled students, the course instructor and admins. | Student |
| FR-08 | The system shall record lesson completion and show course progress. | Student |
| FR-09 | The system shall grade quiz attempts on the server and return per-question feedback without exposing answers beforehand. | Student |
| FR-10 | The system shall award XP for lessons, quizzes and reviews, compute levels and streaks, unlock badges and rank learners on a leaderboard. | Student |
| FR-11 | The system shall issue a certificate with a unique code when a student completes every lesson, and let anyone verify the code. | Student, Visitor |
| FR-12 | The system shall let an enrolled student rate and review a course once (editable). | Student |
| FR-13 | The system shall recommend courses to each student with human-readable reasons. | Student |
| FR-14 | The system shall answer a student's question about the current lesson using the lesson's content. | Student |
| FR-15 | The system shall let instructors create, edit and delete their courses, lessons (text and code sections) and quizzes, and upload a cover image. | Instructor |
| FR-16 | The system shall let instructors submit a course for review and show the admin's feedback if rejected. | Instructor |
| FR-17 | The system shall let admins approve (publish) or reject (with a note) courses pending review. | Admin |
| FR-18 | The system shall let admins search users, change roles and suspend or reactivate accounts. | Admin |
| FR-19 | The system shall show analytics: personal (student), per course (instructor), platform-wide and recommender quality (admin). | All |
| FR-20 | The system shall notify users of relevant events (review outcome, submission, certificate, level up, badge, role change) in-app. | All |

## 9. Non-functional requirements

| ID | Category | Requirement | How it is met |
|---|---|---|---|
| NFR-01 | Security | Passwords are never stored in plain text. | bcrypt hashes |
| NFR-02 | Security | Every non-public endpoint requires a valid JWT; role and ownership are checked on the server. | Global guards, service checks |
| NFR-03 | Security | All input is validated; unknown fields are rejected; user HTML is sanitized. | ValidationPipe + DTOs, sanitize-html, DOMPurify |
| NFR-04 | Security | The API limits request rates, especially sign-in. | Throttler: 120/min, 10/min on auth |
| NFR-05 | Performance | Typical API responses complete in under 300 ms on the seeded data set (≈ 1,900 lessons). | Indexes, aggregate queries, cached recommender model |
| NFR-06 | Usability | The UI works from 360 px phones to desktops and is keyboard-accessible with visible focus. | Tailwind responsive layout, skip link, labelled controls |
| NFR-07 | Reliability | Multi-step writes are atomic; the tutor keeps working if the AI service fails. | Transactions; retrieval fallback |
| NFR-08 | Maintainability | Modular code with tests, linting and CI on every push. | 11 NestJS modules, 71 unit + 13 e2e tests, Postman suite |
| NFR-09 | Scalability | The API is stateless (JWT), so more instances can be added behind a load balancer. | No server sessions; data in PostgreSQL and object storage |
| NFR-10 | Portability | Configuration comes only from environment variables, so the same build runs locally and in the cloud. | `.env.example`, validated at start-up |
| NFR-11 | Availability | The deployment reports its own health, and a failed check stops traffic to a broken instance. | `GET /api/health` checks the database; Render health check on that path |
| NFR-12 | Responsiveness | Every page works from 360 px phones to wide desktops without horizontal scrolling. | Tailwind breakpoints, mobile drawer; checked at 375 px |
| NFR-13 | Accessibility | Pages are keyboard-operable with visible focus, labelled controls and announced errors, and honour reduced-motion settings. | Skip link, `role="alert"`, focus-managed dialogs, chart table views, `MotionConfig reducedMotion="user"` |

## 10. Feasibility

| Type | Assessment |
|---|---|
| **Technical** | Uses mainstream, well-documented tools the group studied in CS-301L (React, NestJS, PostgreSQL). The AI uses classic information retrieval (TF-IDF) that runs on any server, plus an optional hosted model. Feasible. |
| **Economic** | All services have free tiers sufficient for the project: Supabase (database and storage), Render (API), Vercel (web), GitHub Actions (CI). The Claude API is optional and inexpensive for demo use; without a key the tutor falls back to local retrieval at zero cost. |
| **Operational** | Three clearly separated roles map to real users. The interface follows familiar e-learning patterns, and deployment is automated, so the platform can be run by a non-developer admin. |
| **Schedule** | Four one-week sprints (see [AGILE.md](AGILE.md)) fit the semester; the riskiest pieces (auth, schema, AI) were scheduled first. |

## Use cases

Actors: Visitor (not signed in), Student, Instructor, Admin, Claude API (external system). The diagram is in [DIAGRAMS.md](DIAGRAMS.md#2-use-case-diagram).

### UC-01 Register and sign in

| | |
|---|---|
| **Actor** | Visitor |
| **Preconditions** | Not signed in. |
| **Main flow** | 1. Visitor opens Register. 2. Enters name, email, password and chooses Student or Instructor. 3. System validates and creates the account with a bcrypt hash. 4. System returns a JWT and opens the role's home page (dashboard or studio). |
| **Alternative flows** | 3a. Email already registered → 409, form shows the error. 3b. Weak password or invalid email → 400 with each rule listed. Sign-in: wrong email or password → 401 with one generic message; suspended account → 401. |
| **Postconditions** | User is signed in; a welcome notification exists. |

### UC-02 Browse and search the catalog

| | |
|---|---|
| **Actor** | Visitor (any user) |
| **Preconditions** | None. |
| **Main flow** | 1. User opens Courses. 2. Types a search term and/or picks a track, level and sort. 3. System returns matching published courses, 12 per page. 4. User opens a course to see details, lessons, reviews and similar courses. |
| **Alternative flows** | 3a. No match → "No courses match these filters" with a way to reset them. |
| **Postconditions** | None (read-only). |

### UC-03 Verify a certificate

| | |
|---|---|
| **Actor** | Visitor (e.g. an employer) |
| **Preconditions** | Has a code such as `CH-1A2B-3C4D`. |
| **Main flow** | 1. Opens `/verify/<code>` or enters the code. 2. System looks it up. 3. Shows holder, course, instructor and issue date, with print/save as PDF. |
| **Alternative flows** | 2a. Unknown or malformed code → "No certificate matches this code". |
| **Postconditions** | None. |

### UC-04 View the leaderboard

| | |
|---|---|
| **Actor** | Visitor (any user) |
| **Preconditions** | None. |
| **Main flow** | 1. Opens Leaderboard. 2. System lists top learners by XP with level, rank and streak; the signed-in user is highlighted. |
| **Alternative flows** | 2a. Signed-out visitor: the same list without a highlighted row. |
| **Postconditions** | None. |

### UC-05 Enroll in a course

| | |
|---|---|
| **Actor** | Student |
| **Preconditions** | Signed in as Student; course is published. |
| **Main flow** | 1. Student clicks Enroll on a course page. 2. System creates the enrollment. 3. The page switches to "Continue" and opens the first lesson. |
| **Alternative flows** | 1a. Not signed in → redirected to sign in, then back to the course. 2a. Already enrolled → 409. |
| **Postconditions** | Enrollment exists; course appears on the dashboard. |

### UC-06 Study a lesson

| | |
|---|---|
| **Actor** | Student |
| **Preconditions** | Enrolled in the course. |
| **Main flow** | 1. Student opens a lesson. 2. System returns sections, objectives and the course outline. 3. Student reads and clicks Mark complete. 4. System records completion and awards XP (includes UC-11). |
| **Alternative flows** | 2a. Not enrolled → 403 with an Enroll button. 4a. Already completed → no extra XP. |
| **Postconditions** | Progress updated; streak updated. |

### UC-07 Take a quiz

| | |
|---|---|
| **Actor** | Student |
| **Preconditions** | Enrolled; the lesson has a quiz. |
| **Main flow** | 1. Student answers every question and submits. 2. System grades on the server against the stored key. 3. Shows score, pass/fail and which answers were right; the correct options and explanations appear after a pass. 4. Awards XP for a first pass (includes UC-11). |
| **Alternative flows** | 1a. Nothing answered → Submit stays disabled; questions left blank count as wrong. 3a. Failed → can retry; XP only for the first pass. |
| **Postconditions** | Attempt and answers stored; weak-area data updated for the recommender. |

### UC-08 Ask the AI tutor

| | |
|---|---|
| **Actor** | Student (Claude API as secondary actor) |
| **Preconditions** | Can access the lesson (enrolled, owner or admin). |
| **Main flow** | 1. Opens the tutor drawer in a lesson. 2. Types a question. 3. System sends the lesson text and recent conversation to Claude. 4. Shows the answer with an "AI" badge. |
| **Alternative flows** | 3a. No API key, error, timeout or refusal → system answers from the lesson with TF-IDF retrieval and labels the source. 3b. More than 20 questions a minute → 429. |
| **Postconditions** | Question and answer saved in `tutor_messages`. |

### UC-09 Get AI recommendations

| | |
|---|---|
| **Actor** | Student |
| **Preconditions** | Signed in. |
| **Main flow** | 1. Student opens the dashboard. 2. System builds the learner's profile from enrollments, ratings and quiz scores. 3. Scores unseen courses and returns the top results with reasons. |
| **Alternative flows** | 2a. No history → cold-start list of popular beginner courses. |
| **Postconditions** | None. |

### UC-10 Review a course

| | |
|---|---|
| **Actor** | Student |
| **Preconditions** | Enrolled in the course. |
| **Main flow** | 1. Picks 1–5 stars and writes an optional comment. 2. System saves or updates the review. 3. Instructor is notified of a new review; student gets XP once. |
| **Alternative flows** | 1a. Not enrolled → 403. |
| **Postconditions** | Course rating updated. |

### UC-11 Earn certificate, XP and badges

| | |
|---|---|
| **Actor** | Student (included by UC-06 and UC-07) |
| **Preconditions** | A lesson completion or quiz pass. |
| **Main flow** | 1. System writes an XP event and updates the cached total and streak in the same transaction. 2. Checks badge rules and level thresholds. 3. If every lesson is complete, marks the enrollment complete and issues a certificate with a unique code. 4. Sends notifications. |
| **Alternative flows** | 3a. Lessons remain: no certificate yet. 1a. Any step fails: the whole transaction rolls back. |
| **Postconditions** | XP, level, badges and certificate are consistent. |

### UC-12 Manage profile

| | |
|---|---|
| **Actor** | Student, Instructor, Admin |
| **Preconditions** | Signed in. |
| **Main flow** | 1. Edits name and bio, uploads an avatar, or changes password. 2. System validates and saves. |
| **Alternative flows** | 2a. Wrong current password → 400. 2b. Avatar not an image or > 2 MB → 400. |
| **Postconditions** | Profile updated. |

### UC-13 Create and edit a course

| | |
|---|---|
| **Actor** | Instructor (also Admin) |
| **Preconditions** | Signed in as Instructor or Admin. |
| **Main flow** | 1. Opens Studio → New course. 2. Enters title, description, track, level and tags. 3. System creates a DRAFT with a unique slug. 4. Instructor uploads a cover and edits details. |
| **Alternative flows** | 2a. Missing fields → inline errors. 4a. Not the owner → 403 page. |
| **Postconditions** | Draft course exists, visible only to its owner and admins. |

### UC-14 Author lessons and quizzes

| | |
|---|---|
| **Actor** | Instructor |
| **Preconditions** | Owns the course. |
| **Main flow** | 1. Adds a lesson with objectives and text or code sections, optionally with image URLs. 2. Reorders, edits or deletes sections and lessons. 3. Builds a quiz: questions, 2–6 options each, the correct option and an explanation. |
| **Alternative flows** | 1a. Unsafe HTML → stripped by the server. 3a. No correct option chosen → form error. |
| **Postconditions** | Lessons and quiz saved in one transaction each. |

### UC-15 Submit a course for review

| | |
|---|---|
| **Actor** | Instructor |
| **Preconditions** | Course is DRAFT or REJECTED and has at least one lesson. |
| **Main flow** | 1. Clicks Submit for review. 2. Status becomes PENDING_REVIEW. 3. Admins are notified. |
| **Alternative flows** | 1a. No lessons → button disabled; API returns 400. |
| **Postconditions** | Course is in the review queue. |

### UC-16 View course analytics

| | |
|---|---|
| **Actor** | Instructor |
| **Preconditions** | Signed in as Instructor. |
| **Main flow** | 1. Opens Studio → Analytics. 2. Sees enrollments over time, completion rate per course and the lessons with the lowest quiz scores. |
| **Alternative flows** | 1a. A student opens `/studio`: 403 page. |
| **Postconditions** | None. |

### UC-17 Approve or reject a course

| | |
|---|---|
| **Actor** | Admin |
| **Preconditions** | Course is PENDING_REVIEW. |
| **Main flow** | 1. Opens Admin → Review queue. 2. Previews the course. 3. Approves: status PUBLISHED, `published_at` set, instructor notified. |
| **Alternative flows** | 3a. Requests changes with a required note: status REJECTED, note shown to the instructor. |
| **Postconditions** | Course published or returned to the instructor. |

### UC-18 Manage users and roles

| | |
|---|---|
| **Actor** | Admin |
| **Preconditions** | Signed in as Admin. |
| **Main flow** | 1. Searches or filters users. 2. Changes a role or suspends an account. 3. The user is notified; a suspended user's token stops working at once. |
| **Alternative flows** | 2a. Admin tries to change their own account → 400. |
| **Postconditions** | Role or status updated. |

### UC-19 View platform analytics

| | |
|---|---|
| **Actor** | Admin |
| **Preconditions** | Signed in as Admin. |
| **Main flow** | 1. Opens Admin → Overview. 2. Sees KPIs, enrollments and completions per day, tracks, top courses, users by role, tutor usage. Each chart has a table view. |
| **Alternative flows** | 1a. A non-admin opens `/admin`: 403 page; the API also returns 403. |
| **Postconditions** | None. |

### UC-20 Evaluate the recommender

| | |
|---|---|
| **Actor** | Admin |
| **Preconditions** | Signed in as Admin. |
| **Main flow** | 1. Opens Admin → AI evaluation and picks k (3, 5, 10). 2. System runs leave-one-out evaluation on real enrollment history. 3. Shows HitRate@k, Precision@k, MRR and coverage for the model against a popularity baseline. |
| **Alternative flows** | 2a. Students with fewer than 3 enrollments are left out of the evaluation. |
| **Postconditions** | None. |
