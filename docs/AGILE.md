# CipherHall: Agile process

Material for report section 19. Replace *Member A/B/C* with your names and registration numbers.

## Team and responsibilities

| Member | Role | Owns |
|---|---|---|
| Member A | Scrum master, backend lead | NestJS modules, auth and guards, course workflow, API docs, Postman |
| Member B | Frontend lead | React app, routing, forms and validation, dashboards and charts, UI design |
| Member C | Data and AI lead | Database schema and normalization, seed and legacy migration, recommender, tutor, CI/CD and deployment |

Everyone reviews pull requests outside their own area, so each member can explain the whole system in the viva.

## Branching strategy

- `main` is always deployable; it is protected: changes arrive only by pull request with CI green.
- Work happens on short-lived branches named `feature/<issue>-<topic>`, `fix/<issue>-<topic>` or `docs/<topic>`.
- Commits follow Conventional Commits (`feat(api): …`, `fix(web): …`, `docs: …`), so history reads as a changelog.
- A merge to `main` deploys: Vercel rebuilds the web app, and the CI deploy job triggers Render.

## Product backlog (user stories)

| ID | User story | Priority | Points | Sprint |
|---|---|---|---|---|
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

## Sprints

| Sprint | Dates | Goal | Stories | Points | Status |
|---|---|---|---|---|---|
| 1 | Week 1 | Foundations: schema, migration, auth, catalog | US-01–04 | 23 | Done |
| 2 | Week 2 | Learning loop: enroll, lessons, quizzes, gamification, certificates | US-05–08 | 21 | Done |
| 3 | Week 3 | Authoring, review workflow, AI | US-09–13 | 29 | Done |
| 4 | Week 4 | Dashboards, notifications, tests, CI/CD, deployment, docs | US-14–18 | 20 | Done |

### Sprint 1 tasks

| Task | Owner | Status |
|---|---|---|
| Design ERD and normalize to 3NF | C | Done |
| Write `schema.sql` with constraints and RLS | C | Done |
| Migration script for the old HTML courses | C | Done |
| NestJS project, config validation, global pipe and filter | A | Done |
| Register/login with bcrypt + JWT, guards and roles | A | Done |
| React scaffold, routing, AuthContext, design system | B | Done |
| Catalog page with search and filters | B | Done |

### Sprint 2 tasks

| Task | Owner | Status |
|---|---|---|
| Enrollment and lesson endpoints with access checks | A | Done |
| Quiz grading service + tests | A | Done |
| XP ledger, levels, streaks, achievements in one transaction | C | Done |
| Certificates and public verify page | A, B | Done |
| Lesson player, quiz panel, course detail | B | Done |

### Sprint 3 tasks

| Task | Owner | Status |
|---|---|---|
| Course/lesson/quiz CRUD and review workflow | A | Done |
| Instructor studio and course editor | B | Done |
| Admin review queue and user management | B | Done |
| TF-IDF recommender, explanations, evaluation | C | Done |
| Tutor with Claude and retrieval fallback | C | Done |

### Sprint 4 tasks

| Task | Owner | Status |
|---|---|---|
| Analytics endpoints and dashboards with charts | A, B | Done |
| Notifications and header bell | A, B | Done |
| Uploads with Supabase Storage | A | Done |
| Unit, e2e and Postman tests | A, C | Done |
| GitHub Actions, Render and Vercel | C | Done |
| Documentation and diagrams | All | Done |

## Milestones

| Milestone | Contents |
|---|---|
| M1 Foundations | Sprint 1 |
| M2 Learning loop | Sprint 2 |
| M3 Authoring and AI | Sprint 3 |
| M4 Release and submission | Sprint 4, report, presentation |

## Using GitHub Issues and Projects

[scripts/github/create-issues.sh](../scripts/github/create-issues.sh) creates the labels, the four milestones and one issue per user story with the `gh` CLI. Run it once after pushing the repository:

```bash
gh auth login
bash scripts/github/create-issues.sh
```

Then create a Project (board view: Todo / In progress / Done), add the issues, and close them with pull requests that say `Closes #<n>`. Screenshots of the board and milestones are good evidence for the report.

## Challenges and how they were solved

| Challenge | Solution |
|---|---|
| Old content was locked inside 200–600 KB HTML pages | A parser that reads only the literal data (never runs the old scripts) and converts it to JSON |
| Old site let the browser write its own score | All progress, grading and XP moved to the API inside transactions |
| Render cannot reach Supabase's IPv6-only direct host | Use the Supabase session pooler |
| Render's disk is wiped on deploy | Uploads go to Supabase Storage |
| AI service may be unavailable during the demo | Tutor falls back to local retrieval; recommender needs no external service |
| Rate limiting broke automated test runs | Limits are skipped only when `NODE_ENV=test` |
