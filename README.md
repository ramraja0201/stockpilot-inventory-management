# StockPilot — Full-Stack Inventory Management System

A production-ready, multi-tenant SaaS inventory management system designed for retail stores, grocery shops, warehouses, and independent online sellers.

Built with **React + Vite + TypeScript + Tailwind CSS**, **Node.js + Express + Socket.IO**, and **PostgreSQL + Prisma ORM**.

---

## Key Features

- **Authentication & Multi-Tenancy** — Secure bcrypt password hashing, JWT in HTTP-only cookies, forgot/reset password flow, profile settings, and strict tenant isolation via `BusinessMember`.
- **Role-Based Access Control (RBAC)** — `ADMIN` and `STAFF` roles enforced directly in Express middleware (not just hidden in the UI).
- **Real-Time Dashboard** — Live KPIs (products, total units, inventory valuation, today's sales, monthly revenue, low/out-of-stock counts), 14-day sales trend, inventory distribution chart, best sellers, and recent ledger.
- **Product & Category Management** — Full CRUD, unique SKU per business, search/filter/sort/pagination, stock status badges, soft archiving for sold SKUs, and protected category deletion.
- **Transactional Inventory Ledger** — Stock-in, stock-out, and stock adjustments wrapped in PostgreSQL transactions using `SELECT ... FOR UPDATE` row-level locks. Negative stock and overselling are strictly prevented.
- **Multi-Item Sales & Printable Invoices** — Cart builder, discounts (amount or percent), tax calculation, payment method recording, unique invoice numbers, printable invoices, and cancel/refund with automatic stock restoration.
- **Supplier Management** — Contact info, lead times, linked products, and delivery history.
- **Real-Time Notifications (Socket.IO)** — Private authenticated business/user channels, persistent PostgreSQL storage, read/unread tracking, and duplicate low-stock alert suppression via alert state transitions.
- **Smart Restock Intelligence** — Transparent, explainable reorder calculator driven by recent sales velocity, minimum threshold, safety stock, and supplier lead time.
- **Reports & Analytics** — Daily, weekly, monthly, and custom date-range sales reports, gross profit estimates, inventory valuation, low-stock reports, CSV export (with formula-injection protection), and print views.
- **Audit Logging** — Immutable record of business actions across products, inventory, sales, suppliers, categories, members, and settings.

---

## Technology Stack

| Layer | Technologies |
|-------|-------------|
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS, Radix/Shadcn UI primitives, Lucide React, Recharts, React Router, TanStack Query, React Hook Form, Zod, Sonner, Socket.IO Client |
| **Backend** | Node.js, Express, TypeScript, Prisma ORM, JWT, HTTP-only Cookies, bcryptjs, Socket.IO, Zod, Helmet, CORS, Express Rate Limit, Morgan |
| **Database** | PostgreSQL (Neon compatible) |
| **Testing** | Vitest, Supertest, Testing Library |
| **Deployment** | Vercel (Frontend), Render (Backend), Neon (PostgreSQL) |

---

## Architecture Overview

```mermaid
flowchart LR
    User["Browser / Client"] -->|HTTPS + HTTP-only Cookie| FE["React + Vite Frontend\n(Vercel)"]
    FE -->|REST API /api/v1| API["Express + TypeScript API\n(Render)"]
    FE <-->|WebSocket (Socket.IO)| WS["Real-Time Notification Server"]
    API --> WS
    API -->|Prisma ORM + Row Locking| DB["PostgreSQL Database\n(Neon)"]
```

### Folder Structure

```text
stockpilot/
├── backend/
│   ├── prisma/          # Schema & seed script
│   ├── src/
│   │   ├── config/      # Env validation, logger, Prisma client
│   │   ├── controllers/ # HTTP request handlers
│   │   ├── middleware/  # Auth, RBAC, validation, error handler, rate limits
│   │   ├── routes/      # REST API v1 routes
│   │   ├── services/    # Core business logic & transactions
│   │   ├── sockets/     # Authenticated Socket.IO server
│   │   ├── utils/       # ApiError, ApiResponse, JWT, bcrypt, CSV
│   │   ├── validators/  # Zod schemas
│   │   ├── app.ts
│   │   └── server.ts
│   └── tests/           # Unit & integration tests
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/  # UI primitives, charts, shared widgets
│   │   ├── contexts/    # AuthContext, SocketContext
│   │   ├── hooks/
│   │   ├── layouts/     # AuthLayout, AppLayout
│   │   ├── lib/
│   │   ├── pages/       # All application modules
│   │   ├── routes/      # Protected & role-guarded routing
│   │   ├── services/    # Axios client & typed API endpoints
│   │   ├── types/
│   │   └── validations/
│   └── tests/
├── docs/
│   ├── API.md
│   └── stockpilot-postman-collection.json
├── render.yaml
├── LICENSE
└── README.md
```

---

## Database Schema Overview

Normalized relational PostgreSQL schema with strict `businessId` scoping and indexes:

- `User`, `Business`, `BusinessMember` (`ADMIN` | `STAFF`)
- `Category`, `Supplier`, `Product`, `Inventory` (tracks `lastAlertState` to prevent duplicate alerts)
- `StockTransaction` (full audit ledger for every stock change)
- `Sale`, `SaleItem` (snapshot price/cost/name for historical accuracy)
- `Notification`, `AuditLog`

---

## Screenshots

> Add live application screenshots here after deployment:
> - Dashboard overview
> - Products & Inventory ledger
> - Create Sale & Printable Invoice
> - Smart Restock Intelligence
> - Reports & Analytics

---

## Local Development Setup

### Prerequisites
- Node.js 20+
- PostgreSQL 14+ (local or Neon cloud URL)

### 1. Clone & install dependencies

```bash
git clone https://github.com/ramraja0201/stockpilot-inventory-management.git
cd stockpilot-inventory-management

npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure environment variables

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Update `backend/.env` with your PostgreSQL `DATABASE_URL` and a strong `JWT_SECRET` (at least 32 characters).

### 3. Push schema & seed demo data

```bash
cd backend
npx prisma generate
npx prisma db push
npm run prisma:seed
```

Seeded demo credentials (for development only):
- **Admin:** `admin@stockpilot.demo` / `Admin@12345`
- **Staff:** `staff@stockpilot.demo` / `Staff@12345`

### 4. Start development servers

```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm run dev:backend

# Terminal 2 — Frontend App (http://localhost:5173)
npm run dev:frontend
```

---

## Environment Variables

### Backend (`backend/.env.example`)
| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string (Neon/local) |
| `JWT_SECRET` | Strong random signing secret (min 24 chars, use 64+ in prod) |
| `JWT_EXPIRES_IN` | Token expiration (default `7d`) |
| `COOKIE_NAME` | Session cookie name (`stockpilot_token`) |
| `COOKIE_SAME_SITE` | `lax` locally, `none` for cross-origin production |
| `COOKIE_SECURE` | `false` locally, `true` in production HTTPS |
| `FRONTEND_URL` | Allowed CORS origin(s), comma-separated |

### Frontend (`frontend/.env.example`)
| Variable | Description |
|----------|-------------|
| `VITE_API_URL` | Backend REST API base URL ending in `/api/v1` |
| `VITE_SOCKET_URL` | Backend Socket.IO origin |

---

## API Documentation

- Full endpoint reference: [docs/API.md](./docs/API.md)
- Postman collection: [docs/stockpilot-postman-collection.json](./docs/stockpilot-postman-collection.json)

---

## Testing

```bash
# Unit + HTTP layer backend tests
npm run test:backend

# Full PostgreSQL end-to-end backend tests (requires DATABASE_URL)
RUN_DB_TESTS=true DATABASE_URL="postgresql://..." npm run test:backend

# Frontend component & utility tests
npm run test:frontend
```

---

## Deployment

### 1. Database (Neon PostgreSQL)
1. Create a Neon PostgreSQL project and copy the pooled connection string (`DATABASE_URL`).
2. Push schema from `backend/`: `npx prisma db push` (or `npx prisma migrate deploy`).

### 2. Backend (Render)
1. Deploy using the included `render.yaml` blueprint (root directory: `backend`).
2. Set `DATABASE_URL` and `FRONTEND_URL` (your Vercel URL).
3. Verify `GET /health` returns `{ "status": "ok" }`.

### 3. Frontend (Vercel)
1. Import the repository with **Root Directory** set to `frontend`.
2. Set `VITE_API_URL=https://<your-render-service>.onrender.com/api/v1`.
3. Set `VITE_SOCKET_URL=https://<your-render-service>.onrender.com`.
4. `frontend/vercel.json` handles SPA route rewrites automatically.

---

## License

MIT — see [LICENSE](./LICENSE).
