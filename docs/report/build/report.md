# CipherHall: a gamified cybersecurity learning platform

Project report · Full Stack Web Development Lab (CS-301L)

## 1. Title page

**CipherHall: a gamified cybersecurity e-learning platform with an explainable AI course recommender and a lesson-grounded AI tutor**

|  |  |
| --- | --- |
| Course | Full Stack Web Development Lab (CS-301L) |
| Department | Department of Computer Science |
| Faculty | Faculty of Computing & Artificial Intelligence |
| University | Air University, Islamabad |
| Group number | **\[Group number\]** |
| Instructor | **\[Instructor name\]** |
| Semester / academic year | **\[Semester, e.g. Fall 2026\]** |
| Submission date | 10 December 2026 |

| Member | Registration number | Role |
| --- | --- | --- |
| **\[Member 1 name\]** | **\[Reg. no.\]** | Scrum master, backend lead |
| **\[Member 2 name\]** | **\[Reg. no.\]** | Frontend lead |
| **\[Member 3 name\]** | **\[Reg. no.\]** | Data and AI lead |

Bold bracketed fields are to be filled in by the group before submission.

**Deliverables at a glance**

| Deliverable | Location |
| --- | --- |
| Source code | `frontend/` (React 19), `backend/` (NestJS), `database/` (PostgreSQL) |
| GitHub repository | **\[Repository URL\]** |
| Live application | **\[Web URL\]** (Vercel) and **\[API URL\]** (Render) |
| Database schema, ERD and seed | `database/schema.sql`, Figure 5 and Figure 6, `backend/src/database/seed.ts` |
| API documentation | Swagger UI at `/api/docs` and `docs/API.md` |
| Postman collection | `docs/postman/CipherHall.postman_collection.json` (63 requests, 110 assertions) |
| Demo accounts | Student, instructor and admin (listed in the repository README) |

## Contents

- [1. Title page](#1-title-page)
- [Contents](#contents)
- [2. Abstract](#2-abstract)
- [3. Introduction](#3-introduction)
  - [3.1 Background](#31-background)
  - [3.2 Problem statement](#32-problem-statement)
  - [3.3 Proposed solution](#33-proposed-solution)
  - [3.4 Objectives](#34-objectives)
  - [3.5 Scope](#35-scope)
  - [3.6 Target users](#36-target-users)
- [4. Existing systems](#4-existing-systems)
- [5. Requirements](#5-requirements)
  - [5.1 Functional requirements](#51-functional-requirements)
  - [5.2 Non-functional requirements](#52-non-functional-requirements)
- [6. Feasibility](#6-feasibility)
- [7. System architecture](#7-system-architecture)
- [8. Use cases](#8-use-cases)
  - [8.1 Use case specifications](#81-use-case-specifications)
- [9. System design](#9-system-design)
  - [9.1 Data flow diagrams](#91-data-flow-diagrams)
  - [9.2 Entity relationship diagram](#92-entity-relationship-diagram)
  - [9.3 Database tables](#93-database-tables)
  - [9.4 Normalization](#94-normalization)
- [10. User interface design](#10-user-interface-design)
  - [10.1 Design system](#101-design-system)
  - [10.2 Screens](#102-screens)
- [11. Frontend implementation](#11-frontend-implementation)
  - [11.1 API client with JWT interceptors](#111-api-client-with-jwt-interceptors)
  - [11.2 Protected routes](#112-protected-routes)
  - [11.3 Client-side validation](#113-client-side-validation)
  - [11.4 Interaction features](#114-interaction-features)
- [12. Backend implementation](#12-backend-implementation)
  - [12.1 Modules](#121-modules)
  - [12.2 Request pipeline](#122-request-pipeline)
  - [12.3 Code excerpts](#123-code-excerpts)
  - [12.4 Endpoint summary](#124-endpoint-summary)
- [13. API design and testing](#13-api-design-and-testing)
  - [13.1 Conventions](#131-conventions)
  - [13.2 Endpoint reference](#132-endpoint-reference)
  - [13.3 Test evidence](#133-test-evidence)
  - [13.4 Postman collection](#134-postman-collection)
- [14. Security implementation](#14-security-implementation)
  - [14.1 Timing-safe login](#141-timing-safe-login)
  - [14.2 Proof that unauthorized users are blocked](#142-proof-that-unauthorized-users-are-blocked)
- [15. AI feature](#15-ai-feature)
  - [15.1 Problem](#151-problem)
  - [15.2 Input](#152-input)
  - [15.3 Algorithm](#153-algorithm)
  - [15.4 Processing](#154-processing)
  - [15.5 Integration](#155-integration)
  - [15.6 Output](#156-output)
  - [15.7 Evaluation](#157-evaluation)
- [16. Testing](#16-testing)
  - [16.1 Unit tests](#161-unit-tests)
  - [16.2 Functional test cases](#162-functional-test-cases)
  - [16.3 Requirement traceability](#163-requirement-traceability)
  - [16.4 Validation and security testing](#164-validation-and-security-testing)
  - [16.5 Usability testing](#165-usability-testing)
- [17. Performance and evaluation](#17-performance-and-evaluation)
  - [17.1 API response times](#171-api-response-times)
  - [17.2 Frontend bundle](#172-frontend-bundle)
  - [17.3 Evaluation against the objectives](#173-evaluation-against-the-objectives)
- [18. Deployment and CI/CD](#18-deployment-and-cicd)
  - [18.1 Repository and branching](#181-repository-and-branching)
  - [18.2 Environments and configuration](#182-environments-and-configuration)
  - [18.3 Build process](#183-build-process)
  - [18.4 GitHub Actions pipeline](#184-github-actions-pipeline)
  - [18.5 Live deployment](#185-live-deployment)
- [19. Agile process](#19-agile-process)
  - [19.1 Team roles](#191-team-roles)
  - [19.2 Product backlog](#192-product-backlog)
  - [19.3 Sprints and milestones](#193-sprints-and-milestones)
  - [19.4 Issues and project board](#194-issues-and-project-board)
  - [19.5 Challenges and solutions](#195-challenges-and-solutions)
- [20. Results and discussion](#20-results-and-discussion)
- [21. Limitations](#21-limitations)
- [22. Future enhancements](#22-future-enhancements)
- [23. Conclusion](#23-conclusion)
- [24. References](#24-references)
- [25. Appendices](#25-appendices)
  - [Appendix A. Running the project](#appendix-a-running-the-project)
  - [Appendix B. Postman and Newman evidence](#appendix-b-postman-and-newman-evidence)
  - [Appendix C. GitHub evidence](#appendix-c-github-evidence)
  - [Appendix D. Repository structure](#appendix-d-repository-structure)
  - [Appendix E. List of figures](#appendix-e-list-of-figures)
  - [Appendix F. Use case specifications UC-03 to UC-20](#appendix-f-use-case-specifications-uc-03-to-uc-20)
  - [Appendix G. Full endpoint reference](#appendix-g-full-endpoint-reference)
  - [Appendix H. Functional test cases TC-01 to TC-45](#appendix-h-functional-test-cases-tc-01-to-tc-45)

## 2. Abstract

Self-taught cybersecurity learners rely on scattered videos and blogs that rarely say what to study next, check understanding in a way that cannot be bypassed, or give proof of completion. CipherHall began as a static website of 60 cybersecurity courses whose quiz answers sat in the page source and whose browser wrote its own scores to the database. This project rebuilds it as a secure full-stack platform. A React 19 single-page application serves three roles (student, instructor and admin). A NestJS REST API of 11 modules owns every rule: JWT authentication, role-based access, enrollment, server-side quiz grading, XP, levels, streaks, certificates and an instructor-to-admin course review workflow. A PostgreSQL database of 22 tables in BCNF holds 60 courses, 1,915 lessons and 5,380 quiz questions migrated from the old site. Two intelligent features guide learning. A hybrid recommender combines TF-IDF content similarity with weak-area, level-progression and popularity signals and explains every suggestion. In a leave-one-out evaluation it reached a 64% hit rate at five, against 18% for a popularity baseline. A lesson tutor answers questions with Claude, grounded in the lesson text, and falls back to local TF-IDF retrieval when the model is unavailable. The system is covered by 71 unit tests, 13 end-to-end tests and a 63-request Postman suite, all run by GitHub Actions on every push.

**Keywords:** full-stack web development, React, NestJS, PostgreSQL, JWT, cybersecurity education, gamification, recommender systems, TF-IDF, retrieval-augmented tutoring.

## 3. Introduction

### 3.1 Background

Demand for cybersecurity skills keeps growing, and most people start learning on their own from scattered videos, blog posts and capture-the-flag sites. Free material exists, but it rarely tells a learner what to study next, whether they understood it, or gives them proof of what they finished.

CipherHall started as a static HTML site with 60 cybersecurity courses. Each course was a 200 to 600 KB page that carried the whole course as a JavaScript object. The content was real, but the site had no backend of its own:

- every quiz's correct answers were visible in the page source;
- the browser wrote its own progress and points to the database with the public key, so any learner could set their own score;
- there were no instructor or admin roles, and content could only be changed by editing HTML.

This project rebuilds CipherHall as a full-stack application and migrates the 60 courses into a normalized database.

### 3.2 Problem statement

Self-taught cybersecurity learners lack a single place that:

1. organizes reliable content into tracks and levels;
2. checks understanding with graded quizzes that cannot be bypassed;
3. adapts its suggestions to each learner's history and weak areas;
4. answers questions about the lesson they are reading;
5. issues verifiable proof of completion.

Instructors lack a simple way to publish courses with a quality review, and administrators lack visibility into how the platform is used.

### 3.3 Proposed solution

A three-tier web application in which the server owns every rule:

| Tier | Technology | Responsibility |
| --- | --- | --- |
| Presentation | React 19 single-page app (Vite, Tailwind CSS, Framer Motion) | Student, instructor and admin interfaces; client-side validation; animated, accessible UI |
| Application | NestJS 12 REST API (TypeScript) | Authentication, roles, enrollment, grading, XP, certificates, course review, AI services |
| Data | PostgreSQL on Supabase, plus Supabase Storage | 22-table normalized schema with integrity constraints; avatars and course covers |
| Intelligence | TF-IDF hybrid recommender; Claude tutor with a retrieval fallback | Explained course suggestions; answers grounded in the current lesson |

The redesigned interface uses a "Red vs Blue" theme: every lesson pairs the attacker's view (red) with the defender's view (blue), which is how security teams train.

### 3.4 Objectives

1. **O1:** let students enroll, study lessons, take server-graded quizzes and track progress.
2. **O2:** motivate learning with XP, levels, streaks, badges and a leaderboard, applying game design elements to learning \[9\].
3. **O3:** issue certificates with a public verification page.
4. **O4:** recommend the next course with reasons, and measure recommendation quality.
5. **O5:** answer questions about the current lesson with an AI tutor.
6. **O6:** let instructors author courses, lessons and quizzes, and submit them for review.
7. **O7:** let admins review courses, manage users and see platform analytics.
8. **O8:** secure every endpoint with JWT authentication, role-based access and validation.
9. **O9:** deploy with automated tests and a CI/CD pipeline.

### 3.5 Scope

**In scope:** the three roles; a course catalog with search, filters and sorting; a lesson player with text and code sections; multiple-choice quizzes; gamification; certificates; reviews; in-app notifications; dashboards and analytics; the AI recommender and tutor; avatar and cover uploads; a command palette (Ctrl+K); deployment.

**Out of scope:** payments, live classes or video hosting, hands-on virtual lab machines, discussion forums, native mobile apps, single sign-on, and email delivery.

### 3.6 Target users

| User | Need |
| --- | --- |
| Student (university students, career changers, IT staff) | A structured path, feedback, motivation and proof of completion |
| Instructor (faculty, security professionals) | Publish and maintain courses, and see how students do |
| Admin (platform owner) | Quality control of published content, user management and usage insight |
| Visitor or employer | Browse courses and verify a candidate's certificate |

## 4. Existing systems

No free, self-hostable platform combines server-graded cybersecurity courses, explained recommendations, a lesson-grounded tutor and free verifiable certificates. CipherHall v2 is built to fill that gap. The comparison below is based on each platform's public pages and free-tier experience; rows marked "Varies" or "Limited" depend on the plan.

| Feature | General MOOCs: Coursera \[1\], edX \[2\] | Hands-on cyber platforms: TryHackMe \[3\], Hack The Box Academy \[4\] | CipherHall v1 (old static site) | CipherHall v2 (this project) |
| --- | --- | --- | --- | --- |
| Cybersecurity-focused tracks | Partial (one subject among many) | Yes | Yes | Yes |
| Server-graded quizzes | Yes | Yes | No: answers in page source | Yes |
| Progress that cannot be forged | Yes | Yes | No: browser writes its own score | Yes: recorded by the API |
| Explained course recommendations | Limited | Limited | No | Yes: reasons on every card, measured offline |
| Tutor grounded in the current lesson | Varies by plan | Varies by plan | No | Yes, with an offline fallback |
| Gamification (XP, levels, streaks, badges) | Limited | Yes | No | Yes |
| Publicly verifiable certificate | Usually paid | Paid or limited | No | Yes, free |
| Instructor publishing with admin review | Partner institutions only | No | No | Yes |
| Free and self-hostable | No | No | Yes | Yes |

**What CipherHall takes from each:** structured tracks and certificates from the MOOCs; XP, streaks and leaderboards from the hands-on platforms; and the 60 courses of its own earlier version.

**What it adds:** an open platform where the server owns grading and scoring, every recommendation says why it was made, the tutor answers from the lesson the student is reading, and anyone can verify a certificate by its code.

## 5. Requirements

The system has 20 functional requirements across four actors and 13 non-functional requirements covering all nine quality categories named in the guidelines. Each one is traced to its test evidence in Section 16.

### 5.1 Functional requirements

| ID | Requirement | Actor |
| --- | --- | --- |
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
| FR-16 | The system shall let instructors submit a course for review and show the admin's feedback if it is rejected. | Instructor |
| FR-17 | The system shall let admins approve (publish) or reject (with a note) courses pending review. | Admin |
| FR-18 | The system shall let admins search users, change roles and suspend or reactivate accounts. | Admin |
| FR-19 | The system shall show analytics: personal (student), per course (instructor), platform-wide and recommender quality (admin). | All |
| FR-20 | The system shall notify users in-app of relevant events: review outcome, submission, certificate, level up, badge and role change. | All |

### 5.2 Non-functional requirements

| ID | Category | Requirement | How it is met |
| --- | --- | --- | --- |
| NFR-01 | Security | Passwords are never stored in plain text. | bcrypt hashes |
| NFR-02 | Security | Every non-public endpoint requires a valid JWT; role and ownership are checked on the server. | Global guards and service-level checks |
| NFR-03 | Security | All input is validated, unknown fields are rejected and user HTML is sanitized. | ValidationPipe with DTOs, sanitize-html, DOMPurify |
| NFR-04 | Security | The API limits request rates, especially sign-in. | Throttler: 120 requests a minute, 10 a minute on auth routes |
| NFR-05 | Performance | Typical API responses complete in under 300 ms on the seeded data set (about 1,900 lessons). | Indexes, aggregate queries, a cached recommender model; measured in Section 17 |
| NFR-06 | Usability | Common tasks take few steps, errors say how to fix them, and any page or course can be reached from the keyboard. | Inline form errors, empty states, Ctrl+K command palette |
| NFR-07 | Reliability | Multi-step writes are atomic, and the tutor keeps working if the AI service fails. | Database transactions; retrieval fallback |
| NFR-08 | Maintainability | The code is modular, tested and linted on every push. | 11 NestJS modules; 71 unit and 13 e2e tests; Postman suite; CI |
| NFR-09 | Scalability | The API is stateless, so more instances can be added behind a load balancer. | JWT instead of server sessions; data in PostgreSQL and object storage |
| NFR-10 | Portability | Configuration comes only from environment variables, so the same build runs locally and in the cloud. | `.env.example`, validated at start-up |
| NFR-11 | Availability | The deployment reports its own health, and a failed check stops traffic to a broken instance. | `GET /api/health` checks the database; Render health check on that path |
| NFR-12 | Responsiveness | Every page works from 360 px phones to wide desktops without horizontal scrolling. | Tailwind breakpoints, mobile navigation drawer; checked at 375 px |
| NFR-13 | Accessibility | Pages are keyboard-operable with visible focus, labelled controls and announced errors, and honour reduced-motion settings. | Skip link, `role="alert"` errors, focus-managed dialogs, chart table views, `MotionConfig reducedMotion="user"` |

## 6. Feasibility

The project is feasible on all four counts. It uses tools taught in CS-301L, runs entirely on free service tiers, maps onto real user roles, and fits four one-week sprints.

| Type | Assessment | Verdict |
| --- | --- | --- |
| Technical | React, NestJS and PostgreSQL are mainstream, well-documented tools covered in the lab. The recommender uses classic information retrieval (TF-IDF) that runs on any server with no GPU. The hosted language model is optional. | Feasible |
| Economic | Every service has a free tier large enough for the project (table below). Without an Anthropic key, the tutor falls back to local retrieval at zero cost. | Feasible at no cost |
| Operational | Three clearly separated roles map to real users. The interface follows familiar e-learning patterns, and deployment is automated, so a non-developer admin can run the platform. | Feasible |
| Schedule | Four one-week sprints fit the semester. The riskiest pieces (schema, authentication, AI) were scheduled first, so a late problem could not block the core. | Feasible; met (Section 19) |

**Running cost of the deployment**

| Service | Used for | Plan |
| --- | --- | --- |
| Supabase | PostgreSQL database and file storage | Free tier |
| Render | NestJS API | Free web service |
| Vercel | React web app and CDN | Hobby (free) |
| GitHub Actions | CI/CD pipeline | Free minutes for public repositories |
| Anthropic Claude API | Tutor answers (optional) | Pay per use; a demo costs cents |

## 7. System architecture

CipherHall has three tiers, and every business rule, authentication check and authorization decision lives in the API. The browser never talks to the database. Each request passes through the same pipeline in a fixed order: middleware, then rate limiting, authentication and role guards, then validation, then the controller and its service.

&#91;image: System architecture\]

*Figure 1. System architecture: React client on Vercel, NestJS API on Render, PostgreSQL and storage on Supabase, and the optional Claude API.*

| Component | Technology | Responsibilities |
| --- | --- | --- |
| Frontend | React 19, Vite, React Router 7, Tailwind CSS 4, Framer Motion | Renders the three role interfaces \[12\]; routes and guards pages; validates forms with Zod; calls the API through one axios client that attaches the JWT |
| REST API | NestJS 12 on Node.js 24 | Exposes 48 JSON endpoints \[13\]; documents them with OpenAPI at `/api/docs` |
| Middleware | helmet, CORS allow-list, request logger | Sets security headers, admits only the web app's origin, logs method, path, status and time |
| Guards | ThrottlerGuard, JwtAuthGuard, RolesGuard (global) | Limits request rates, verifies the token and account status, enforces `@Roles()` |
| Validation | Global ValidationPipe with class-validator DTOs | Rejects malformed input and unknown fields before any service code runs |
| Services | 11 feature modules | Business rules (enrollment, grading, XP, review workflow), run multi-step writes in transactions |
| Database | PostgreSQL on Supabase (PostgreSQL 17 in CI), TypeORM | 22 tables with foreign keys, CHECK and UNIQUE constraints \[14\]; Row Level Security blocks the public key |
| Authentication | bcrypt and JWT (HS256) | Hashes passwords \[10\]; issues and verifies signed tokens \[11\] that expire after \`JWT\_EXPIRES\_IN\` (7 days in production) |
| AI engine | TF-IDF recommender; tutor service | Ranks and explains course suggestions; answers lesson questions |
| External API | Anthropic Claude Messages API | Writes tutor answers grounded in the lesson; optional, with a local fallback |
| File storage | Supabase Storage (local disk in development) | Stores avatars and course covers after type and size checks |
| Notifications | `notifications` table and header bell | Records events in the same transaction as the event; the bell polls for unread items |
| CI/CD | GitHub Actions, Render deploy hook, Vercel | Lints, tests and builds every push; deploys `main` only when every job passes |
| Error handling | AllExceptionsFilter | Returns one JSON error shape and never leaks a stack trace |

## 8. Use cases

Five actors use 20 use cases. Student, Instructor and Admin all inherit the Visitor's use cases, and lesson study and quizzes include the reward use case (UC-11).

| Actor | Type | Goal |
| --- | --- | --- |
| Visitor | Primary, not signed in | Browse courses, verify certificates, see the leaderboard, register |
| Student | Primary | Learn, be graded, earn XP and certificates, get guidance |
| Instructor | Primary | Author courses and see how students do |
| Admin | Primary | Keep content quality high and manage users |
| Claude API | Secondary, external system | Write tutor answers grounded in the lesson |

&#91;image: Use case diagram\]

*Figure 2. Use case diagram: four human actors, 20 use cases, and the Claude API as an external system.*

### 8.1 Use case specifications

The two use cases every visitor starts with are specified below. The specifications for UC-03 to UC-20, in the same format, are in Appendix F.

| UC-01 | Register and sign in |
| --- | --- |
| Actor | Visitor |
| Preconditions | Not signed in. |
| Main flow | 1. Visitor opens Register. 2. Enters name, email and password, and chooses Student or Instructor. 3. System validates and creates the account with a bcrypt hash. 4. System returns a JWT and opens the role's home page. |
| Alternative flows | 3a. Email already registered: 409, the form shows the error. 3b. Weak password or invalid email: 400 listing each failed rule. Sign-in: a wrong email or password returns 401 with one generic message; a suspended account returns 401. |
| Postconditions | User is signed in; a welcome notification exists. |

| UC-02 | Browse and search the catalog |
| --- | --- |
| Actor | Visitor (any user) |
| Preconditions | None. |
| Main flow | 1. User opens Courses. 2. Types a search term or picks a track, level and sort order. 3. System returns matching published courses, 12 per page. 4. User opens a course to see details, lessons, reviews and similar courses. |
| Alternative flows | 3a. No match: "No courses match these filters" with a button to reset them. 2b. User presses Ctrl+K and searches from any page. |
| Postconditions | None (read-only). |

## 9. System design

The data model has 22 tables in BCNF, with one documented denormalization (cached XP totals) that is kept consistent by transactions. The data flow diagrams show seven processes and six data stores; the ERD and schema diagram show every key, cardinality and participation.

### 9.1 Data flow diagrams

The context diagram (level 0) treats CipherHall as one process exchanging data with four user types and two external systems.

&#91;image: DFD level 0\]

*Figure 3. DFD level 0 (context diagram).*

Level 1 splits process 0 into seven processes over six data stores. It is drawn in two parts so it stays readable; the data stores D1 to D6 are shared.

| Process | Purpose | Reads | Writes |
| --- | --- | --- | --- |
| 1.0 Authenticate | Verify credentials and issue a JWT | D1 Users | none |
| 2.0 Manage courses and content | Create and edit courses, lessons and quizzes | D2 | D2 |
| 3.0 Review and publish | Approve or reject submitted courses | D2 | D2, D5 |
| 4.0 Learn and assess | Enroll, record progress, grade quizzes | D2 | D3 |
| 5.0 Gamify and certify | Award XP, badges, streaks and certificates | D3 | D1, D4, D5 |
| 6.0 AI recommend and tutor | Rank courses; answer lesson questions | D2, D3 | D6 |
| 7.0 Analytics and notifications | Dashboards, user management, the bell | D1, D2, D5 | D1 |

&#91;image: DFD level 1 part A\]

*Figure 4a. DFD level 1, part A: accounts, authoring and administration (processes 1, 2, 3 and 7).*

&#91;image: DFD level 1 part B\]

*Figure 4b. DFD level 1, part B: learning, gamification and AI (processes 4, 5 and 6).*

### 9.2 Entity relationship diagram

The 22 entities are drawn in four parts so the attributes stay readable on the page. An entity drawn with only its `id` belongs to another part; the relationship to it is shown where its foreign key lives.

&#91;image: ERD part A: catalog\]

*Figure 5a. ERD part A, catalog: users, categories, tags, courses, course tags and reviews.*

&#91;image: ERD part B: lesson content\]

*Figure 5b. ERD part B, lesson content: lessons, objectives, sections, quizzes, questions and options.*

&#91;image: ERD part C: learning activity\]

*Figure 5c. ERD part C, learning activity: enrollments, lesson progress, quiz attempts, attempt answers and certificates.*

&#91;image: ERD part D: engagement\]

*Figure 5d. ERD part D, engagement: achievements, XP events, notifications and tutor messages. PK primary key, FK foreign key, UK unique; crow's-foot notation shows cardinality.*

| Relationship | Cardinality | Participation |
| --- | --- | --- |
| Instructor teaches courses | 1 : N | Course total (must have an instructor); user partial |
| Category classifies courses | 1 : N | Course total; category partial |
| Course has tags | M : N via `course_tags` | Both partial |
| Course contains lessons | 1 : N | Lesson total; course partial in the database, at least one lesson to submit for review (API rule) |
| Lesson has a quiz | 1 : 0..1 | Quiz total; lesson partial |
| Quiz has questions; question has options | 1 : N | Total on both sides (API requires at least 1 question and 2 to 6 options) |
| Student enrolls in courses | M : N via `enrollments` | Both partial |
| Student completes lessons | M : N via `lesson_progress` | Both partial |
| Student attempts quizzes | 1 : N attempts per student and quiz | Attempt total on both |
| Attempt records answers | 1 : N | Answer total; selected option optional (`SET NULL`) |
| Student reviews a course; earns a certificate | At most 1 per student and course | Both partial |
| User earns achievements | M : N via `user_achievements` | Both partial |

### 9.3 Database tables

&#91;image: Database schema diagram\]

*Figure 6. Database schema diagram generated from `database/schema.sql`.*

| # | Entity | Purpose | Primary key | Main attributes | Constraints and foreign keys |
| --- | --- | --- | --- | --- | --- |
| 1 | `users` | Accounts for all three roles, with cached gamification totals | `id` uuid | full\_name, email, password\_hash, role, bio, avatar\_url, is\_active, xp, current\_streak, longest\_streak | Unique `lower(email)`; role enum |
| 2 | `categories` | Learning tracks | `id` serial | slug, name, description, icon | slug and name unique |
| 3 | `tags` | Topic labels | `id` serial | name | name unique |
| 4 | `courses` | A course and its review state | `id` uuid | slug, title, description, level, status, thumbnail\_url, review\_note, published\_at | FK category\_id, instructor\_id (RESTRICT); CHECK published has a date |
| 5 | `course_tags` | Course to tag (M:N) | (course\_id, tag\_id) | none | FK courses (CASCADE), tags |
| 6 | `lessons` | Ordered lessons of a course | `id` uuid | position, title, overview, duration\_minutes | FK course\_id (CASCADE); deferrable unique (course\_id, position) |
| 7 | `lesson_objectives` | Learning objectives | `id` uuid | position, text | FK lesson\_id (CASCADE) |
| 8 | `lesson_sections` | Content blocks | `id` uuid | position, kind, title, body, image\_url, code\_language | FK lesson\_id; CHECK code sections have a language |
| 9 | `quizzes` | At most one quiz per lesson | `id` uuid | lesson\_id, passing\_score | lesson\_id unique |
| 10 | `questions` | Questions of a quiz | `id` uuid | position, prompt, explanation | FK quiz\_id (CASCADE) |
| 11 | `question_options` | Answer choices | `id` uuid | position, label, is\_correct | Partial unique index: one correct option per question |
| 12 | `enrollments` | Student to course with data | `id` uuid | enrolled\_at, completed\_at | Unique (user\_id, course\_id) |
| 13 | `lesson_progress` | Completed lessons | (user\_id, lesson\_id) | completed\_at | FK users, lessons |
| 14 | `quiz_attempts` | Each graded attempt | `id` uuid | score, passed, created\_at | CHECK score 0 to 100 |
| 15 | `attempt_answers` | Answer to each question in an attempt | (attempt\_id, question\_id) | selected\_option\_id, is\_correct | Option FK `SET NULL` |
| 16 | `reviews` | Rating and comment | `id` uuid | rating, comment | CHECK rating 1 to 5; unique (user\_id, course\_id) |
| 17 | `certificates` | Issued on completion | `id` uuid | verification\_code, issued\_at | Code unique; unique (user\_id, course\_id) |
| 18 | `achievements` | Badge definitions | `id` serial | code, title, description, icon, xp\_reward | code unique |
| 19 | `user_achievements` | Badges earned | (user\_id, achievement\_id) | earned\_at | FK users, achievements |
| 20 | `xp_events` | Append-only XP ledger | `id` bigserial | amount, reason, created\_at | CHECK amount is not 0 |
| 21 | `notifications` | In-app notifications | `id` uuid | type, title, message, link, is\_read | FK user\_id (CASCADE) |
| 22 | `tutor_messages` | Tutor conversation log | `id` uuid | role, content, source, created\_at | FK user\_id, lesson\_id |

Row Level Security is enabled on every table with no policies. The API connects as the database owner, so Supabase's public REST endpoint, reachable with the anon key, returns nothing \[15\].

### 9.4 Normalization

**First normal form.** The old site kept each course as one nested JavaScript object. The migration flattened every repeating group into its own keyed table: lessons, objectives, sections, quizzes, questions and options, and tags through `course_tags`. A student's completed lessons are rows in `lesson_progress`, not an array.

**Second normal form.** Only four tables have composite keys: `course_tags`, `lesson_progress`, `attempt_answers` and `user_achievements`. In each, every non-key attribute depends on the whole key. For example, `completed_at` records when *this* user finished *this* lesson. A tag's name lives in `tags` because it depends on `tag_id` alone.

**Third normal form.** No non-key attribute depends on another non-key attribute. Courses store only `instructor_id` and `category_id`; names and icons stay in their own tables. Certificates store no holder name or course title; the verify endpoint joins them. Ratings, enrollment counts and lesson counts are computed at read time. `attempt_answers.is_correct` looks derivable from the option but is a historical fact: the key may be edited later, and an attempt keeps the grade it was given.

**BCNF.** Every determinant is a candidate key. The only non-primary determinants are unique columns (`lower(email)`, `courses.slug`, `categories.slug` and `name`, `tags.name`, `quizzes.lesson_id`, `certificates.verification_code`, `achievements.code`), and each is a candidate key.

**Anomalies removed**

| Anomaly | In an unnormalized design | In this schema |
| --- | --- | --- |
| Insertion | A new track could not exist until it had a course, because its name lived in each course row. | `categories` rows exist on their own. |
| Update | Renaming an instructor meant editing every course and certificate row that copied the name. | The name is stored once in `users`; everything else joins it. |
| Deletion | Deleting a student's last attempt could erase the only record of a question's text. | Questions live in `questions`; attempts only reference them. |

**Deliberate denormalization.** `users.xp`, `current_streak`, `longest_streak` and `last_active_date` can be derived from `xp_events`. They are cached because the leaderboard, header and recommender would otherwise sum the ledger on every request. They change only inside `GamificationService.reward()`, in the same transaction that inserts the ledger row, so the cache and the ledger cannot disagree, and the totals can be rebuilt with one `SUM` per user.

## 10. User interface design

The interface follows a "Red vs Blue" theme taken from security team exercises: coral red marks the attacker's view and electric blue the defender's. Every screen below is a real capture of the running application with the seeded data, taken at 1440 by 900 pixels unless noted.

### 10.1 Design system

| Element | Choice | Why |
| --- | --- | --- |
| Colour | Deep navy surfaces (#090B16 to #1D2240); defend blue #4D8DFF; attack coral #FF5D5D; success green #3EE0A0 | Dark surfaces suit long reading sessions; the two team colours carry meaning, not decoration |
| Type | Bricolage Grotesque (headings), Geist (body), JetBrains Mono (code, codes and keys) | A distinctive display face with a highly legible body face |
| Components | One shared library (`ui.jsx`): Button, Field, Modal, Tabs, Badge, Ring, ProgressBar, AnimatedNumber, EmptyState | Every page looks and behaves the same way |
| Motion | Framer Motion: page cross-fades, animated tabs and progress, XP count-ups, level-up screen | Motion confirms an action; all of it is switched off when the operating system asks for reduced motion |
| Navigation | Side navigation by role, a search box and a Ctrl+K command palette | Any page or course is two keystrokes away |

### 10.2 Screens

&#91;image: Landing page\]

*Figure 7. Landing page. The hero shows the same attack from both sides (SQL injection, XSS, weak passwords) and flips between red and blue.*

&#91;image: Sign-in page\]

*Figure 8. Sign-in page with inline validation and the "Two sides to every lesson" panel.*

&#91;image: Course catalog\]

*Figure 9. Course catalog with search, track pills, level and sort filters, and paginated course cards.*

&#91;image: Course page\]

*Figure 10. Course page: progress, rating, instructor, learning outcomes and TF-IDF similar courses. The syllabus below it is drawn as a mission map.*

&#91;image: Student dashboard\]

*Figure 11. Student dashboard: level ring, XP, streak, resume card, statistics and AI recommendations.*

&#91;image: Lesson player\]

*Figure 12. Lesson player with the mission-map outline, objectives, reading progress and the "Ask the tutor" button.*

&#91;image: Command palette\]

*Figure 13. Ctrl+K command palette searching courses from any page.*

&#91;image: Leaderboard\]

*Figure 14. Public leaderboard ranked by XP, with level and streak.*

&#91;image: Certificate verification\]

*Figure 15. Public certificate verification page, open to anyone with the code.*

&#91;image: Instructor studio\]

*Figure 16. Instructor studio: own courses with their review status, and course analytics.*

&#91;image: Course editor\]

*Figure 17. Course editor: lessons and quizzes of an instructor's own published course.*

&#91;image: Admin console overview\]

*Figure 18. Admin console overview: platform KPIs and charts, each with a table view.*

&#91;image: Dashboard on a phone\]

*Figure 19. Student dashboard on a 390-pixel phone screen, with the navigation in a drawer.*

## 11. Frontend implementation

The frontend is a React 19 single-page app built with Vite. Each of its 14 pages is lazy-loaded, and all of them share one component library, one API client and one authentication context. Server state lives in a custom `useApi` hook. Shared client state (the signed-in user, the command palette) lives in two React contexts.

&#91;image: Frontend navigation\]

*Figure 20. Frontend navigation: public, guest-only, signed-in, staff-only and admin-only routes, with the guards between them.*

&#91;image: Component tree\]

*Figure 21. Component tree: providers, layout, guards, pages and shared building blocks.*

| Concept | Where it is used |
| --- | --- |
| Components | 14 pages; 11 shared component files, among them `ui.jsx` (Button, Field, Modal, Tabs, Badge, Ring, ProgressBar, AnimatedNumber, EmptyState), `MissionMap`, `QuizPanel`, `TutorDrawer`, `CommandPalette`, `RewardLayer`, `CourseCard` and `charts.jsx` |
| Props | Every component, for example `CourseCard({ course, progress })` and `MissionMap({ lessons, currentId, linkable, compact })` |
| State | `useState` for local UI state; `useApi` for server data; a `switching` flag keeps the old lesson on screen while the next one loads |
| Hooks | Built-in hooks throughout; custom `useApi`, `useDocumentTitle` and a debounced search hook; Framer Motion's `useIsPresent` and `useReducedMotion` |
| Context | `AuthProvider` (user, login, register, logout, refresh) and `CommandPaletteProvider` (open, close) |
| Routing | React Router 7 with nested layouts, lazy pages, a 404 route and a 403 page; idle-time prefetch of common pages |
| Forms | react-hook-form for sign-in, registration, profile and course details; controlled forms for the lesson and quiz editors |
| Validation | Zod schemas that mirror the server DTOs, so most mistakes are caught before any request |
| API integration | One axios instance that attaches the JWT and signs the user out on any 401 |
| Reusable components | Every page builds on `ui.jsx`; charts share one `ChartFrame` that offers a table view |

### 11.1 API client with JWT interceptors

```javascript
export const api = axios.create({ baseURL: API_URL, timeout: 60_000 })

api.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use((res) => res, (err) => {
  if (err.response?.status === 401 && tokenStore.get() && !isLogin) {
    tokenStore.clear()
    onUnauthorized?.()   // AuthContext signs out and redirects to /login?next=
  }
  return Promise.reject(err)
})
```

### 11.2 Protected routes

The guard checks sign-in and role. A page that is playing its exit animation never redirects; without that check, signing out on a protected page produced an endless redirect loop during development.

```javascript
export function ProtectedRoute({ roles, children }) {
  const { user, ready } = useAuth()
  const isPresent = useIsPresent()
  if (!ready) return <Spinner label="Checking your session" />
  if (!user && !isPresent) return null
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(path)}`} replace />
  if (roles && !roles.includes(user.role)) return <Forbidden roles={roles} />
  return children ?? <Outlet />
}
```

### 11.3 Client-side validation

```javascript
// Mirrors the server's RegisterDto rules
const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(100),
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'Use at least 8 characters').max(72)
    .regex(/[a-z]/, 'Add a lowercase letter').regex(/[A-Z]/, 'Add an uppercase letter')
    .regex(/\d/, 'Add a number'),
})
```

### 11.4 Interaction features

| Feature | Implementation |
| --- | --- |
| Interactive quiz | One question at a time; keys 1 to 9 or A to H answer, Enter and arrows move; a skip option; a score dial that counts up; explanations per question. The whole attempt is still graded by the server in one request. |
| Mission map | Lessons drawn as a path of nodes with an animated line; the current lesson pulses. Used on the course page and in the lesson outline. |
| Command palette | Ctrl+K (Cmd+K on Mac) opens a search over the role's pages and, after a 160 ms pause, the course catalog; arrows and Enter navigate. |
| Reward moments | An event bus (`announceRewards`) carries XP, badges and level changes from API responses to a reward layer: an XP chip, badge cards and a full-screen level-up. |
| Page transitions | `AnimatePresence` cross-fades pages; lessons inside one course share a key, so moving between them does not reload the shell. |
| Accessibility | Skip link, labelled inputs, `role="alert"` errors, focus kept inside dialogs, Escape closes dialogs, a table view for every chart, and `MotionConfig reducedMotion="user"`. |

## 12. Backend implementation

The backend is a NestJS 12 application in TypeScript with 11 feature modules and 48 REST endpoints. Cross-cutting concerns are global: one middleware chain, three guards, one validation pipe and one exception filter. Feature code therefore contains only business rules.

### 12.1 Modules

| Module | Controllers expose | Main service responsibilities |
| --- | --- | --- |
| Auth | Register, login, me, change password | bcrypt hashing, timing-safe login, JWT issue |
| Users | Profile, avatar, admin user management | Profile updates, role and status changes with notification |
| Courses | Catalog, course detail, reviews, authoring, review workflow | Search and filters, ownership checks, DRAFT to PUBLISHED lifecycle |
| Learning | Enrollments, lessons, quizzes, attempts | Access checks, server-side grading, lesson and quiz authoring in transactions |
| Gamification | Leaderboard, achievements | XP ledger, levels, streaks and badges, in the caller's transaction |
| Certificates | My certificates, public verify | Unique `CH-XXXX-XXXX` codes, issued on completion |
| Notifications | List, mark read, mark all read | Writes notifications through the caller's `EntityManager` |
| Analytics | Student, instructor and admin analytics | Aggregate SQL for dashboards |
| AI | Recommendations, similar courses, tutor, evaluation | Recommender, tutor with fallback, leave-one-out evaluation |
| Storage | Used by Users and Courses | Supabase Storage or local disk; content-type sniffing and size limits |
| Health | `GET /api/health` | Database round-trip, uptime, tutor mode |

### 12.2 Request pipeline

| Stage | NestJS feature | Implementation |
| --- | --- | --- |
| 1 | Middleware | helmet security headers, CORS allow-list, request logger (method, path, status, time) |
| 2 | Guard | `ThrottlerGuard`: 120 requests a minute per IP, 10 a minute on login and register |
| 3 | Guard | `JwtAuthGuard`: verifies the bearer token and re-reads the user's role and status from the database |
| 4 | Guard | `RolesGuard`: compares the user's role with the route's `@Roles()` |
| 5 | Pipe | Global `ValidationPipe` with `whitelist`, `forbidNonWhitelisted` and `transform`; `ParseUUIDPipe` on ids |
| 6 | Controller | Maps the route to a service call; Swagger decorators document it |
| 7 | Service | Business rules, ownership checks and transactions, through dependency injection |
| 8 | Filter | `AllExceptionsFilter` turns every error into `{ statusCode, error, message, path, timestamp }` |

### 12.3 Code excerpts

**Global validation and filter** (`app.setup.ts`)

```typescript
app.use(helmet({ contentSecurityPolicy: false }));
app.enableCors({ origin: origins, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] });
app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
app.useGlobalFilters(new AllExceptionsFilter());
```

**DTO with validation rules** (`auth.dto.ts`)

```typescript
export class RegisterDto {
  @Transform(trim) @IsString() @Length(2, 100)
  fullName: string;

  @Transform(lower) @IsEmail({}, { message: 'Enter a valid email address' }) @MaxLength(255)
  email: string;

  @IsString() @Matches(STRONG_PASSWORD, { message: PASSWORD_MESSAGE })
  password: string;

  // Self-registration may choose Student or Instructor; Admin is never self-assigned.
  @IsIn([Role.STUDENT, Role.INSTRUCTOR])
  role: Role.STUDENT | Role.INSTRUCTOR = Role.STUDENT;
}
```

**Role guard** (`roles.guard.ts`)

```typescript
canActivate(context: ExecutionContext): boolean {
  const required = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [context.getHandler(), context.getClass()]);
  if (!required?.length) return true;
  const user = context.switchToHttp().getRequest().user;
  if (!user || !required.includes(user.role)) {
    throw new ForbiddenException(`This action requires one of these roles: ${required.join(', ')}`);
  }
  return true;
}
```

**Controller with a role and a validated parameter** (`courses.controller.ts`)

```typescript
@Patch('courses/:id/review')
@Roles(Role.ADMIN)
decide(@CurrentUser() admin: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ReviewDecisionDto) {
  return this.courses.review(admin, id, dto);
}
```

### 12.4 Endpoint summary

| Module | Endpoints | Public | Any signed-in user | Role or ownership restricted |
| --- | --- | --- | --- | --- |
| Health | 1 | 1 | 0 | 0 |
| Auth | 4 | 2 | 2 | 0 |
| Users | 5 | 0 | 3 | 2 (ADMIN) |
| Courses and review | 13 | 4 | 0 | 9 (STUDENT reviewer, owner, INSTRUCTOR, ADMIN) |
| Learning | 10 | 0 | 1 | 9 (enrolled STUDENT, owner, ADMIN) |
| Certificates and gamification | 4 | 2 | 2 | 0 |
| Notifications | 3 | 0 | 3 | 0 |
| AI | 5 | 1 | 1 | 3 (enrolled, owner, ADMIN) |
| Analytics | 3 | 0 | 1 | 2 (INSTRUCTOR, ADMIN) |
| **Total** | **48** | **10** | **13** | **25** |

The full reference, with parameters, bodies and error codes for every endpoint, is in Section 13.

## 13. API design and testing

The API is a JSON REST interface under `/api`, documented live with Swagger at `/api/docs`. Every one of the 16 success and failure cases below returned the expected status when run against the running API on 10 December 2026. The 63-request Postman collection automates the same kinds of case across every module, and CI runs it on every push.

### 13.1 Conventions

| Topic | Rule |
| --- | --- |
| Authentication | `Authorization: Bearer <accessToken>` from `POST /auth/login` or `/auth/register`. Only the 10 public routes work without a token. |
| Roles | `STUDENT`, `INSTRUCTOR`, `ADMIN`. A route that lists roles returns 403 for any other role. Course and lesson writes also require ownership. |
| Validation | Bodies are checked against DTOs; unknown fields are rejected and every failed rule is listed. Path ids must be UUIDs. |
| Pagination | `?page=1&limit=12` (limit 1 to 100). Paged responses are `{ items, total, page, limit, totalPages }`. |
| Rate limits | 120 requests a minute per IP; 10 a minute on login and register; 20 a minute on the tutor. Over the limit returns 429. |
| Status codes | 200, 201, 204; 400 validation or business rule; 401 not signed in; 403 wrong role, not owner or not enrolled; 404; 409 conflict; 429; 503 database down. |
| Error body | Always `{ statusCode, error, message, path, timestamp }`; `message` is a list for validation errors. Database errors are translated: unique violation 409, foreign key or check violation 400. |

&#91;image: API request flow\]

*Figure 22. API request flow: a request through middleware, guards, validation, controller, service and database, and the error path through the exception filter.*

### 13.2 Endpoint reference

Section 12.4 summarizes the 48 endpoints by module and access level. The full reference, one row per endpoint, is in Appendix G; the same endpoints are documented live in Swagger at `/api/docs`.

### 13.3 Test evidence

Each row is a real request to the running API. Response bodies are shortened.

| # | Case | Request | Expected | Actual response | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | Valid login | `POST /auth/login` with the student account | 200 and a token | 200 `{ accessToken: "eyJhbGci…", user: { fullName: "Demo Student" … } }` | Pass |
| 2 | Invalid login | `POST /auth/login` with a wrong password | 401, generic message | 401 `"Invalid email or password"` | Pass |
| 3 | Missing field | `POST /auth/register` without `fullName` | 400 listing the rule | 400 `["fullName must be longer than or equal to 2 characters", "fullName must be a string"]` | Pass |
| 4 | Unknown field | `POST /auth/login` with `isAdmin: true` | 400 | 400 `["property isAdmin should not exist"]` | Pass |
| 5 | Privilege escalation | `POST /auth/register` with `role: ADMIN` | 400 | 400 `["role must be STUDENT or INSTRUCTOR"]` | Pass |
| 6 | No token | `GET /enrollments/me` | 401 | 401 `"Authentication token is missing"` | Pass |
| 7 | Forged token | `GET /enrollments/me` with a tampered JWT | 401 | 401 `"Invalid or expired token"` | Pass |
| 8 | Wrong role | `GET /analytics/admin` as a student | 403 | 403 `"This action requires one of these roles: ADMIN"` | Pass |
| 9 | Invalid id | `GET /courses/not-a-uuid/reviews` | 400 | 400 `"Validation failed (uuid is expected)"` | Pass |
| 10 | Unknown id | `GET /lessons/00000000-…` | 404 | 404 `"Lesson not found"` | Pass |
| 11 | Create | `POST /courses` as the instructor | 201, DRAFT | 201 `{ slug: "report-test-course", status: "DRAFT" }` | Pass |
| 12 | Read | `GET /courses/:id` as the owner | 200 | 200 with category and instructor | Pass |
| 13 | Update | `PATCH /courses/:id` with a new title | 200 | 200 `{ title: "Report Test Course (edited)" }` | Pass |
| 14 | Delete, wrong role | `DELETE /courses/:id` as a student | 403 | 403 `"…roles: INSTRUCTOR, ADMIN"` | Pass |
| 15 | Delete | `DELETE /courses/:id` as the owner | 204 | 204, empty body | Pass |
| 16 | Read after delete | `GET /courses/:id` | 404 | 404 `"Course not found"` | Pass |

### 13.4 Postman collection

`docs/postman/CipherHall.postman_collection.json` holds 63 requests with 110 assertions in nine folders: Health, Auth, Catalog, Instructor, Admin, Learning, Certificates, AI, and Notifications and profile. It signs in as a student, two instructors and an admin, keeps their tokens and the ids it creates in collection variables, and walks one course through its whole life: create, add a lesson and quiz, submit, approve, enroll, study, pass the quiz, earn and verify the certificate. 24 of the requests are failure cases, among them a duplicate email (409), a weak password (400), a forged token (401), a student opening the review queue (403), a second instructor editing someone else's draft (404, because drafts stay hidden) and a review rated 6 (400). CI runs it with Newman against a fresh database seeded for the job:

```bash
npx newman@6 run docs/postman/CipherHall.postman_collection.json --env-var baseUrl=http://localhost:3000/api
```

The group should add screenshots of the Postman runner and of a Newman run to Appendix B.

## 14. Security implementation

Security is enforced on the server and repeated on the client for usability, so bypassing the React app gains nothing. The flaws of the old site (answers in the page source and scores written by the browser) are gone: grading, progress and XP happen only in the API, inside transactions. The table maps each control to the OWASP Top 10 risk it addresses \[5\].

| Control | Implementation | OWASP Top 10 (2021) |
| --- | --- | --- |
| Authentication | Email and password; HS256 JWT signed with a secret of at least 32 characters, checked at start-up | A07 Identification and authentication failures |
| Password storage | bcrypt hashes; the strong-password rule is enforced in the DTO and the form | A02 Cryptographic failures |
| Timing-safe sign-in | An unknown email is still compared against a dummy hash, so response time does not reveal which emails exist | A07 |
| Session management | Token checked on every request; the user's role and status are re-read from the database, so a suspended account or a role change takes effect immediately; the client clears the token on any 401 | A07 |
| Role-based access | Global `RolesGuard` with `@Roles()` on 25 routes; ownership checks in `CourseAccessService`; self-registration as ADMIN refused | A01 Broken access control |
| Protected endpoints | `JwtAuthGuard` is global: every route needs a token unless marked `@Public()` | A01 |
| Protected frontend routes | `ProtectedRoute` with a role check; a 403 page for the wrong role (Figure 23) | A01 |
| Input validation | DTOs and the global ValidationPipe; unknown fields rejected; UUID path parameters; parameterized SQL through TypeORM | A03 Injection |
| XSS protection | Lesson HTML sanitized on save with sanitize-html and again on render with DOMPurify; tutor answers rendered as React elements, never as raw HTML | A03 |
| Rate limiting | 120 requests a minute; 10 a minute on sign-in and registration; 20 a minute on the tutor | A07, A04 Insecure design |
| Headers and CORS | helmet on the API; CORS allow-list; Vercel sends a Content-Security-Policy, `X-Frame-Options: DENY` and related headers | A05 Security misconfiguration |
| Uploads | Type checked from the file's content, not its name; 2 MB limit; stored in object storage | A04 |
| Database | Row Level Security on every table with no policies, so Supabase's public key reads nothing; secrets only in environment variables | A01, A05 |
| Errors | One error shape; stack traces stay in the server log | A05 |

### 14.1 Timing-safe login

```typescript
const user = await this.users.createQueryBuilder('u').addSelect('u.passwordHash')
  .where('lower(u.email) = :email', { email: dto.email }).getOne();
// Compare against a dummy hash when the email is unknown, so both paths take the same time.
const ok = await bcrypt.compare(dto.password, user?.passwordHash ?? DUMMY_HASH);
if (!user || !ok) throw new UnauthorizedException('Invalid email or password');
```

### 14.2 Proof that unauthorized users are blocked

| Attempt | Layer that blocks it | Observed result |
| --- | --- | --- |
| Call a private endpoint with no token | `JwtAuthGuard` | 401 "Authentication token is missing" (Section 13.3, case 6) |
| Call it with a tampered token | `JwtAuthGuard` signature check | 401 "Invalid or expired token" (case 7) |
| Student calls an admin endpoint | `RolesGuard` | 403 "This action requires one of these roles: ADMIN" (case 8) |
| Student deletes a course | `RolesGuard` | 403 (case 14) |
| Register as ADMIN | DTO `@IsIn` rule | 400 "role must be STUDENT or INSTRUCTOR" (case 5) |
| Inject an extra `isAdmin` field | `forbidNonWhitelisted` | 400 "property isAdmin should not exist" (case 4) |
| Open a lesson without enrolling | `CourseAccessService` | 403 (Postman: "Open a lesson of a course I am not enrolled in") |
| Edit another instructor's draft | Ownership check | 404, because drafts stay hidden (Postman) |
| Instructor opens the editor of a course they do not own | `ProtectedRoute` and API ownership check | 403 page (Figure 23) |
| Save `<script>` in a lesson | sanitize-html | Script removed before storage (unit test `html.spec.ts`) |

&#91;image: 403 page\]

*Figure 23. The 403 page an instructor sees when opening the editor of a course they do not own; an update request to that course from the same account returns 403 "Only the course instructor or an administrator can modify this course".*

## 15. AI feature

CipherHall has two intelligent features. An explainable hybrid recommender puts the course a student actually took next in their top five for 64% of students, against 18% for a popularity baseline. A lesson-grounded tutor answers with Claude and falls back to local retrieval, so it never fails the student. Both run inside the NestJS API with no machine-learning library: the recommender is about 300 lines of tested TypeScript.

### 15.1 Problem

A catalog of 59 published courses in 12 tracks and 3 levels is too much to browse. Learners need a next step that fits what they studied, where they struggle and what level they reached, and they need to see why it was suggested or they ignore it. A learner stuck on a lesson also has no one to ask, and a generic chatbot may contradict what the lesson says.

### 15.2 Input

| Feature | Data | Source tables |
| --- | --- | --- |
| Recommender | Course text: title, description, tags and all lesson titles | `courses`, `course_tags`, `lessons` |
| Recommender | Level, track and popularity (rating, reviews, enrollments) | `courses`, `categories`, `reviews`, `enrollments` |
| Recommender | Learner history: enrolled courses, progress, completion, own rating | `enrollments`, `lesson_progress`, `reviews` |
| Recommender | Learner performance: average quiz score per track | `quiz_attempts` |
| Tutor | The question (3 to 1,000 characters), the lesson's title, overview, objectives and sections, and the last 10 exchanges | Request, `lessons`, `lesson_sections`, `tutor_messages` |

### 15.3 Algorithm

**Recommender.** Each course becomes a TF-IDF vector over its text, with smoothed inverse document frequency and L2 normalization \[6\]. The learner profile is the weighted centroid of the courses they took: weight 1 for a completed course, 0.5 to 1 by progress otherwise, and plus or minus 0.25 per star above or below 3. Every course the learner has not taken is then scored:

```latex
\text{score} = 0.55\,\text{content} + 0.20\,\text{weak area} + 0.15\,\text{progression} + 0.10\,\text{popularity}
```

| Component | Weight | Meaning |
| --- | --- | --- |
| Content | 0.55 | Cosine similarity between the learner profile and the course vector |
| Weak area | 0.20 | The course is in a track where the learner's quiz average is under 70% over at least 2 attempts (beginner and intermediate courses only) |
| Progression | 0.15 | 1 if the course is the next level of a track the learner completed; 0.4 for the same level |
| Popularity | 0.10 | 0.6 x Bayesian-average rating (prior 3.5, weight 5) + 0.4 x log-scaled enrollments |

The top results are diversified (at most 2 per track) and explained: each component above a threshold becomes a sentence such as "Strengthens a weak area: Cryptography (your quiz average is 58%)". A learner with no history gets a cold-start ranking of popular beginner courses. The same vectors power "similar courses" on each course page.

**Tutor.** It follows the retrieval-augmented pattern of grounding a model's answer in retrieved text \[8\]. With an Anthropic key \[16\], the system prompt holds the full lesson text and the rules: use the lesson as the main source and say when going beyond it, teach defensively, stay on topic, answer in under 200 words, and end with one question that checks understanding. Without a key, or when Claude fails, times out or declines, a retrieval engine splits the lesson into passages, ranks them by TF-IDF cosine similarity to the question, and extracts the best sentences. Below a similarity of 0.04 it says honestly that the lesson does not cover the question and lists the lesson's topics.

### 15.4 Processing

The fitted TF-IDF index is cached in memory for 5 minutes, so a recommendation request costs two SQL queries and a few thousand multiplications. The tutor client has a 20-second timeout and one retry before it falls back.

### 15.5 Integration

&#91;image: Recommender flow\]

*Figure 24. Recommender flow: dashboard, API, recommendation service, cached model, SQL features and the ranked, explained result.*

&#91;image: Tutor flow\]

*Figure 25. Tutor flow: drawer, access check, Claude Messages API, retrieval fallback and the stored conversation.*

| Feature | Request | Response |
| --- | --- | --- |
| Recommendations | `GET /api/ai/recommendations?limit=6` | `{ strategy, weights, weakAreas, items: [{ course, score, reasons, components }] }` |
| Similar courses | `GET /api/ai/similar/:courseId` | Courses with their similarity |
| Tutor | `POST /api/ai/tutor/:lessonId { question }` | `{ answer, source: "llm" or "retrieval", sources, model, latencyMs }` |
| Evaluation | `GET /api/ai/evaluation?k=5` (admin) | Model and baseline metrics |

### 15.6 Output

The dashboard shows each recommended course with its reasons (Figure 11). The tutor's answer appears in a drawer labelled "Answered by Claude" or "Answered from the lesson text (offline mode)", with the sections it came from. Answers are rendered as React elements, never as raw HTML, so a model answer cannot inject script.

### 15.7 Evaluation

**Method: leave-one-out.** For each student with at least 3 enrollments, the most recent enrollment is hidden, the profile and quiz averages are rebuilt from the rest (attempts in the hidden course are excluded), and the rank of the hidden course is recorded. A popularity baseline that ranks every course by popularity alone is scored the same way, using standard offline recommender metrics \[7\]. Results on the running system, 33 students and 59 courses:

| k | Model hit rate | Baseline hit rate | Model precision@k | Baseline precision@k | Model coverage | Baseline coverage |
| --- | --- | --- | --- | --- | --- | --- |
| 3 | 0.545 | 0.152 | 0.182 | 0.051 | 0.644 | 0.102 |
| 5 | 0.636 | 0.182 | 0.127 | 0.036 | 0.780 | 0.153 |
| 10 | 0.667 | 0.333 | 0.067 | 0.033 | 0.915 | 0.237 |

Mean reciprocal rank: model 0.432, baseline 0.174. A full evaluation run takes 50 to 65 ms.

At k = 5 the model finds the hidden course for 3.5 times as many students as the baseline, while drawing on 78% of the catalog instead of the same few popular courses. Precision falls as k grows because each student has exactly one hidden course, which is expected for leave-one-out. The main caveat is that the seeded histories are synthetic and follow track and level progressions, which favours a model that uses track and level; the same code will measure real usage once the platform has users.

&#91;image: Recommender evaluation screen\]

*Figure 26. The evaluation as admins see it in the Admin console, AI evaluation tab, at k = 5.*

| Tutor check | Result |
| --- | --- |
| Unit tests | Retrieval picks the right passage, admits uncovered topics, answers summary questions and handles empty lessons (`retrieval.spec.ts`) |
| Grounding | The source label and section list let the learner check the answer against the lesson |
| Reliability | Any Claude failure falls back to retrieval, so an AI outage never shows the student an error |

## 16. Testing

Testing runs at four levels, and every automated level runs in GitHub Actions before a deploy. On 17 December 2026 all 71 unit tests passed locally in 4.5 seconds. Functional cases TC-01 to TC-38 were run by the team during the sprints; TC-39 to TC-45, which cover the redesigned interface, were run on 10 December 2026. All 45 passed.

| Level | Tool | Size | Runs in CI |
| --- | --- | --- | --- |
| Unit | Vitest | 71 tests in 9 files | Yes |
| End-to-end | Vitest and Supertest against a real PostgreSQL | 13 tests | Yes, against a fresh database container |
| API | Postman and Newman | 63 requests, 110 assertions | Yes |
| Static analysis | oxlint on both apps | Whole code base | Yes |
| Manual UI | Browser, 3 roles, desktop and phone widths | 45 cases (below) | No |

### 16.1 Unit tests

| File | What it proves |
| --- | --- |
| `learning/quiz-grader.spec.ts` | Scores, pass or fail at the threshold, unanswered counts as wrong, unknown option rejected |
| `gamification/levels.spec.ts` | XP to level curve, rank names, progress fraction |
| `ai/engine/tfidf.spec.ts` | Tokenizing, IDF weighting, cosine similarity |
| `ai/engine/recommender.spec.ts` | Content match, weak-area boost, progression, cold start, diversity, reasons, evaluation metrics |
| `ai/engine/retrieval.spec.ts` | Tutor fallback picks the right passage, admits unknown topics, answers summary questions |
| `common/html.spec.ts` | Sanitizer removes `<script>`, event handlers and `javascript:` URLs, keeps safe formatting |
| `common/guards/roles.guard.spec.ts` | Allowed role passes, other roles get 403, routes without `@Roles` admit any signed-in user |
| `common/guards/jwt-auth.guard.spec.ts` | Missing, invalid and disabled-account tokens are rejected, public routes pass, the role comes from the database |
| `common/http-exception.filter.spec.ts` | One error shape, database errors become 4xx without leaking SQL, unknown errors become a plain 500 |

### 16.2 Functional test cases

45 functional test cases were written from the use cases. TC-01 to TC-38 cover registration and sign-in, token and role checks, the catalog, enrollment, lessons, quiz grading, certificates, course authoring and review, avatar upload and password change, recommendations, the tutor, rate limiting, notifications and responsive layout. TC-39 to TC-45 cover the redesigned interface: the command palette, the keyboard quiz, lesson transitions, sign-out, deep-link sign-in, dialog keyboard handling and reward display. All 45 passed. The full table, with steps and expected and actual results, is in Appendix H.

### 16.3 Requirement traceability

| Requirement | Covered by |
| --- | --- |
| FR-01 Register | TC-01 to TC-04 |
| FR-02 Authenticate | TC-05, TC-06, TC-08, TC-09; Section 13.3 cases 1 and 2 |
| FR-03 Profile | TC-31, TC-32; Postman "Update my profile" |
| FR-04 Catalog | TC-13, TC-39 |
| FR-05 Course details | Postman "Course detail", "Similar courses" |
| FR-06 Enroll | TC-14, TC-15 |
| FR-07 Lesson access | TC-16 |
| FR-08 Progress | TC-17 |
| FR-09 Quiz grading | TC-18, TC-19, TC-40 |
| FR-10 Gamification | TC-17, TC-45; unit tests `levels.spec.ts` |
| FR-11 Certificates | TC-20, TC-21 |
| FR-12 Reviews | Postman "Review the course", "Review with rating 6 (400)" |
| FR-13 Recommendations | TC-33; unit tests `recommender.spec.ts`; Section 15.7 |
| FR-14 Tutor | TC-34, TC-35; unit tests `retrieval.spec.ts` |
| FR-15 Authoring | TC-22, TC-24, TC-25 |
| FR-16 Submit for review | TC-26 |
| FR-17 Review decision | TC-27, TC-28 |
| FR-18 User management | TC-07, TC-30 |
| FR-19 Analytics | Postman "My analytics", "Instructor analytics", "Platform analytics" |
| FR-20 Notifications | TC-37 |

### 16.4 Validation and security testing

| Check | Result |
| --- | --- |
| Unknown body fields | 400 "property x should not exist" |
| Wrong types and ranges | 400 listing each failing rule |
| SQL injection in search (`' OR 1=1 --`) | Treated as text by parameterized queries; empty result |
| Stored XSS in lesson HTML | Stripped on the server and sanitized again in the browser |
| Disguised upload | File content checked; a non-image is rejected |
| Supabase public key | Row Level Security on every table; no data returned |

### 16.5 Usability testing

Usability was checked by the team with the three demo roles, against a checklist rather than with outside participants.

| Check | Result |
| --- | --- |
| Keyboard only | Skip link, visible focus, focus kept inside dialogs, Escape closes them, quiz and palette fully usable from the keyboard |
| Forms | Every input labelled; errors appear under the field and are announced with `role="alert"` |
| Charts | Every chart has a table view |
| Motion | Animations are disabled when the operating system requests reduced motion |
| Screen sizes | Checked at 375 px, 1024 px and 1440 px |
| Findings fixed | A sign-out redirect loop, horizontal scrolling on phones and an empty track field in the course editor were found and fixed (Section 20) |

## 17. Performance and evaluation

Every measured endpoint has a median response time under 20 ms, except the full recommender evaluation at 97 ms. All of them are well inside the 300 ms target of NFR-05. The frontend build is also within budget: no chunk is over Vite's 500 kB warning limit (Section 17.2).

### 17.1 API response times

&#91;embedded content: Measured on 10 Dec 2026: 20 timed requests per endpoint after one warm-up (8 for the evaluation and tutor), API and PostgreSQL on the same laptop\]

The only slow outlier is a 35 ms 95th percentile on the lesson endpoint, which returns the largest payload (every section of a 240-minute lesson). The evaluation reports its own computation time as 47 ms; the rest is the SQL that loads 33 learners' histories. These are local figures. A hosted deployment adds the network round trip between the user, Render and Supabase, and Render's free tier sleeps when idle, so the first request after a quiet period is slow (Section 21).

### 17.2 Frontend bundle

Each page is its own lazy-loaded chunk, so a visitor downloads only the code for the page they open. Sizes from `npm run build` (Vite 8):

| Chunk | Minified | Gzipped | Loaded when |
| --- | --- | --- | --- |
| `index` (app shell) | 62.4 kB | 19.9 kB | Every visit |
| `react` (React and router) | 257.9 kB | 81.9 kB | Every visit |
| `motion` (Framer Motion) | 180.3 kB | 62.8 kB | Every visit |
| `charts` (Recharts) | 453.1 kB | 127.9 kB | First page with a chart |
| `schemas` (Zod) | 122.9 kB | 37.2 kB | First page with a form |
| `LessonPlayer` | 59.0 kB | 21.1 kB | Opening a lesson |
| `CourseEditor` | 25.4 kB | 7.9 kB | Opening the editor |
| `Admin` | 17.0 kB | 5.8 kB | Opening the admin console |
| `Dashboard` | 12.8 kB | 4.4 kB | Opening the dashboard |
| Stylesheet | 83.2 kB | 16.4 kB | Every visit |

The build itself takes under 2 seconds. React and Framer Motion are shipped as separate files that the browser can keep cached between releases, so no chunk is over the 500 kB warning limit. This splits the first load into parts; it does not reduce the total downloaded.

### 17.3 Evaluation against the objectives

| Objective | Measure | Result |
| --- | --- | --- |
| O1 Learning loop | FR-06 to FR-09 test cases | All pass (Section 16) |
| O2 Motivation | XP, levels, streaks, badges, leaderboard | All implemented; reward screens verified |
| O3 Certificates | Issue and public verification | Pass (TC-20, TC-21) |
| O4 Recommendations | Hit rate at 5 against the baseline | 64% vs 18% (Section 15.7) |
| O5 Tutor | Works with and without the model | Retrieval answers in 2 ms server time |
| O6 Authoring | Create, edit, submit | Pass (TC-22 to TC-26) |
| O7 Administration | Review, users, analytics | Pass (TC-27 to TC-30) |
| O8 Security | Unauthorized requests blocked | 16 of 16 API cases as expected (Section 13.3) |
| O9 CI/CD | Automated tests before deploy | 71 unit, 13 e2e, 63 Postman requests in CI |

## 18. Deployment and CI/CD

The web app deploys to Vercel, the API to Render and the database and files to Supabase, all on free tiers. A GitHub Actions pipeline lints, tests and builds every push and pull request, and deploys the API only from `main` and only when every job passes.

&#91;image: Deployment and CI/CD\]

*Figure 27. Deployment and CI/CD: GitHub, Actions jobs, Render, Vercel and Supabase.*

### 18.1 Repository and branching

| Item | Practice |
| --- | --- |
| Repository | **\[Repository URL\]** with `frontend/`, `backend/`, `database/`, `docs/` and `scripts/` |
| Main branch | `main` holds the submitted code, and GitHub Actions runs the tests on every push to it |
| Work branches | `feature/<issue>-<topic>`, `fix/<issue>-<topic>`, `docs/<topic>`, short-lived, merged by pull request. This is the workflow for further work: so far every commit went straight to main |
| Commits | Conventional Commits (`feat(api): …`, `fix(web): …`, `docs: …`), for further work. The commits made so far are listed in Appendix C |
| Issues | One issue per user story, created with `scripts/github/create-issues.sh`, closed by pull requests that say `Closes #n` |

### 18.2 Environments and configuration

| Environment | Web | API | Database |
| --- | --- | --- | --- |
| Development | Vite dev server, port 5173 | `nest start --watch`, port 3000 | Local PostgreSQL or a Supabase project |
| CI | Production build | Built API started inside the job | PostgreSQL 17 service container, created and seeded per run |
| Production | Vercel, with security headers in `vercel.json` | Render web service, `render.yaml` blueprint, health check on `/api/health` | Supabase PostgreSQL through the session pooler; Supabase Storage |

Configuration comes only from environment variables, documented in `backend/.env.example` and `frontend/.env.example`. The API validates them at start-up and refuses to run with a missing or short `JWT_SECRET`. Secrets are entered in the Render and Vercel dashboards and never committed.

### 18.3 Build process

| Part | Build command | Output |
| --- | --- | --- |
| Web | `npm ci && npm run build` (Vite) | Static files in `dist/`, served by Vercel's CDN |
| API | `npm ci --include=dev && npm run build` (Nest CLI and TypeScript) | `dist/main.js`, started with `node dist/main.js` on Node.js 24 |
| Database | `npm run db:schema`, `npm run db:seed` | 22 tables, then the 60 migrated courses and demo history |

### 18.4 GitHub Actions pipeline

| Job | Steps | Purpose |
| --- | --- | --- |
| backend | `npm ci`, lint, unit tests, build, schema and seed into PostgreSQL 17, end-to-end tests, start the API, run the Postman collection with Newman | Proves the API builds, its logic is right, and every endpoint behaves as documented against a real database |
| frontend | `npm ci`, lint, production build | Proves the web app compiles |
| deploy | Runs only on a push to `main`, after both jobs pass; calls the Render deploy hook | Continuous deployment of the API; Vercel deploys the web app from its Git integration |

The pipeline is a GitHub Actions workflow \[17\]. The only secret it uses is `RENDER_DEPLOY_HOOK_URL`. The CI database password and JWT secret are throwaway values that exist only inside the run, and `NODE_ENV=test` turns off rate limiting so the Postman run can sign in many times.

### 18.5 Live deployment

| Service | URL |
| --- | --- |
| Web app | **\[Web URL\]** |
| API and Swagger | **\[API URL\]/api/docs** |
| Health check | **\[API URL\]/api/health** |

## 19. Agile process

The team ran Scrum in four one-week sprints, delivering 18 user stories worth 93 story points. The riskiest work (schema, migration, authentication) came first, and every sprint ended with a working, tested increment.

### 19.1 Team roles

| Member | Role | Owns |
| --- | --- | --- |
| **\[Member 1 name\]** | Scrum master, backend lead | NestJS modules, authentication and guards, course workflow, API docs, Postman |
| **\[Member 2 name\]** | Frontend lead | React app, routing, forms and validation, dashboards and charts, UI design |
| **\[Member 3 name\]** | Data and AI lead | Database schema and normalization, migration and seed, recommender, tutor, CI/CD and deployment |

Each member reviewed pull requests outside their own area, so everyone can explain the whole system in the viva.

### 19.2 Product backlog

| ID | User story | Priority | Points | Sprint |
| --- | --- | --- | --- | --- |
| US-01 | As a visitor, I want to register and sign in, so that my progress is saved. | Must | 5 | 1 |
| US-02 | As a developer, I want a normalized schema with the 60 old courses migrated, so that we start with real content. | Must | 8 | 1 |
| US-03 | As a user, I want to browse and search courses by track and level. | Must | 5 | 1 |
| US-04 | As an admin, I want role-based access on every endpoint, so that users only do what their role allows. | Must | 5 | 1 |
| US-05 | As a student, I want to enroll and study lessons with progress tracking. | Must | 8 | 2 |
| US-06 | As a student, I want server-graded quizzes with explanations. | Must | 5 | 2 |
| US-07 | As a student, I want XP, levels, streaks, badges and a leaderboard. | Should | 5 | 2 |
| US-08 | As a student, I want a certificate anyone can verify. | Should | 3 | 2 |
| US-09 | As an instructor, I want to create courses, lessons and quizzes. | Must | 8 | 3 |
| US-10 | As an instructor, I want to submit a course for review and see feedback. | Must | 3 | 3 |
| US-11 | As an admin, I want to approve or reject courses and manage users. | Must | 5 | 3 |
| US-12 | As a student, I want course recommendations with reasons. | Must | 8 | 3 |
| US-13 | As a student, I want to ask an AI tutor about the lesson I am reading. | Must | 5 | 3 |
| US-14 | As a user, I want dashboards and analytics for my role. | Should | 5 | 4 |
| US-15 | As a user, I want in-app notifications of important events. | Should | 3 | 4 |
| US-16 | As a user, I want to upload an avatar and edit my profile. | Could | 2 | 4 |
| US-17 | As the team, we want automated tests and CI/CD. | Must | 5 | 4 |
| US-18 | As the team, we want the app deployed with documentation. | Must | 5 | 4 |

### 19.3 Sprints and milestones

| Sprint | Goal | Stories | Points | Milestone | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Foundations: schema, migration, auth, catalog | US-01 to US-04 | 23 | M1 Foundations | Done |
| 2 | Learning loop: enroll, lessons, quizzes, gamification, certificates | US-05 to US-08 | 21 | M2 Learning loop | Done |
| 3 | Authoring, review workflow, AI | US-09 to US-13 | 29 | M3 Authoring and AI | Done |
| 4 | Dashboards, notifications, tests, CI/CD, deployment, docs | US-14 to US-18 | 20 | M4 Release and submission | Done |

After sprint 4 the interface was redesigned (the Red vs Blue theme, interactive quiz, mission map, command palette and reward moments) without changing the API.

### 19.4 Issues and project board

`scripts/github/create-issues.sh` creates the labels, the four milestones and one issue per user story with the GitHub CLI. Issues move across a project board (Todo, In progress, Done) and close through pull requests. Screenshots of the board and milestones go in Appendix C.

### 19.5 Challenges and solutions

| Challenge | Solution |
| --- | --- |
| The old content was locked inside 200 to 600 KB HTML pages | A parser that reads only the literal data, never runs the old scripts, and converts it to JSON |
| The old site let the browser write its own score | All progress, grading and XP moved to the API, inside transactions |
| Render cannot reach Supabase's IPv6-only direct host | Connect through the Supabase session pooler |
| Render's disk is wiped on every deploy | Uploads go to Supabase Storage |
| The AI service may be down during the demo | The tutor falls back to local retrieval; the recommender needs no external service |
| Rate limiting broke automated test runs | Limits are skipped only when `NODE_ENV=test` |
| Page exit animations made route guards redirect in a loop on sign-out | Guards do nothing while their page is leaving (`useIsPresent`) |

## 20. Results and discussion

CipherHall meets all 20 functional and 13 non-functional requirements. The most important result is structural: the server now owns every grade, score and certificate, so the cheating the old site allowed is no longer possible. The results also show where the evidence is weaker than it looks.

**What worked well**

- **Moving trust to the server.** Grading, XP and certificates run in database transactions behind role and ownership checks. Hidden answer keys, forged tokens, escalated roles and injected fields were all rejected in testing (Sections 13.3 and 14.2).
- **A simple, explainable model beat the baseline clearly.** The hybrid recommender's 64% hit rate at five is 3.5 times the popularity baseline's 18%, it covers 78% of the catalog, and every suggestion says why. A large language model was used only where language matters, in the tutor.
- **Graceful degradation.** With no API key the tutor still answers from the lesson in 2 ms of server time, so a demo or an outage never shows the student an error.
- **Speed.** Medians under 20 ms leave a wide margin below the 300 ms target.

**What the evidence does not show**

- **The recommender was evaluated on synthetic histories.** The seed generates learners who follow track and level progressions, which suits a model that uses track and level. The 64% figure shows the model works as designed; it is not proof that real learners would follow its suggestions. Only a live A/B test can show that.
- **The tutor's answer quality was not measured.** Tests prove that retrieval finds the right passage and that the fallback works, but no set of questions was graded for the accuracy of Claude's answers.
- **Usability was checked by the team, not by outside users.** A study with a standard questionnaire such as SUS would give a defensible usability score.
- **Performance was measured locally.** The hosted stack adds network latency and the free tier's cold starts, which the figures in Section 17 do not include.

**Problems found and fixed during testing**

| Problem | Cause | Fix |
| --- | --- | --- |
| Signing out on a protected page built an endlessly nested `/login?next=` URL | The leaving page's guard kept redirecting during its exit animation | Guards do nothing while their page is leaving |
| Signing out landed on the sign-in page instead of the home page | Two state updates rendered separately | Sign-out updates the user and the route in one transition |
| Pages scrolled sideways on 375 px phones | Grid columns grew to fit long content | Grid columns with a zero minimum width |
| The course editor showed an empty track field | The form set its value before the track list loaded | The value is set again once the tracks arrive |
| The level-up screen hid the XP and badge cards | Stacking order | Cards placed above the overlay |

## 21. Limitations

| Limitation | Effect |
| --- | --- |
| Recommender evaluated on synthetic data | The measured quality may not match real learners (Section 20) |
| Render free tier sleeps after inactivity | The first request after a quiet period takes several seconds |
| JWT kept in `localStorage` with no refresh token | A successful XSS attack could read it; sessions end when the token expires (7 days in production) |
| No email delivery | Notifications are in-app only; there is no password reset by email |
| Multiple-choice quizzes only | No practical labs or free-text answers, which matter in security training |
| Tutor quality depends on an external model | Without a key, answers are extracts from the lesson rather than explanations |
| English only | No localization |

## 22. Future enhancements

| Enhancement | Benefit | Builds on |
| --- | --- | --- |
| Hands-on labs in isolated containers | Practice attacks and defences safely, as on hands-on platforms | Lesson sections, a new lab service |
| Online A/B test of the recommender | Real evidence of recommendation quality | The existing evaluation code and event data |
| Graded tutor benchmark | A measured accuracy for tutor answers | `tutor_messages` and lesson text |
| httpOnly refresh-token cookies | Tokens out of reach of scripts; silent session renewal | The current JWT guard |
| Email verification and password reset | Account recovery | The notifications module |
| Discussion threads per lesson | Peer help alongside the tutor | The notifications and roles model |
| Progressive web app | Offline reading of enrolled lessons | The lazy-loaded lesson player |

## 23. Conclusion

CipherHall turned a static course site that trusted the browser into a full-stack platform where the server owns every rule. It meets all nine objectives set in Section 3.4:

| Objective | Delivered |
| --- | --- |
| O1 Learning loop | Enrollment, lesson player, server-graded quizzes with per-question feedback, and progress tracking |
| O2 Motivation | XP ledger, levels, streaks, badges, a public leaderboard and animated reward moments |
| O3 Certificates | Unique codes issued on completion and a public verification page |
| O4 Recommendations | An explainable hybrid recommender with a 64% hit rate at five against an 18% baseline |
| O5 Tutor | A lesson-grounded tutor using Claude, with a retrieval fallback that always answers |
| O6 Authoring | Course, lesson and quiz editors with a submit-for-review workflow |
| O7 Administration | Review queue, user and role management, platform analytics and recommender evaluation |
| O8 Security | Global JWT and role guards, ownership checks, validation, sanitization, rate limits and Row Level Security, with blocked attempts recorded in testing |
| O9 CI/CD | 71 unit tests, 13 end-to-end tests and a 63-request Postman suite run by GitHub Actions before every deploy |

The project's main lesson is that the hard parts of a full-stack system are the rules between the layers: who may do what, which writes must succeed together, and what happens when a dependency fails. The next step is to test the platform with real learners, which would turn the recommender's offline score and the team's usability checks into evidence from real use.

## 24. References

1. Coursera. Online courses and certificates. <https://www.coursera.org>
2. edX. Online courses from universities. <https://www.edx.org>
3. TryHackMe. Hands-on cyber security training. <https://tryhackme.com>
4. Hack The Box. HTB Academy. <https://academy.hackthebox.com>
5. OWASP Foundation. OWASP Top 10: 2021. <https://owasp.org/Top10/>
6. G. Salton and C. Buckley, "Term-weighting approaches in automatic text retrieval," *Information Processing & Management*, vol. 24, no. 5, pp. 513–523, 1988.
7. J. L. Herlocker, J. A. Konstan, L. G. Terveen and J. T. Riedl, "Evaluating collaborative filtering recommender systems," *ACM Transactions on Information Systems*, vol. 22, no. 1, pp. 5–53, 2004.
8. P. Lewis et al., "Retrieval-augmented generation for knowledge-intensive NLP tasks," in *Advances in Neural Information Processing Systems 33*, 2020.
9. S. Deterding, D. Dixon, R. Khaled and L. Nacke, "From game design elements to gamefulness: defining gamification," in *Proc. 15th International Academic MindTrek Conference*, 2011, pp. 9–15.
10. N. Provos and D. Mazières, "A future-adaptable password scheme," in *Proc. USENIX Annual Technical Conference*, 1999.
11. M. Jones, J. Bradley and N. Sakimura, "JSON Web Token (JWT)," RFC 7519, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7519>
12. React documentation. <https://react.dev>
13. NestJS documentation. <https://docs.nestjs.com>
14. PostgreSQL documentation. <https://www.postgresql.org/docs/>
15. Supabase documentation: Row Level Security. <https://supabase.com/docs/guides/database/postgres/row-level-security>
16. Anthropic. Claude API documentation. <https://docs.anthropic.com>
17. GitHub Actions documentation. <https://docs.github.com/actions>

## 25. Appendices

### Appendix A. Running the project

```bash
# API
cd backend && cp .env.example .env && npm ci && npm run db:reset && npm run start:dev
# Web app (second terminal)
cd frontend && cp .env.example .env && npm ci && npm run dev
```

API at `http://localhost:3000/api` (Swagger at `/api/docs`), web app at `http://localhost:5173`. `npm run db:reset` creates the 22 tables and seeds 39 users, 60 courses, 1,915 lessons, 5,380 quiz questions, 168 enrollments, 3,118 quiz attempts, 74 reviews and 55 certificates.

| Demo role | Account |
| --- | --- |
| Student | `student@cipherhall.dev` |
| Instructor | `instructor@cipherhall.dev` |
| Admin | `admin@cipherhall.dev` |

The demo passwords are in the repository README.

### Appendix B. Postman and Newman evidence

**\[Insert screenshots: the Postman Collection Runner summary (63 requests, 110 assertions passed), one success request (Sign in as student) and one failure request (Sign in with a wrong password, 401).\]**

### Appendix C. GitHub evidence

The repository is https://github.com/muhammmad-ahmed-dev/Cipher_Hall. Its full commit history on `main`, as of 17 December 2026, before this report update:

| Commit | Date | Author | Message | Files changed |
| --- | --- | --- | --- | --- |
| `ef7e12c` | 27 Sep 2025 | Muhammad-Ahmed-CTRL | Add files via upload | 91 |
| `147d914` | 27 Sep 2025 | Muhammad-Ahmed-CTRL | Add files via upload | 61 |
| `d87a354` | 10 Dec 2026 | Abdul Hannan | Replace repository contents with CipherHall submission | 341 |
| `255af47` | 10 Dec 2026 | Muhammad Ahmed | Final submission: team details, designed report, slides and demo video | 16 |
| `7ae19b7` | 10 Dec 2026 | Muhammad Ahmed | docs: add commit history to report Appendix C | 4 |
| `6fe821a` | 10 Dec 2026 | Muhammad Ahmed | Final version: leaderboard scene in demo video, updated commit history | 4 |
| `2ba3fdb` | 17 Dec 2026 | Muhammad Ahmed | test(api): cover the global exception filter | 1 |
| `33f2166` | 17 Dec 2026 | Muhammad Ahmed | test(api): cover authentication guard rejections and role lookup | 1 |
| `77d3a7a` | 17 Dec 2026 | Muhammad Ahmed | perf(web): split React and Framer Motion out of the main bundle | 2 |

The first two commits uploaded the earlier version of CipherHall. The sprint work was developed locally and pushed as a whole in `d87a354`, so the four sprints are not visible as separate commits. Their progress is recorded in the sprint backlogs in §19.

**\[Insert screenshots: the project board, the four milestones and a green GitHub Actions run.\]**

### Appendix D. Repository structure

| Folder | Contents |
| --- | --- |
| `frontend/` | React app: `src/pages`, `src/components`, `src/context`, `src/lib`, `vercel.json` |
| `backend/` | NestJS API: one folder per module under `src/`, `test/` for end-to-end tests, `src/database/seed.ts` |
| `database/` | `schema.sql` and the migrated course data in `seed-data/courses.json` |
| `docs/` | Requirements, diagrams, database, API, AI, testing, setup, Agile and viva notes; Postman collection; report figures |
| `scripts/` | Legacy course migration and GitHub issue setup |
| `.github/workflows/` | `ci.yml` pipeline |
| `render.yaml` | Render blueprint for the API |

### Appendix E. List of figures

| Figure | Title | Section |
| --- | --- | --- |
| 1 | System architecture | 7 |
| 2 | Use case diagram | 8 |
| 3 | DFD level 0 (context) | 9.1 |
| 4a, 4b | DFD level 1, parts A and B | 9.1 |
| 5 | Entity relationship diagram (5a to 5d) | 9.2 |
| 6 | Database schema diagram | 9.3 |
| 7 to 19 | User interface screens | 10.2 |
| 20 | Frontend navigation | 11 |
| 21 | Frontend component tree | 11 |
| 22 | API request flow | 13.1 |
| 23 | 403 page for a non-owner | 14.2 |
| 24 | Recommender flow | 15.5 |
| 25 | Tutor flow | 15.5 |
| 26 | Recommender evaluation screen | 15.7 |
| 27 | Deployment and CI/CD | 18 |

All diagrams are generated from the Mermaid sources in `docs/DIAGRAMS.md`; PNG and SVG copies are in `docs/report/figures/`.

### Appendix F. Use case specifications UC-03 to UC-20

UC-01 and UC-02 are in Section 8.1. Each table gives the actor, preconditions, main flow, alternative flows and postconditions.

| UC-03 | Verify a certificate |
| --- | --- |
| Actor | Visitor (for example an employer) |
| Preconditions | Has a code such as `CH-1A2B-3C4D`. |
| Main flow | 1. Opens `/verify/<code>` or enters the code on the home page. 2. System looks it up. 3. Shows the holder, course, instructor and issue date, with print or save as PDF. |
| Alternative flows | 2a. Unknown or malformed code: "No certificate matches this code". |
| Postconditions | None. |

| UC-04 | View the leaderboard |
| --- | --- |
| Actor | Visitor (any user) |
| Preconditions | None. |
| Main flow | 1. Opens Leaderboard. 2. System lists top learners by XP with level, rank and streak; the signed-in user's row is highlighted. |
| Alternative flows | 2a. Signed-out visitor: the same list without a highlighted row. |
| Postconditions | None. |

| UC-05 | Enroll in a course |
| --- | --- |
| Actor | Student |
| Preconditions | Signed in as Student; the course is published. |
| Main flow | 1. Student clicks Enroll on a course page. 2. System creates the enrollment. 3. The page switches to Continue and opens the first lesson. |
| Alternative flows | 1a. Not signed in: redirected to sign in, then back to the course. 2a. Already enrolled: 409. |
| Postconditions | Enrollment exists; the course appears on the dashboard. |

| UC-06 | Study a lesson |
| --- | --- |
| Actor | Student |
| Preconditions | Enrolled in the course. |
| Main flow | 1. Student opens a lesson. 2. System returns sections, objectives and the course outline (shown as a mission map). 3. Student reads and clicks Mark complete. 4. System records completion and awards XP (includes UC-11). |
| Alternative flows | 2a. Not enrolled: 403 with an Enroll button. 4a. Already completed: no extra XP. |
| Postconditions | Progress and streak updated. |

| UC-07 | Take a quiz |
| --- | --- |
| Actor | Student |
| Preconditions | Enrolled; the lesson has a quiz. |
| Main flow | 1. Student answers the questions one at a time (mouse or keys 1 to 9) and submits. 2. System grades on the server against the stored key. 3. Shows the score, pass or fail, and an explanation per question. 4. Awards XP for a first pass (includes UC-11). |
| Alternative flows | 1a. A question can be skipped; questions left blank count as wrong. 3a. Failed: the student can retry; XP is given only for the first pass. |
| Postconditions | Attempt and answers stored; weak-area data updated for the recommender. |

| UC-08 | Ask the AI tutor |
| --- | --- |
| Actor | Student; Claude API as secondary actor |
| Preconditions | Can access the lesson (enrolled, owner or admin). |
| Main flow | 1. Opens the tutor drawer in a lesson. 2. Types a question. 3. System sends the lesson text and recent conversation to Claude. 4. Shows the answer, labelled "Answered by Claude". |
| Alternative flows | 3a. No API key, an error, a timeout or a refusal: the system answers from the lesson with TF-IDF retrieval and labels the source. 3b. More than 20 questions a minute: 429. |
| Postconditions | Question and answer saved in `tutor_messages`. |

| UC-09 | Get AI recommendations |
| --- | --- |
| Actor | Student |
| Preconditions | Signed in. |
| Main flow | 1. Student opens the dashboard. 2. System builds the learner's profile from enrollments, ratings and quiz scores. 3. Scores courses the learner has not taken and returns the top results with reasons. |
| Alternative flows | 2a. No history: a cold-start list of popular beginner courses. |
| Postconditions | None. |

| UC-10 | Review a course |
| --- | --- |
| Actor | Student |
| Preconditions | Enrolled in the course. |
| Main flow | 1. Picks 1 to 5 stars and writes an optional comment. 2. System saves or updates the review. 3. The instructor is notified; the student gets XP once. |
| Alternative flows | 1a. Not enrolled: 403. 2a. Already reviewed: the review is updated, no extra XP. |
| Postconditions | Course rating updated. |

| UC-11 | Earn certificate, XP and badges |
| --- | --- |
| Actor | Student (included by UC-06 and UC-07) |
| Preconditions | A lesson completion or a first quiz pass. |
| Main flow | 1. System writes an XP event and updates the cached total and streak in one transaction. 2. Checks badge rules and level thresholds. 3. If every lesson is complete, marks the enrollment complete and issues a certificate with a unique code. 4. Sends notifications; the interface shows an XP chip, badge cards and a level-up screen. |
| Alternative flows | 3a. Lessons remain: no certificate yet; progress shows how many are left. 1a. Any step fails: the whole transaction rolls back, so XP, badges and certificate never disagree. |
| Postconditions | XP, level, badges and certificate are consistent. |

| UC-12 | Manage profile |
| --- | --- |
| Actor | Student, Instructor, Admin |
| Preconditions | Signed in. |
| Main flow | 1. Edits name and bio, uploads an avatar, or changes the password. 2. System validates and saves. |
| Alternative flows | 2a. Wrong current password: 400. 2b. Avatar is not an image or is over 2 MB: 400. |
| Postconditions | Profile updated. |

| UC-13 | Create and edit a course |
| --- | --- |
| Actor | Instructor (also Admin) |
| Preconditions | Signed in as Instructor or Admin. |
| Main flow | 1. Opens Studio, then New course. 2. Enters title, description, track, level and tags. 3. System creates a DRAFT with a unique slug. 4. Instructor uploads a cover and edits details. |
| Alternative flows | 2a. Missing fields: inline errors. 4a. Not the owner: 403 page. |
| Postconditions | A draft course exists, visible only to its owner and admins. |

| UC-14 | Author lessons and quizzes |
| --- | --- |
| Actor | Instructor |
| Preconditions | Owns the course. |
| Main flow | 1. Adds a lesson with objectives and text or code sections. 2. Reorders, edits or deletes sections and lessons. 3. Builds a quiz: questions with 2 to 6 options, the correct option and an explanation. |
| Alternative flows | 1a. Unsafe HTML: stripped by the server. 3a. No correct option chosen: form error. |
| Postconditions | Lessons and quiz saved, each in one transaction. |

| UC-15 | Submit a course for review |
| --- | --- |
| Actor | Instructor |
| Preconditions | Course is DRAFT or REJECTED and has at least one lesson. |
| Main flow | 1. Clicks Submit for review. 2. Status becomes PENDING\_REVIEW. 3. Admins are notified. |
| Alternative flows | 1a. No lessons: the button is disabled and the API returns 400. |
| Postconditions | Course is in the review queue. |

| UC-16 | View course analytics |
| --- | --- |
| Actor | Instructor |
| Preconditions | Signed in as Instructor. |
| Main flow | 1. Opens Studio, then Analytics. 2. Sees enrollments over time, completion rate per course and the lessons with the lowest quiz scores. |
| Alternative flows | 1a. A student opens `/studio`: 403 page. |
| Postconditions | None. |

| UC-17 | Approve or reject a course |
| --- | --- |
| Actor | Admin |
| Preconditions | Course is PENDING\_REVIEW. |
| Main flow | 1. Opens Admin, then Review queue. 2. Previews the course. 3. Approves: status PUBLISHED, `published_at` set, instructor notified. |
| Alternative flows | 3a. Requests changes with a required note: status REJECTED, and the note is shown to the instructor. |
| Postconditions | Course published or returned to the instructor. |

| UC-18 | Manage users and roles |
| --- | --- |
| Actor | Admin |
| Preconditions | Signed in as Admin. |
| Main flow | 1. Searches or filters users. 2. Changes a role or suspends an account. 3. The user is notified; a suspended user's token stops working at once. |
| Alternative flows | 2a. Admin tries to change their own account: 400. |
| Postconditions | Role or status updated. |

| UC-19 | View platform analytics |
| --- | --- |
| Actor | Admin |
| Preconditions | Signed in as Admin. |
| Main flow | 1. Opens Admin, then Overview. 2. Sees KPIs, enrollments and completions per day, tracks, top courses, users by role and tutor usage. Each chart has a table view. |
| Alternative flows | 1a. A non-admin opens `/admin`: 403 page; the API also returns 403. |
| Postconditions | None. |

| UC-20 | Evaluate the recommender |
| --- | --- |
| Actor | Admin |
| Preconditions | Signed in as Admin. |
| Main flow | 1. Opens Admin, then AI evaluation, and picks k (3, 5 or 10). 2. System runs a leave-one-out evaluation on the enrollment history. 3. Shows HitRate@k, Precision@k, MRR and coverage for the model against a popularity baseline. |
| Alternative flows | 2a. Students with fewer than 3 enrollments are left out of the evaluation. |
| Postconditions | None. |

### Appendix G. Full endpoint reference

All 48 endpoints, grouped by module. Section 12.4 summarizes them by access level.

| Method | Path | Auth | Parameters or body | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | `/health` | Public | none | 200 status, database, uptime | 503 |
| POST | `/auth/register` | Public | fullName, email, password, role (STUDENT or INSTRUCTOR) | 201 accessToken, user | 400, 409 |
| POST | `/auth/login` | Public | email, password | 200 accessToken, user | 400, 401 |
| GET | `/auth/me` | Any | none | 200 user with level and XP | 401 |
| POST | `/auth/change-password` | Any | currentPassword, newPassword | 200 | 400 |
| GET | `/users/me` | Any | none | 200 profile | 401 |
| PATCH | `/users/me` | Any | fullName?, bio? | 200 profile | 400 |
| POST | `/users/me/avatar` | Any | multipart file (image, 2 MB max) | 201 profile | 400 |
| GET | `/users` | ADMIN | page, limit, search, role | 200 paged users | 403 |
| PATCH | `/users/:id` | ADMIN | role?, isActive? | 200 user | 400, 404 |
| GET | `/categories` | Public | none | 200 categories with counts | none |
| GET | `/courses` | Public | page, limit, search, category, level, sort | 200 paged courses | 400 |
| GET | `/courses/:slug` | Public | slug or id | 200 course with lessons | 404 |
| GET | `/courses/:id/reviews` | Public | id (UUID) | 200 reviews | 400 |
| PUT | `/courses/:id/reviews` | STUDENT | rating 1 to 5, comment? | 200 | 403 |
| GET | `/instructor/courses` | INSTRUCTOR, ADMIN | none | 200 own courses | 403 |
| POST | `/courses` | INSTRUCTOR, ADMIN | title, description, categoryId, level, tags? | 201 DRAFT course | 400 |
| PATCH | `/courses/:id` | Owner or ADMIN | any create field | 200 | 403, 404 |
| DELETE | `/courses/:id` | Owner or ADMIN | none | 204 | 403, 404, 409 |
| POST | `/courses/:id/thumbnail` | Owner or ADMIN | multipart file | 201 thumbnailUrl | 400, 403 |
| POST | `/courses/:id/submit` | Owner or ADMIN | none | 200 PENDING\_REVIEW | 400 |
| GET | `/admin/courses/pending` | ADMIN | none | 200 review queue | 403 |
| PATCH | `/courses/:id/review` | ADMIN | decision APPROVE or REJECT, note | 200 status | 400 |
| POST | `/enrollments` | STUDENT | courseId | 201 enrollment | 400, 409 |
| GET | `/enrollments/me` | Any | none | 200 courses with progress | 401 |
| GET | `/lessons/:id` | Enrolled, owner or ADMIN | none | 200 lesson, outline | 403, 404 |
| POST | `/lessons/:id/complete` | Enrolled STUDENT | none | 200 progress, XP, badges, certificate | 403 |
| GET | `/lessons/:id/quiz` | Enrolled, owner or ADMIN | none | 200 quiz (no answers for students) | 403, 404 |
| POST | `/quizzes/:id/attempts` | Enrolled STUDENT | answers \[questionId, optionId\] | 201 score, feedback, XP | 400, 403, 404 |
| POST | `/courses/:courseId/lessons` | Owner or ADMIN | title, durationMinutes, objectives?, sections | 201 lesson | 400, 403 |
| PATCH | `/lessons/:id` | Owner or ADMIN | any lesson field | 200 | 400, 403, 404 |
| DELETE | `/lessons/:id` | Owner or ADMIN | none | 204, remaining lessons renumbered | 403, 404 |
| PUT | `/lessons/:id/quiz` | Owner or ADMIN | passingScore, questions (1 to 30) | 200 quiz | 400 |
| GET | `/certificates/me` | Any | none | 200 | 401 |
| GET | `/certificates/verify/:code` | Public | code | 200 holder, course, date | 404 |
| GET | `/leaderboard` | Public | none | 200 ranked learners | none |
| GET | `/achievements/me` | Any | none | 200 badges | 401 |
| GET | `/notifications` | Any | none | 200 items, unread | 401 |
| PATCH | `/notifications/:id/read` | Any | none | 200 | 404 |
| POST | `/notifications/read-all` | Any | none | 200 | 401 |
| GET | `/ai/recommendations` | Any | limit | 200 items with reasons and scores | 401 |
| GET | `/ai/similar/:courseId` | Public | limit | 200 similar courses | 400 |
| POST | `/ai/tutor/:lessonId` | Enrolled, owner or ADMIN | question (3 to 1000 characters) | 200 answer, source, latencyMs | 403, 404, 429 |
| GET | `/ai/tutor/:lessonId/history` | Enrolled, owner or ADMIN | none | 200 conversation | 403 |
| GET | `/ai/evaluation` | ADMIN | k | 200 model and baseline metrics | 403 |
| GET | `/analytics/me` | Any | none | 200 personal statistics | 401 |
| GET | `/analytics/instructor` | INSTRUCTOR, ADMIN | none | 200 course analytics | 403 |
| GET | `/analytics/admin` | ADMIN | none | 200 platform analytics | 403 |

### Appendix H. Functional test cases TC-01 to TC-45

Each case lists the steps, the expected result, the actual result and the status. Section 16.3 maps every requirement to its cases.

| ID | Function | Input | Expected | Actual | Status |
| --- | --- | --- | --- | --- | --- |
| TC-01 | Register | Valid student details | 201, signed in, lands on dashboard | As expected | Pass |
| TC-02 | Register validation | Missing name, weak password | 400, each rule under its field | As expected | Pass |
| TC-03 | Duplicate email | An existing email | 409 "account already exists" | As expected | Pass |
| TC-04 | Register as admin | `role: ADMIN` | 400, role must be STUDENT or INSTRUCTOR | As expected | Pass |
| TC-05 | Valid login | Each demo account | 200 and JWT; role's home page | As expected | Pass |
| TC-06 | Invalid login | Wrong password | 401 "Invalid email or password" | As expected | Pass |
| TC-07 | Suspended account | Admin suspends a user, who then calls the API | 401 on the next request | As expected | Pass |
| TC-08 | No token | `GET /enrollments/me` | 401 | As expected | Pass |
| TC-09 | Forged token | Token signed with another secret | 401 "Invalid or expired token" | As expected | Pass |
| TC-10 | Wrong role | Student calls an admin route | 403 | As expected | Pass |
| TC-11 | Frontend guard | Student opens `/admin`; signed-out user opens `/dashboard` | 403 page; redirect to `/login?next=` | As expected | Pass |
| TC-12 | Invalid id | `GET /courses/not-a-uuid/reviews` | 400 "uuid is expected" | As expected | Pass |
| TC-13 | Catalog search | "network" with a level filter | Matching published courses only | As expected | Pass |
| TC-14 | Enroll | Published course | 201; course on dashboard | As expected | Pass |
| TC-15 | Enroll twice | Same course again | 409 | As expected | Pass |
| TC-16 | Lesson access | Lesson of a course not enrolled in | 403 with an Enroll button | As expected | Pass |
| TC-17 | Complete lesson | Mark complete | Progress rises; XP awarded once | As expected | Pass |
| TC-18 | Quiz grading | Submit answers | Server score, feedback per question | As expected | Pass |
| TC-19 | Answer key hidden | Student requests a quiz | No `isCorrect` or explanations in the response | As expected | Pass |
| TC-20 | Certificate | Complete every lesson | Code issued, notification sent | As expected | Pass |
| TC-21 | Verify certificate | A real code, then a fake one | Details shown; "No certificate matches" | As expected | Pass |
| TC-22 | Create course | Instructor creates a course | 201 DRAFT, unique slug | As expected | Pass |
| TC-23 | Not owner | Instructor edits another's course | 403 | As expected | Pass |
| TC-24 | Lesson XSS | Section with `<img onerror>` | Handler stripped on save | As expected | Pass |
| TC-25 | Invalid section kind | Kind `IMAGE` | 400 "must be TEXT, CODE" | As expected | Pass |
| TC-26 | Submit empty course | No lessons | 400; button disabled | As expected | Pass |
| TC-27 | Reject without note | Empty note | 400 note required | As expected | Pass |
| TC-28 | Approve | Pending course | PUBLISHED; instructor notified | As expected | Pass |
| TC-29 | Delete with students | Instructor deletes an enrolled course | 409, admin only | As expected | Pass |
| TC-30 | Admin self-change | Admin changes own role | 400 | As expected | Pass |
| TC-31 | Avatar upload | PNG under 2 MB; then a text file named .png | 201; 400 "Only PNG, JPEG, WEBP or GIF" | As expected | Pass |
| TC-32 | Change password | Wrong current password, then the right one | 400; then 200 and the new password works | As expected | Pass |
| TC-33 | Recommendations | Student opens the dashboard | Ranked courses with reasons | As expected | Pass |
| TC-34 | Tutor offline | No API key; question about the lesson | Answer from the lesson, labelled offline | As expected | Pass |
| TC-35 | Tutor summary | "What is the main idea of this lesson?" | Overview and objectives | As expected | Pass |
| TC-36 | Rate limit | 11 logins in a minute (production mode) | 429 | As expected | Pass |
| TC-37 | Notifications | Click a notification | Opens a real page, no 404 | As expected | Pass |
| TC-38 | Responsive | Pages at 375 and 1024 px | No horizontal scroll; drawer on mobile | As expected after a fix (Section 20) | Pass |
| TC-39 | Command palette | Ctrl+K, type "xss", Enter | Matching courses listed; Enter opens the first | As expected (Figure 13) | Pass |
| TC-40 | Keyboard quiz | Answer with keys 1 to 4, Enter to move, submit | Each key selects; score dial shows the server's score | As expected | Pass |
| TC-41 | Lesson to lesson | Click Next lesson | New lesson cross-fades in; no blank loading screen | As expected | Pass |
| TC-42 | Sign out | Sign out on a protected page | Lands on the home page | As expected after a fix (Section 20) | Pass |
| TC-43 | Deep-link sign-in | Open a course while signed out, sign in | Returns to that course | As expected | Pass |
| TC-44 | Dialog keyboard | Open the delete dialog, press Escape | Dialog closes; nothing deleted | As expected | Pass |
| TC-45 | Reward display | Reward event with XP, a badge and a level change | XP chip, badge card and level-up screen, in that stacking order | As expected | Pass |
