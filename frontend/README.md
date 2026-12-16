# CipherHall Web

The React single-page frontend for **CipherHall**, a cybersecurity e-learning platform. Students browse and enroll in courses, read sanitized lessons, take auto-graded quizzes and earn verifiable certificates. Instructors build courses in the studio, and admins review submissions and inspect platform analytics and AI evaluation results.

## Stack

- **React 19** with React Router 7 and lazy-loaded route pages
- **Vite 8** and **Tailwind CSS 4**
- **Framer Motion** animations, **Recharts** charts (each with an accessible table view)
- **React Hook Form + Zod** forms, **Axios** REST client, **DOMPurify** for lesson HTML, **lucide-react** icons
- **Vitest** unit tests and **oxlint** static analysis

## Getting started

Requirements: Node.js 20+ (CI and Render use Node 24) and the CipherHall API running at `http://localhost:3000/api`.

```bash
npm ci
cp .env.example .env
npm run dev
```

The dev server runs at http://localhost:5173.

### Environment

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_URL` | `http://localhost:3000/api` | Base URL of the CipherHall REST API, including `/api` |

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite dev server with HMR |
| `npm run build` | Create the production bundle in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run oxlint with the React rules in `.oxlintrc.json` |
| `npm test` | Run the Vitest unit tests once |

## Project structure

```text
src/
  main.jsx            Router, lazy page imports and app providers
  pages/              Landing, catalog, course, lesson player, dashboards, admin, auth, verify
  components/         Layout, guards, CourseCard, CommandPalette, TutorDrawer, QuizPanel, charts, UI kit
  context/            AuthContext (JWT user, login/register/logout, session refresh)
  lib/                api client (axios interceptors), hooks, formatters, reward event bus
  index.css           Tailwind import and theme tokens
```

## Notes

- **Auth:** the JWT is stored in `localStorage` and attached by the axios request interceptor. A 401 on a protected endpoint clears the token and redirects to `/login?next=...`; the same `next` path is preserved through sign-in.
- **Route guards:** `ProtectedRoute` and `GuestOnly` in `src/components/guards.jsx` enforce signed-in and role-based access in the UI, while the API enforces the same rules on every endpoint.
- **Lesson HTML:** rendered through DOMPurify as a second layer of defence after server-side sanitization.
- **Tests:** `src/lib/*.test.js` run with Vitest in the Node environment and cover formatters, the reward event bus and the API client helpers.
