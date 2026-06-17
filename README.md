# Fund Management API

A RESTful backend service for managing private market funds, investors, and their investment commitments. Built with TypeScript, Express, Prisma, and PostgreSQL.

## Quick Start

### Using Docker (recommended)

```bash
make up      # Build and start all services (includes Redis)
make seed    # Load sample data
make logs    # Follow API logs
make down    # Stop and remove everything
make restart # Restart API service only
make check   # Run linter + type-checker (zero-tolerance)
make clean   # Stop services and remove dist/, node_modules/
```

### Without Docker

```bash
# Prerequisites: Node.js 20+, PostgreSQL 16+, Redis 7+ (optional)

cp .env.example .env           # Edit DATABASE_URL to point to your PostgreSQL
npm install
npx prisma migrate deploy
npx prisma db seed
npm run dev                    # http://localhost:3000
```

> Redis is optional. Without a `REDIS_URL` the API skips caching and serves every request directly from the database.

## URLs

| Resource | URL |
|----------|-----|
| API base | http://localhost:3000 |
| Swagger UI | http://localhost:3000/api-docs |
| Liveness | http://localhost:3000/health |
| Readiness | http://localhost:3000/ready |

## API Endpoints

All API endpoints are versioned under `/v1`.

| Method | Path | Description | Status |
|--------|------|-------------|--------|
| GET | `/v1/funds?page=1&limit=20` | List all funds (paginated) | 200 |
| POST | `/v1/funds` | Create a new fund | 201 |
| PUT | `/v1/funds` | Update an existing fund | 200 |
| GET | `/v1/funds/:id` | Get a specific fund | 200 |
| GET | `/v1/investors?page=1&limit=20` | List all investors (paginated) | 200 |
| POST | `/v1/investors` | Create a new investor | 201 |
| GET | `/v1/funds/:fund_id/investments?page=1&limit=20` | List investments for a fund (paginated) | 200 |
| POST | `/v1/funds/:fund_id/investments` | Create an investment | 201 |

All list endpoints accept `page` (default 1) and `limit` (default 20, max 100) query parameters and return pagination metadata.

### Examples

**Create a fund:**
```bash
curl -X POST http://localhost:3000/v1/funds \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Growth Fund I",
    "vintage_year": 2024,
    "target_size_usd": 250000000.00,
    "status": "Fundraising"
  }'
```

**Create an investor:**
```bash
curl -X POST http://localhost:3000/v1/investors \
  -H "Content-Type: application/json" \
  -d '{
    "name": "CalPERS",
    "investor_type": "Institution",
    "email": "pe@calpers.ca.gov"
  }'
```

**Create an investment:**
```bash
curl -X POST http://localhost:3000/v1/funds/<fund_id>/investments \
  -H "Content-Type: application/json" \
  -d '{
    "investor_id": "<investor_id>",
    "amount_usd": 50000000.00,
    "investment_date": "2024-03-15"
  }'
```

## Data Models

### Fund
| Field | Type | Constraints |
|-------|------|-------------|
| id | uuid | Auto-generated |
| name | string | Required, max 255 characters |
| vintage_year | integer | Required, 1900 – current year + 10 |
| target_size_usd | decimal | Required, positive, max 999,999,999,999.99 |
| status | enum | `Fundraising` / `Investing` / `Closed` |
| created_at | datetime | Auto-generated |

### Investor
| Field | Type | Constraints |
|-------|------|-------------|
| id | uuid | Auto-generated |
| name | string | Required, max 255 characters |
| investor_type | enum | `Individual` / `Institution` / `Family Office` |
| email | string | Required, valid email, unique, max 255 characters |
| created_at | datetime | Auto-generated |

### Investment
| Field | Type | Constraints |
|-------|------|-------------|
| id | uuid | Auto-generated |
| investor_id | uuid | Required, FK to investor |
| fund_id | uuid | Required, FK to fund |
| amount_usd | decimal | Required, positive, max 999,999,999,999.99; cannot exceed fund target size or remaining capacity |
| investment_date | date | Required, valid calendar date in YYYY-MM-DD format, cannot be in the future |

## Error Response Format

All errors return a consistent shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request body validation failed",
    "details": [
      { "field": "vintage_year", "message": "Expected integer" }
    ]
  }
}
```

| HTTP Status | Code |
|-------------|------|
| 400 | `VALIDATION_ERROR` |
| 404 | `RESOURCE_NOT_FOUND` |
| 405 | `METHOD_NOT_ALLOWED` |
| 409 | `CONFLICT` |
| 415 | `UNSUPPORTED_MEDIA_TYPE` |
| 429 | `RATE_LIMIT_EXCEEDED` |
| 500 | `INTERNAL_SERVER_ERROR` |

## Caching

Response caching is powered by Redis (optional). Cached GET endpoints include an `X-Cache` header (`HIT` or `MISS`). Write operations (`POST`, `PUT`) invalidate affected cache entries immediately for write-then-read consistency. See [DESIGN.md](DESIGN.md) for the full caching strategy.

## Code Quality

- **TypeScript strict mode** — all strict compiler flags enabled, zero `any` usage
- **ESLint** — `@typescript-eslint/strict` ruleset, all rules set to `error`, zero warnings tolerance
- **Prettier** — consistent formatting enforced
- **Jest** — 218 tests across 25 suites (unit + integration) with 100% coverage threshold enforced (`npm run test:coverage`)
- **`make check`** — runs lint + type-check; must pass clean before committing

## Design Decisions

See [DESIGN.md](DESIGN.md) for architecture, design principles, and cloud deployment strategy.