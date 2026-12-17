# CipherHall

Cybersecurity e-learning platform: React 19 + NestJS + PostgreSQL (Supabase), with an explainable AI course recommender and a lesson-grounded AI tutor. CS-301L full-stack lab project.

**Live:** https://cipher-hall.vercel.app (API: https://cipherhall-api-vswy.onrender.com/api/docs). The free API server sleeps when idle, so the first request can take up to a minute.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Student | student@cipherhall.dev | Student@123 |
| Instructor | instructor@cipherhall.dev | Instructor@123 |
| Admin | admin@cipherhall.dev | Admin@12345 |

## Quick start

Requirements: Node.js 20+ (CI and Render use Node 24) and PostgreSQL 17 for the backend database.

```bash
# API (http://localhost:3000/api, Swagger at /api/docs)
cd backend
cp .env.example .env        # set DATABASE_URL and a 32+ character JWT_SECRET
npm ci
npm run db:reset            # apply database/schema.sql and seed demo data
npm run start:dev

# Web (http://localhost:5173)
cd frontend
cp .env.example .env        # VITE_API_URL defaults to http://localhost:3000/api
npm ci
npm run dev
```

## Project structure

| Path | Contents |
|---|---|
| `backend/` | NestJS REST API: auth, courses, learning, gamification, certificates, notifications, analytics, AI, storage, health |
| `frontend/` | React + Vite single-page app (see [frontend/README.md](frontend/README.md)) |
| `database/` | `schema.sql` and seeded course catalog (`seed-data/courses.json`) |
| `docs/` | Requirements, diagrams, API, database, AI, testing, deployment, viva notes, Postman collection and report |
| `scripts/` | Helper scripts for GitHub issues, legacy migration and Postman collection generation |
| `.github/workflows/ci.yml` | CI/CD: backend lint/unit/build/e2e/Newman, frontend lint/unit/build, Render deploy hook |

## Testing

```bash
# Backend (from backend/)
npm run lint          # oxlint
npm test              # Vitest unit tests
npm run build         # Nest build
npm run test:e2e      # Supertest e2e tests (needs a seeded PostgreSQL; npm run db:reset first)

# Frontend (from frontend/)
npm run lint          # oxlint with React rules
npm test              # Vitest unit tests
npm run build         # production Vite build
```

CI runs all of the above on every push and pull request; the Postman collection is exercised with Newman against the seeded API. See [docs/TESTING.md](docs/TESTING.md) for the test matrix and manual test cases.

## Documentation

- [Integration checklist](docs/INTEGRATION_CHECKLIST.md): every guideline item mapped to code
- [Requirements and use cases](docs/REQUIREMENTS.md) · [Diagrams](docs/DIAGRAMS.md) · [Database](docs/DATABASE.md)
- [API](docs/API.md) · [AI](docs/AI.md) · [Testing](docs/TESTING.md)
- [Setup and deployment](docs/SETUP_AND_DEPLOY.md) · [Agile](docs/AGILE.md) · [Viva notes](docs/VIVA_NOTES.md)
