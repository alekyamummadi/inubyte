# Event Ticket Booking System

An Incubyte assessment kata built as a TypeScript monorepo. The backend uses Express, Prisma, and a persistent SQLite database. The frontend is a React SPA built with Vite and Tailwind CSS.

## Requirements

- Node.js 20 or newer
- npm

## Setup (Command Prompt)

Run these commands from the repository root:

```cmd
npm install
if not exist backend\.env copy backend\.env.example backend\.env
```

Edit `backend\.env` and replace the example `JWT_SECRET` with a unique, long random value. Keep `.env` local; it is ignored by Git.

Generate Prisma Client and apply the initial migration:

```cmd
npm run db:generate
npm run db:migrate --workspace backend -- --name init
```

The application database is persistent at `backend\prisma\ticket-booking.db`. Jest uses a separate persistent SQLite file, `backend\prisma\test.db`, and applies migrations before running. Tests do not use an in-memory database or the application database.

## Run locally

Open two Command Prompt windows at the repository root.

Backend:

```cmd
npm run dev --workspace backend
```

Frontend:

```cmd
npm run dev --workspace frontend
```

Open the Vite URL printed in the frontend terminal (normally `http://localhost:5173`). Vite proxies `/api` requests to the backend at `http://localhost:3000`.

To access admin controls, register a user, then promote that account's `role` to `ADMIN` in the local database with Prisma Studio:

```cmd
npx prisma studio --schema backend\prisma\schema.prisma
```

## Tests and builds

Run the backend and frontend suites:

```cmd
npm run test:all
```

Run typechecks and production builds:

```cmd
npm run typecheck
npm run typecheck:frontend
npm run build:backend
npm run build:frontend
```

The backend test script migrates the isolated test database before Jest. Frontend component tests use Vitest, jsdom, and React Testing Library.

## API overview

| Area | Endpoint |
| --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login` |
| Events | `POST /api/events`, `GET /api/events`, `GET /api/events/search`, `PUT /api/events/:id`, `DELETE /api/events/:id` |
| Ticket inventory | `POST /api/events/:id/book`, `POST /api/events/:id/add-seats` |
| Bookings | `GET /api/bookings/me`, `POST /api/bookings/:id/cancel` |
| Health | `GET /api/health` |

Protected endpoints require `Authorization: Bearer <JWT>`. Event creation, update, deletion, and seat addition require the `ADMIN` role. Booking uses an atomic conditional seat decrement; booking cancellation and seat restoration run transactionally.

## Screenshots

Replace these placeholders with captured screenshots before submission:

<!-- Screenshot placeholder: Registration and login pages -->
<!-- Screenshot placeholder: Events dashboard and search filters -->
<!-- Screenshot placeholder: Booking quantity dialog and My Bookings -->
<!-- Screenshot placeholder: Admin event management controls -->

## Test report

Latest local verification:

- Backend: 6 Jest suites passed, 52 tests passed.
- Frontend: 2 Vitest files passed, 9 tests passed.
- Backend and frontend TypeScript checks passed.
- Backend TypeScript build and frontend Vite production build passed.

Re-run the commands in **Tests and builds** to refresh this report after changes.

## My AI Usage

GitHub Copilot assisted with test-first implementation, refactoring, and documentation. Features were developed in RED-GREEN-REFACTOR order, with persistent SQLite used for both application and isolated test data. Review the tests and generated changes before submission.
