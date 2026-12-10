# CipherHall

Cybersecurity e-learning platform: React 19 + NestJS + PostgreSQL (Supabase), with an explainable AI course recommender and a lesson-grounded AI tutor. CS-301L full-stack lab project.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Student | student@cipherhall.dev | Student@123 |
| Instructor | instructor@cipherhall.dev | Instructor@123 |
| Admin | admin@cipherhall.dev | Admin@12345 |

## Quick start

```bash
cd backend && cp .env.example .env && npm ci && npm run db:reset && npm run start:dev
cd frontend && cp .env.example .env && npm ci && npm run dev
```

API: http://localhost:3000/api (Swagger at /api/docs) · Web: http://localhost:5173

## Documentation

- [Integration checklist](docs/INTEGRATION_CHECKLIST.md): every guideline item mapped to code
- [Requirements and use cases](docs/REQUIREMENTS.md) · [Diagrams](docs/DIAGRAMS.md) · [Database](docs/DATABASE.md)
- [API](docs/API.md) · [AI](docs/AI.md) · [Testing](docs/TESTING.md)
- [Setup and deployment](docs/SETUP_AND_DEPLOY.md) · [Agile](docs/AGILE.md) · [Viva notes](docs/VIVA_NOTES.md)
