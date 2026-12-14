# AutoTrack

AutoTrack is a web app for one auto repair shop: mechanics manage customers, vehicles, and repair jobs, while customers log in to view the status of repairs linked to their own account.

**Team:** Rohan Kumar and Patrick Tarumbwa

- [Product Requirements Document](docs/PRD.md)
- [Claude Code instructions](CLAUDE.md)

## Features

- **Mechanics** log in to a dashboard with four tabs:
  - Repairs: count cards, status filter, create work orders (`WO-0001`, ...), assign to me, and move Pending → In Progress → Completed (final).
  - Vehicles: register vehicles and link them to an owner.
  - Customers: search, add, edit, and delete customers (a customer who still owns vehicles can't be deleted).
  - Mechanics: each mechanic's count of active repairs, and the repairs assigned to them.
- **Customers** log in to a read-only view of their vehicles and repairs, showing status, estimate, and expected completion, with a details page for each repair. The API returns only their own records.

## Tech stack

Node 20 + Express 5, MongoDB + Mongoose, JWT + bcrypt, React 18 + Vite, Jest + Supertest, Vitest + React Testing Library, Playwright, ESLint + Prettier. The repo is an npm workspaces monorepo (`backend/`, `frontend/`).

## Setup

Prerequisites: Node.js 20.19 or newer (see `.nvmrc`) and a local MongoDB server (for example MongoDB Community Server, or `docker run -d -p 27017:27017 mongo:7`).

```bash
git clone https://github.com/rohannes220/AutoTrack.git
cd AutoTrack
npm install

# Backend configuration
cp backend/.env.example backend/.env
# then edit backend/.env: set JWT_SECRET to a long random string;
# MONGODB_URI defaults to mongodb://localhost:27017/autotrack
```

## Seed the database

```bash
npm run seed
```

This **deletes all AutoTrack data** in `MONGODB_URI` and loads the demo data: 5 mechanics, 20 customers, 20 vehicles, and 22 repairs across every status and category, some unassigned. It refuses to run with `NODE_ENV=production`.

### Demo logins

| Role | Email | Password |
| --- | --- | --- |
| Mechanic | `alex.rivera@autotrack.dev` | `mechanic-demo-1` |
| Customer | `jordan.lee@autotrack.dev` | `customer-demo-1` |

Every other seeded account (for example `sam.patel@autotrack.dev` or `morgan.blake@autotrack.dev`) uses the password `autotrack-demo-1`. The demo accounts are defined in `backend/src/seed/seedData.js`.

## Run the app

```bash
npm run dev
```

This starts the API on http://localhost:3000 and the web app on http://localhost:5173 (Vite proxies `/api` to the API). Open http://localhost:5173, choose **Customer** or **Mechanic**, and log in with a demo account.

## Tests

| What | Command |
| --- | --- |
| Backend unit + integration (in-memory MongoDB) | `npm run test:backend` |
| Frontend (Vitest) | `npm run test:frontend` |
| Everything except E2E | `npm test` |
| End-to-end (Playwright) | `npx playwright install chromium` once, then `npm run test:e2e` |
| Lint / format check | `npm run lint` / `npm run format:check` |

The backend tests and the E2E tests start their own in-memory MongoDB (`mongodb-memory-server` downloads a MongoDB binary the first time). The E2E run starts a seeded test API on port 3101 and the web app on port 5174, so it never touches your development database.

GitHub Actions (`.github/workflows/ci.yml`) runs lint, the format check, the frontend tests and build, the backend tests with coverage, and then the E2E tests on every pull request and every push to `master`.

The E2E spec (`e2e/repair-status.spec.js`) covers both roles: the mechanic logs in, registers a vehicle, creates a work order, assigns it, and sets it to In Progress; the customer then logs in and sees that status, and can't reach another customer's repair.

## API

All endpoints are listed in [PRD §8](docs/PRD.md#8-api-endpoints). Every non-login endpoint needs `Authorization: Bearer <token>` from `POST /api/auth/mechanic/login` or `POST /api/auth/customer/login`. Customer routes live under `/api/me/...` and are always scoped to the logged-in customer on the server.

## Project layout

```
backend/   Express API: routes -> controllers -> services -> models; seed/ for demo data
frontend/  React app: pages/, components/, context/ (auth session), services/apiClient.js
e2e/       Playwright specs
docs/      PRD, implementation plans, Claude Code session logs, HW5 material
.claude/   Claude Code settings, hooks, and skills (/add-feature, /seed-db)
```
