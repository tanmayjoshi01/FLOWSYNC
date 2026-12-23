# FLOWSYNC Backend

## Setup

```bash
cd server
npm install
cp .env.example .env
npm run dev
```

Set `MONGODB_URI` to the approved development or production MongoDB database. Never commit `.env`.
`server/src/server.js` validates required environment variables before opening a database connection. Replace the placeholder JWT secret with a random value of at least 32 characters. Startup errors identify variable names only; secrets and connection strings are never printed.

## Atlas Development Setup

1. In MongoDB Atlas, create a dedicated development database named `flowsync-development`.
2. Create a database user with only the permissions needed for that development database (normally `readWrite` on `flowsync-development`). Do not reuse an account with Atlas project-owner privileges.
3. Add the developers' current public IP addresses to Atlas Network Access. Avoid `0.0.0.0/0` for routine development.
4. Copy the Atlas `mongodb+srv` connection string into the local, ignored `server/.env` as `MONGODB_URI`; set its database path to `flowsync-development`.
5. URL-encode reserved characters in the database username/password. Never paste the URI into chat, commit it, or use it for tests.
6. Run `npm run dev`, then request `GET /api/v1/health`. Atlas must permit transactions (replica-set deployment); workspace creation relies on a MongoDB transaction.

If the URI or IP access is unavailable, local backend tests can still run against the dedicated local replica-set test database below. Atlas connectivity must then be marked unverified.

The local API runs on `http://localhost:5001` and uses the `/api/v1` base path.
The development database URI in `.env.example` expects a local replica set on port 27019 because workspace creation uses transactions. Do not point it at the test database on port 27018.

To run a dedicated local development replica set:

```bash
mkdir -p /tmp/flowsync-development-rs
mongod --fork --replSet flowsync-dev-rs --dbpath /tmp/flowsync-development-rs --bind_ip 127.0.0.1 --port 27019 --nounixsocket --logpath /tmp/flowsync-development-rs/mongod.log
mongosh 'mongodb://127.0.0.1:27019/admin' --quiet --eval 'rs.initiate({_id:"flowsync-dev-rs",members:[{_id:0,host:"127.0.0.1:27019"}]})'
```

This temporary local database is for development only; Atlas development and production must remain separate databases/clusters.

## Authentication

P01 uses a signed JWT in the `Authorization: Bearer <token>` header. The access token expires after 24 hours. Registration and login return `accessToken` and a public user object. Password hashes are never returned. Startup validates that `JWT_ACCESS_EXPIRES_IN` is a supported positive duration; if omitted, it defaults to `24h`.

Logout is stateless: `POST /api/v1/auth/logout` validates the bearer token and returns success, but the client must discard it. The server does not revoke a copied token; it remains valid until expiry. Production work should add revocable server-side sessions (preferably short-lived access tokens plus rotated, hashed refresh sessions) and test revocation before exposing the API publicly. The current local integration deliberately keeps the 24-hour Bearer API.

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
```

## Test Evidence

Run:

```bash
npm test
```

Tests use only `mongodb://127.0.0.1:27018/flowsync-test?replicaSet=flowsync-test-rs`. `test/api.test.js` checks that exact loopback host, database name and replica-set name before dropping the database. Never point it at development, Atlas or production data.

Start a temporary local single-node replica set (required for MongoDB transactions):

```bash
mkdir -p /tmp/flowsync-p01-rs
mongod --fork --replSet flowsync-test-rs --dbpath /tmp/flowsync-p01-rs --bind_ip 127.0.0.1 --port 27018 --nounixsocket --logpath /tmp/flowsync-p01-rs/mongod.log
mongosh 'mongodb://127.0.0.1:27018/admin' --quiet --eval 'rs.initiate({_id:"flowsync-test-rs",members:[{_id:0,host:"127.0.0.1:27018"}]})'
npm test
```

Run the commands from `server/`. The integration test drops and recreates only `flowsync-test`. After testing, shut down this temporary instance with `mongosh 'mongodb://127.0.0.1:27018/admin?directConnection=true' --quiet --eval 'db.shutdownServer()'`.

The test suite verifies environment validation, CORS, error formats, auth, workspace isolation, duplicate slugs, transaction rollback, 24-hour JWT lifetime and stateless logout.
