# StockPilot — REST API Documentation

Base URL (local): `http://localhost:5000/api/v1`

All responses follow a consistent JSON envelope:

```json
{
  "success": true,
  "message": "Success",
  "data": {},
  "meta": { "page": 1, "limit": 20, "total": 100, "totalPages": 5 }
}
```

Errors return:

```json
{
  "success": false,
  "message": "Validation failed",
  "code": "VALIDATION_ERROR",
  "errors": [{ "field": "email", "message": "Valid email address is required" }]
}
```

Authentication uses an **HTTP-only JWT cookie** (`stockpilot_token`). Bearer tokens via `Authorization: Bearer <token>` are also accepted for API tools like Postman.

---

## Health

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/health` | Public | Service health check |

## Authentication (`/auth`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | Public | Create user, isolated business, and `ADMIN` membership |
| POST | `/auth/login` | Public | Authenticate user and set HTTP-only JWT cookie |
| POST | `/auth/logout` | Public | Clear session cookie |
| POST | `/auth/forgot-password` | Public | Generate password reset token |
| POST | `/auth/reset-password` | Public | Reset password using token |
| GET | `/auth/me` | Required | Current user, active business, role, and workspaces |
| PATCH | `/auth/profile` | Required | Update profile name/avatar or password |
| POST | `/auth/switch-business` | Required | Switch active business workspace |

## Dashboard & Smart Restock

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/dashboard/overview` | ADMIN, STAFF | Live KPIs, 14-day sales trend, category value distribution, top sellers, recent ledger, restock highlights |
| GET | `/restock/recommendations?windowDays=30` | ADMIN, STAFF | Explainable restock recommendations |

## Business Settings

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/business` | ADMIN, STAFF | Get active business details |
| PATCH | `/business` | ADMIN | Update name, currency, tax rate, invoice prefix, safety stock & lead time defaults |

## Categories (`/categories`)

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/categories` | ADMIN, STAFF | List categories with product counts |
| GET | `/categories/:id` | ADMIN, STAFF | Category details & products |
| POST | `/categories` | ADMIN | Create category |
| PATCH | `/categories/:id` | ADMIN | Update category |
| DELETE | `/categories/:id` | ADMIN | Delete category (blocked if products exist) |

## Suppliers (`/suppliers`)

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/suppliers` | ADMIN, STAFF | List suppliers |
| GET | `/suppliers/:id` | ADMIN, STAFF | Supplier details, products & purchase history |
| POST | `/suppliers` | ADMIN | Create supplier |
| PATCH | `/suppliers/:id` | ADMIN | Update supplier |
| DELETE | `/suppliers/:id` | ADMIN | Delete supplier |

## Products (`/products`)

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/products` | ADMIN, STAFF | Paginated search/filter/sort (`search`, `categoryId`, `supplierId`, `stockStatus`, `sortBy`, `sortOrder`) |
| GET | `/products/:id` | ADMIN, STAFF | Product details + recent stock movement ledger |
| POST | `/products` | ADMIN | Create product + opening inventory transaction |
| PATCH | `/products/:id` | ADMIN | Update product metadata & thresholds |
| DELETE | `/products/:id` | ADMIN | Delete (or soft-archive if referenced by sales) |

## Inventory Operations (`/inventory`)

All stock mutations execute inside a PostgreSQL transaction using `SELECT ... FOR UPDATE` row-level locks to prevent negative stock and race conditions.

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/inventory/transactions` | ADMIN, STAFF | Filterable stock movement audit ledger |
| POST | `/inventory/stock-in` | ADMIN, STAFF | Record incoming stock |
| POST | `/inventory/stock-out` | ADMIN, STAFF | Record outgoing stock with reason |
| POST | `/inventory/adjust` | ADMIN | Increase or decrease stock with audit reason |

## Sales (`/sales`)

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/sales` | ADMIN, STAFF | Paginated sales history |
| GET | `/sales/:id` | ADMIN, STAFF | Sale & printable invoice details |
| POST | `/sales` | ADMIN, STAFF | Create multi-item sale (atomic stock deduction) |
| POST | `/sales/:id/cancel` | ADMIN | Cancel or refund sale and restore inventory |

## Notifications (`/notifications`)

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/notifications` | ADMIN, STAFF | Paginated notifications + `unreadCount` |
| PATCH | `/notifications/:id/read` | ADMIN, STAFF | Mark notification read |
| PATCH | `/notifications/read-all` | ADMIN, STAFF | Mark all notifications read |

## Reports & Export (`/reports`)

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/reports/sales?range=monthly` | ADMIN, STAFF | Daily/weekly/monthly/custom sales & profit report |
| GET | `/reports/inventory` | ADMIN, STAFF | Inventory valuation & margin report |
| GET | `/reports/export?type=sales` | ADMIN, STAFF | CSV download (`sales`, `inventory`, `low_stock`, `transactions`) |

## Team & Audit (`/members`, `/audit-logs`)

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/members` | ADMIN | List workspace members |
| POST | `/members` | ADMIN | Add/invite team member |
| PATCH | `/members/:id` | ADMIN | Update role or active status |
| DELETE | `/members/:id` | ADMIN | Remove team member |
| GET | `/audit-logs` | ADMIN | Paginated workspace audit logs |

## Socket.IO Events

Authenticate using the HTTP-only session cookie (automatically sent with `withCredentials: true`). Clients join `business:<businessId>` and `user:<userId>`.

- `notification:new` — Real-time low-stock, out-of-stock, stock-in, or sale completed alert
- `inventory:updated` — Stock balance changed
- `sale:completed` — New invoice completed
