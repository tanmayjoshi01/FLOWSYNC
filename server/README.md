# FLOWSYNC Backend

## Setup

```bash
cd server
npm install
cp .env.example .env
npm run dev
```

Set `MONGODB_URI` to the approved development or production MongoDB database. Never commit `.env`.

The local API runs on `http://localhost:5001` and uses the `/api/v1` base path.

## Authentication

P01 uses a signed JWT in the `Authorization: Bearer <token>` header. The access token expires after 24 hours. Registration and login return `accessToken` and a public user object. Password hashes are never returned.

Logout is stateless for P01: the server validates the bearer token and returns success, but the client must discard the token. P00 refresh-session behavior is not implemented in P01.

## Endpoints

| Method | Path | Authentication | Purpose |
|---|---|---|---|
| GET | `/api/v1/health` | No | API and database status |
| POST | `/api/v1/auth/register` | No | Register a user |
| POST | `/api/v1/auth/login` | No | Login and receive a 24-hour JWT |
| GET | `/api/v1/auth/me` | Bearer | Return the current user |
| POST | `/api/v1/auth/logout` | Bearer | Confirm logout; client discards token |
| POST | `/api/v1/workspaces` | Bearer | Create a workspace; creator becomes Owner |
| GET | `/api/v1/workspaces` | Bearer | List accessible workspaces |
| GET | `/api/v1/workspaces/:workspaceId` | Bearer | Retrieve an accessible workspace |
| PATCH | `/api/v1/workspaces/:workspaceId` | Bearer, Owner | Edit a workspace |

## API Examples

### Register

```bash
curl -X POST http://localhost:5001/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Owner One","email":"owner@example.com","password":"StrongPass123!"}'
```

### Login

```bash
curl -X POST http://localhost:5001/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"owner@example.com","password":"StrongPass123!"}'
```

### Current User

```bash
curl http://localhost:5001/api/v1/auth/me \
  -H 'Authorization: Bearer <accessToken>'
```

### Create Workspace

```bash
curl -X POST http://localhost:5001/api/v1/workspaces \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <accessToken>' \
  -d '{"name":"Engineering Team","description":"Backend and frontend delivery"}'

## Test Evidence

Run:

```bash
npm test
```

Validated against an isolated local MongoDB instance:

- 8 tests passed
- 0 tests failed
- Health check
- Registration
- Duplicate email
- Login and wrong password
- Current user authentication
- Workspace isolation
- Workspace listing and editing
- Logout

The JWT test verifies a 24-hour `exp - iat` lifetime.
