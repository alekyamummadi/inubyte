# Event Ticket Booking System

I built this project for the Incubyte technical assessment. It covers the main ticket-booking journey: create an account, browse upcoming events, book tickets, and manage or cancel a booking. Admin users can also manage events and ticket inventory.

The project is a small TypeScript monorepo. The API is built with Express and Prisma, using SQLite for persistent storage. The web app uses React, Vite, and Tailwind CSS.

## What’s included

- Email and password registration and login, with hashed passwords and JWT authentication.
- Event creation, editing, deletion, upcoming-event listings, and search filters.
- Ticket booking with seat availability checks and a price saved at booking time.
- Booking cancellation with seat restoration.
- Admin controls for events and adding seats.
- Separate SQLite databases for the app and backend tests.

## Run it locally

You’ll need Node.js 20 or later and npm. From the repository root, run these commands in Command Prompt:

```cmd
npm install
if not exist backend\.env copy backend\.env.example backend\.env
notepad backend\.env
```

In `backend\.env`, replace the example `JWT_SECRET` with a long, unique value. Keep this file local; it is ignored by Git.

Generate Prisma Client and create the local database:

```cmd
npm run db:generate
npm run db:migrate --workspace backend -- --name init
```

The app database is stored in `backend\prisma\ticket-booking.db`. The backend test command applies migrations to a separate persistent database at `backend\prisma\test.db`, so tests don’t use or clear your app data.

Start the backend and frontend in separate Command Prompt windows, both from the repository root:

```cmd
npm run dev --workspace backend
```

```cmd
npm run dev --workspace frontend
```

Open the frontend URL shown by Vite (usually `http://localhost:5173`). Requests to `/api` are forwarded to the backend at `http://localhost:3000`.

### Trying the admin tools

Register a regular account first. To try the admin features, open Prisma Studio:

```cmd
npx prisma studio --schema backend\prisma\schema.prisma
```

Find your account in the `User` table and change its `role` from `USER` to `ADMIN`. Sign out and back in so the new role is included in your JWT.

## Run tests and builds

Run all backend and frontend tests:

```cmd
npm run test:all
```

Check types and create production builds:

```cmd
npm run typecheck
npm run typecheck:frontend
npm run build:backend
npm run build:frontend
```

Backend tests use Jest and Supertest. Frontend tests use Vitest and React Testing Library.

## API routes

Protected routes require an `Authorization: Bearer <JWT>` header. Event creation, updates, deletion, and seat additions are admin-only.

| Area | Routes |
| --- | --- |
| Authentication | `POST /api/auth/register`, `POST /api/auth/login` |
| Events | `POST /api/events`, `GET /api/events`, `GET /api/events/search`, `PUT /api/events/:id`, `DELETE /api/events/:id` |
| Tickets | `POST /api/events/:id/book`, `POST /api/events/:id/add-seats` |
| Bookings | `GET /api/bookings/me`, `POST /api/bookings/:id/cancel` |
| Health check | `GET /api/health` |

Booking checks and decrements available seats atomically. Cancellation restores seats in a database transaction.

## Screenshots

I haven’t added screenshots yet. They can be placed here before submission:

- Registration and sign-in
- Events dashboard and search
- Booking dialog and My Bookings
- Admin event management

## Verification

The current local verification completed successfully:

- Backend: 6 Jest suites, 52 tests passed.
- Frontend: 2 Vitest files, 9 tests passed.
- Backend and frontend typechecks passed.
- Backend and frontend production builds passed.

Run the commands above again after making changes to refresh these results.

## My AI Usage

I used GitHub Copilot to help write tests, implement and refactor features, and prepare this documentation. I ran the project’s tests, typechecks, and builds to verify the changes.
