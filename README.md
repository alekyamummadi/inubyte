# Event Ticket Booking System

Monorepo setup for the Incubyte Event Ticket Booking System TDD kata.

## Stack

- Backend: Node.js, TypeScript, Express, Prisma, SQLite
- Backend tests: Jest, ts-jest, Supertest
- Frontend: React, Vite, TypeScript, Tailwind CSS

SQLite is used as a persistent local database; no in-memory database is configured.

## Initial setup

```powershell
git init
npm install
Copy-Item backend\.env.example backend\.env
npm run db:generate
npm run db:migrate --workspace backend -- --name init
npm test
```

The test runner is ready for feature tests. No application routes, services, or UI
features are included in this initial setup.
