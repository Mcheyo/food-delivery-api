# Food Delivery Service API

A RESTful API for a food delivery platform where customers order meals from restaurants, restaurant owners manage their menus and orders, and administrators oversee the system.

## Tech Stack

- **Runtime:** Node.js + TypeScript
- **Framework:** Express 5
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Auth:** JWT (JSON Web Tokens)
- **Validation:** Zod
- **Testing:** Jest + Supertest

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL 14+

### Installation

```bash
# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your database credentials

# Run database migrations
npx prisma migrate dev

# Seed the built-in admin account
npx prisma db seed
```

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:postgres@localhost:5432/food_delivery` |
| `JWT_SECRET` | Secret key for JWT signing | — |
| `PORT` | Server port | `3000` |
| `NODE_ENV` | Environment | `development` |

### Running

```bash
# Development (with hot reload)
npm run dev

# Production
npm run build
npm start
```

### Testing

```bash
# Run all tests
npm test

# Tests use a separate database (food_delivery_test)
# configured in .env.test
```

## Built-in Admin Account

The seed script creates a default admin account:

- **Email:** `admin@fooddelivery.com`
- **Password:** `Admin123!`

This account cannot be deleted or blocked.

## API Reference

### Authentication

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | — | Register (CUSTOMER or OWNER) |
| POST | `/api/auth/login` | — | Login, returns JWT token |
| GET | `/api/auth/me` | Any | Get current user profile |

**Register request:**
```json
{
  "email": "user@example.com",
  "password": "MyPassword1!",
  "name": "John Doe",
  "role": "CUSTOMER"
}
```

**Login response:**
```json
{
  "user": { "id": "...", "email": "...", "name": "...", "role": "CUSTOMER" },
  "token": "eyJhbGciOiJIUzI1NiIs..."
}
```

Use the token in subsequent requests:
```
Authorization: Bearer <token>
```

### Users (Admin only)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/users` | List users (paginated) |
| GET | `/api/users/:id` | Get user by ID |
| POST | `/api/users` | Create user (any role) |
| PUT | `/api/users/:id` | Update user |
| DELETE | `/api/users/:id` | Delete user |
| PATCH | `/api/users/:id/block` | Block user |
| PATCH | `/api/users/:id/unblock` | Unblock user |

### Restaurants

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/restaurants` | — | List restaurants |
| GET | `/api/restaurants/:id` | — | Get restaurant with meals |
| POST | `/api/restaurants` | OWNER, ADMIN | Create restaurant |
| PUT | `/api/restaurants/:id` | OWNER (own), ADMIN | Update restaurant |
| DELETE | `/api/restaurants/:id` | OWNER (own), ADMIN | Delete restaurant |

### Meals

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/restaurants/:restaurantId/meals` | — | List meals for restaurant |
| POST | `/api/restaurants/:restaurantId/meals` | OWNER (own), ADMIN | Create meal |
| GET | `/api/meals/:id` | — | Get meal detail |
| PUT | `/api/meals/:id` | OWNER (own), ADMIN | Update meal |
| DELETE | `/api/meals/:id` | OWNER (own), ADMIN | Delete meal |

### Orders

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/orders` | CUSTOMER | Place order |
| GET | `/api/orders` | Any auth | List orders (role-filtered) |
| GET | `/api/orders/:id` | Own/ADMIN | Get order detail |
| GET | `/api/orders/:id/history` | Own/ADMIN | Get status history |
| PATCH | `/api/orders/:id/status` | CUSTOMER, OWNER | Update order status |

**Place order:**
```json
{
  "restaurantId": "uuid",
  "items": [
    { "mealId": "uuid", "quantity": 2 },
    { "mealId": "uuid", "quantity": 1 }
  ],
  "tip": 5.00,
  "couponCode": "SAVE10"
}
```

**Order listing query params:**
- `?page=1&limit=20` — Pagination
- `?status=PLACED` — Filter by status
- `?from=2026-01-01&to=2026-12-31` — Date range filter

**Update order status:**
```json
{ "status": "PROCESSING" }
```

### Order Status Flow

```
PLACED ──→ CANCELED     (customer or owner)
  │
  └──→ PROCESSING       (owner)
         │
         └──→ IN_ROUTE   (owner)
                │
                └──→ DELIVERED  (owner)
                       │
                       └──→ RECEIVED  (customer)
```

### Coupons (Admin only)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/coupons` | List coupons |
| GET | `/api/coupons/:id` | Get coupon |
| POST | `/api/coupons` | Create coupon |
| PATCH | `/api/coupons/:id` | Update/deactivate coupon |
| DELETE | `/api/coupons/:id` | Delete coupon |

**Create coupon:**
```json
{ "code": "SAVE10", "discount": 10 }
```

## Roles & Permissions

| Action | Customer | Owner | Admin |
|--------|----------|-------|-------|
| Register | CUSTOMER only | OWNER only | via admin create |
| Browse restaurants/meals | ✓ | ✓ | ✓ |
| Manage restaurants | — | Own only | All |
| Manage meals | — | Own restaurants | All |
| Place orders | ✓ | — | — |
| View orders | Own orders | Restaurant orders | All |
| Cancel order (PLACED) | ✓ | ✓ | ✓ |
| Process/route/deliver | — | ✓ | ✓ |
| Mark received | ✓ | — | ✓ |
| Manage users | — | — | ✓ |
| Manage coupons | — | — | ✓ |

## Project Structure

```
├── prisma/              # Schema, migrations, seed
├── src/
│   ├── config/          # Environment config
│   ├── lib/             # Prisma client
│   ├── middleware/       # Auth, authorization, validation, error handling
│   ├── modules/         # Feature modules (auth, user, restaurant, meal, order, coupon)
│   ├── types/           # TypeScript declarations
│   ├── utils/           # AppError, asyncHandler
│   ├── app.ts           # Express app setup
│   └── server.ts        # Entry point
└── tests/               # Jest + Supertest functional tests
```
