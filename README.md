# SchoolBridge — School Supplies, Services & Vacancy Platform

A multi-tenant platform where schools buy supplies and services from verified vendors and post teaching/staff vacancies. Built from the technical documentation (v1.1 export, v1.3 content).

- **Public website** — marketing pages, job board, job detail, application form, application status, contact/enquiry.
- **School panel** — link vendors, raise requirements (RFQs), compare and accept quotations, track orders, pay invoices, post vacancies and manage applications, message vendors.
- **Vendor panel** — catalog management, accept school links, quote on RFQs, update order fulfilment, generate invoices, see earnings/settlements, message schools.
- **Admin panel** — school/vendor directory and verification, school–vendor links, orders, vacancy moderation, applications, enquiries, commission rules, settlements, transactions, blocks/blocklist, admin users and permissions, website CMS, audit logs, reports.

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router |
| Backend | Node.js 20, Express, TypeScript, Zod, Prisma |
| Database | PostgreSQL 16 |
| Realtime | Socket.IO notifications |
| Auth | JWT access token (memory) + rotating opaque refresh token (httpOnly cookie) |
| Files | Local disk storage with signed URLs (S3-ready env config) |
| Email | Console fallback, optional SMTP |
| Payments | Mock gateway that captures immediately (webhook-compatible) |

## Repository layout

```
.
├─ apps/
│  ├─ api/                 Express API
│  │  ├─ prisma/           schema.prisma + seed.ts
│  │  └─ src/
│  │     ├─ config/        env, db, logger, realtime
│  │     ├─ middlewares/   auth, validation, rate limit, upload, captcha
│  │     ├─ modules/       auth, admin, school, vendor, public, messages, notifications, files, health, webhooks
│  │     ├─ services/      commission, order state machine, payments, settlements
│  │     ├─ utils/         money, token, storage, email, notify, audit, ids, blocklist
│  │     ├─ jobs/          in-process scheduler
│  │     ├─ app.ts         route mounting
│  │     └─ server.ts      HTTP + Socket.IO + graceful shutdown
│  └─ web/                 React SPA (public + role-based panels)
├─ docker-compose.yml      Postgres, Redis, API, web, MailHog
└─ .env.example
```

## Getting started

### Prerequisites

- Node.js 20+
- PostgreSQL 16 (or Docker)

### 1. Install

```bash
npm install
```

### 2. Configure

```bash
cp .env.example .env   # then edit DATABASE_URL and secrets
```

Required: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (min 32 chars).

### 3. Create schema and seed demo data

```bash
npm run db:generate
npm run db:push        # or: npm run db:migrate
npm run db:seed
```

### 4. Run

```bash
npm run dev:api        # http://localhost:5000
npm run dev:web        # http://localhost:5173
```

### Docker alternative

```bash
docker compose up --build
```

Then run schema/seed inside the API container:

```bash
docker compose exec api npx prisma db push
docker compose exec api npx prisma db seed
```

## Demo accounts

Password for all: `Admin@12345`

| Role | Email |
| --- | --- |
| Super admin | `superadmin@platform.test` |
| Admin | `admin@platform.test` |
| School admin | `school@platform.test` |
| Vendor owner | `vendor@platform.test` |

Seed data includes school GVPS, vendor Sunrise School Supplies, an active link, commission rules, catalog items, and published vacancies.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev:api` | API in watch mode |
| `npm run dev:web` | Vite dev server |
| `npm run build` | Build API + web |
| `npm run typecheck` | TypeScript check both apps |
| `npm run db:generate` | Prisma client |
| `npm run db:push` | Push schema without migrations |
| `npm run db:migrate` | Create/apply dev migration |
| `npm run db:seed` | Seed demo data |

DB scripts load the root `.env` via `dotenv-cli`. On Windows, stop any running API process before `npm run build` (Prisma regenerates its engine and the DLL is locked while the server runs).

## Key flows

**Procurement:** school raises a requirement with items and size-wise quantities → sends it to linked vendors → vendor submits a quotation → school accepts → an order is created with the commission rate locked → vendor marks `IN_PRODUCTION`/`DISPATCHED` → school confirms delivery → vendor generates an invoice → school pays (mock capture) → commission, GST and vendor payable are split into ledger entries; admin generates settlements.

**Vacancies:** school posts a vacancy (published immediately or pending moderation) → public candidate applies with resume upload → candidate can track by reference code → school reviews, updates status, exports CSV.

**Commission:** resolution precedence `VENDOR > CATEGORY > GLOBAL`; types `PERCENTAGE`, `FLAT`, `SLAB`. Rate is locked per order as `commissionRateBps`; GST on commission defaults to 18%.

## API conventions

- Base: `/api/v1`
- Success: `{ "success": true, "data": ..., "meta"?: ... }`
- Error: `{ "success": false, "error": { "code", "message", "details" } }`
- Health: `GET /api/v1/health`
- Webhooks: `POST /api/v1/webhooks/payments/:provider` (HMAC `x-signature`)

## Implementation notes

These are deliberate, documented trade-offs for a single deployable codebase:

- **One React app** with role-based panels instead of separate apps; the folder structure still mirrors admin/school/vendor/public.
- **App-level tenant scoping** (all queries scoped by `schoolId`/`vendorId` from the token) instead of Postgres RLS.
- **Mock payment gateway** auto-captures payments; swap `PAYMENT_DRIVER` and the webhook handler for a real PSP.
- **In-process scheduler** for vacancy/quotation expiry and token cleanup instead of BullMQ.
- **Local disk storage** with signed file URLs; S3 env keys are reserved for a drop-in swap.
- **In-memory rate limiting**; use a Redis store for multi-instance deployments.
- Money is stored as `BigInt` paise. `BigInt.prototype.toJSON` serialises safe integers as numbers, larger values as strings.

## Security

- Helmet, CORS allow-list, request rate limits (global/auth/public-write).
- Passwords hashed with bcrypt; refresh tokens hashed at rest and rotated on use.
- Force-logout via `refreshTokenVersion`; per-entity blocks and public identifier blocklist.
- Upload size/type validation; resume downloads via short-lived signed URLs.
- Sensitive actions write audit logs with before/after snapshots.
