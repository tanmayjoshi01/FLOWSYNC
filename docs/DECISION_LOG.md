# FLOWSYNC Decision Log

## P00-S01 — Development Toolchain Verification

**Status:** Approved

**Approved by:**

- Member 1
- Member 2
- Member 3

**Recorded baseline: 2026-12-22**

- Git: 2.43.0
- Node.js: 24.20.0
- npm: 12.0.2
- VS Code: 1.142.0
- Repository remote: `origin` at `https://github.com/tanmayjoshi01/FLOWSYNC.git`
- GitHub repository default branch: `main`
- AI-capable VS Code extensions detected: Claude Code 2.1.353, ChatGPT 26.1215.61830, and Codex audio 26.1215.61830

**Decision:** Git, Node.js, npm, VS Code and the available AI coding assistants are accepted as the verified environment baseline. Exact Node.js and library versions must still be confirmed through P00-S04 before implementation.

**Repository rule:** Never commit environment secrets, passwords, database credentials or authentication secrets.

**Pending verification:** P00-S01 is a shared baseline only. Each member must verify their own Node.js, npm and VS Code environment before P00-S04 is approved.

## P00-S02 — Member Responsibilities

**Status:** Approved

**Approved by:**

- Member 1
- Member 2
- Member 3

**Decision:** Each member has a primary ownership area while retaining shared review responsibilities.

| Member | Primary responsibility | Shared responsibility |
|---|---|---|
| Member 1 | React, TypeScript, Vite, Tailwind CSS and shadcn/ui | Frontend integration, accessibility and frontend testing |
| Member 2 | Express.js API, JWT authentication and backend validation | API contracts, security and backend testing |
| Member 3 | MongoDB, Mongoose models and data relationships | Deployment, environment configuration and database testing |

Primary responsibility does not grant unilateral authority to change shared contracts, database schemas or API response formats. Cross-member file changes require coordination.

## P00-S03 — Frontend, Backend and Database Architecture

**Status:** Approved

**Approved by:**

- Member 1
- Member 2
- Member 3

**Decision:** Use a single monorepo containing separate React frontend and Express backend applications, with MongoDB Atlas as the database provider.

**Selected deployment boundaries:**

- Frontend: React, TypeScript and Vite, deployed to Vercel
- Backend: Node.js and Express, deployed to Render
- Database: MongoDB Atlas with separate development and production databases
- Source control: GitHub

**Backend layering:**

```text
routes -> controllers -> services -> models
                  |
             middleware
```

Frontend applications communicate with the backend through JSON REST APIs. The backend communicates with MongoDB through Mongoose models. Shared API contracts, database schemas and environment conventions remain controlled through review approval.

**Rejected alternatives:** separate repositories, serverless-only backend functions and microservices. These add coordination or infrastructure complexity that is inappropriate for this ten-day learning project.

## P00-S04 — Node.js and Library Versions

**Status:** Approved

**Approved by:**

- Member 1
- Member 2
- Member 3

**Decision:** Use the following pinned baseline, recorded 2026-12-22.

| Area | Package | Version |
|---|---|---:|
| Runtime | Node.js | 24.20.0 |
| Package manager | npm | 12.0.2 |
| Frontend framework | React / React DOM | 19.3.1 |
| Frontend build | Vite | 8.4.5 |
| Vite React plugin | @vitejs/plugin-react | 6.3.1 |
| Language | TypeScript | 7.1.2 |
| CSS | Tailwind CSS | 4.3.5 |
| Tailwind Vite plugin | @tailwindcss/vite | 4.3.5 |
| Backend framework | Express | 5.3.0 |
| Database library | Mongoose | 9.13.6 |
| Password hashing | bcryptjs | 3.0.3 |
| Authentication | jsonwebtoken | 9.0.3 |
| Validation | Zod | 4.6.7 |
| Kanban drag | @dnd-kit/core | 6.3.1 |
| Kanban sortable | @dnd-kit/sortable | 10.0.0 |
| Charts | Recharts | 3.11.3 |
| Environment variables | dotenv | 18.0.10 |
| CORS middleware | cors | 2.8.6 |

Versions must be pinned in lockfiles and package managers. New dependencies require team approval.

## P00-S05 — Repository Folder Structure and File Ownership

**Status:** Approved

**Approved by:**

- Member 1
- Member 2
- Member 3

**Decision:** Maintain the single-repository documentation structure approved for P00. Application code directories will be created only during the applicable P01 implementation step.

**Repository boundaries:**

- `.github/`: shared GitHub templates.
- `docs/`: shared specifications, contracts, architecture and decisions.
- `docs/learning/`: member learning logs and exercises.
- `docs/testing/`: test plans, evidence and release checks.
- `README.md`: shared setup and navigation overview.
- `.gitignore`: shared secret and build-output exclusions.

Member 1 primarily owns frontend documentation and UI implementation. Member 2 primarily owns API, authentication and backend implementation. Member 3 primarily owns database documentation, models and deployment configuration. Shared contracts and schemas require coordination and review by all members.

## P00-S06 — REST API Conventions

**Status:** Approved

**Approved by:**

- Member 1
- Member 2
- Member 3

**Decision:** Use `/api/v1` URI versioning, standard HTTP status codes, success and pagination envelopes, and one structured error format.

**Success shape:**

```json
{
  "success": true,
  "data": {},
  "message": "Operation successful"
}
```

**Pagination shape:**

```json
{
  "success": true,
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 86,
    "totalPages": 5
  }
}
```

**Error shape:**

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request contains invalid fields.",
    "fields": {
      "name": "Name is required"
    }
  }
}
```

**Status rules:** `200` for successful actions and reads, `201` for creation, `204` for successful deletion with no body, `400` for malformed input, `401` for missing or invalid authentication, `403` for insufficient permissions, `404` for missing or hidden resources, `409` for conflicts, `422` for validation failures, `429` for rate limits, `500` for unexpected server failures and `503` for unavailable required services.

Authenticated endpoints use `Authorization: Bearer <token>`. Responses must not expose secrets or stack traces.

## P00-S07 — Initial Database Schema and Relationships

**Status:** Approved

**Approved by:**

- Member 1
- Member 2
- Member 3

**Decision:** Use normalized MongoDB collections with ObjectId references and a `WorkspaceMember` join collection.

**Entities:**

- `User`: name, email, password hash, avatar URL, active state and timestamps.
- `Workspace`: name, slug, description, owner reference and timestamps.
- `WorkspaceMember`: workspace reference, user reference, role, joined date and inviter reference.
- `Project`: workspace reference, name, description, status, dates, owner reference and timestamps.
- `Task`: project reference, title, description, status, priority, assignee reference, due date, order, creator reference and timestamps.
- `Subtask`: task reference, title, completion state, order and timestamps.

**Relationships:**

```text
User 1 --- * WorkspaceMember * --- 1 Workspace
Workspace 1 --- * Project
Project 1 --- * Task
Task 1 --- * Subtask
User 1 --- * Task (assignee)
User 1 --- * Project (owner)
```

Workspace ownership is represented by `Workspace.ownerId` and an `owner` membership. Duplicate user/workspace memberships are prohibited. Workspaces, projects and tasks use an approved soft-delete strategy during implementation. Email, membership, project and task foreign-key fields require indexes.

## P00-S08 — Role Permissions

**Status:** Approved

**Approved by:**

- Member 1
- Member 2
- Member 3

**Decision:** Use workspace membership roles with server-side authorization applied to projects, tasks and subtasks. Project-level role overrides are excluded from the initial scope.

| Capability | Owner | Admin | Member | Viewer |
|---|---:|---:|---:|---:|
| View workspace, projects and tasks | Yes | Yes | Yes | Yes |
| Edit workspace settings | Yes | No | No | No |
| Delete workspace | Yes | No | No | No |
| Transfer ownership | Yes | No | No | No |
| Invite/remove users | Yes | Yes | No | No |
| Change workspace roles | Yes | Limited | No | No |
| Create/edit projects | Yes | Yes | Yes | No |
| Delete projects | Yes | Yes | No | No |
| Create/edit/delete tasks | Yes | Yes | Yes | No |
| Assign task users | Yes | Yes | Yes | No |
| Create/edit/delete subtasks | Yes | Yes | Yes | No |
| View reports | Yes | Yes | Yes | Yes |
| Export reports | Yes | Yes | No | No |

Admins cannot assign, modify or demote the Owner. All authorization checks must run on the backend. Missing authentication returns `401`; insufficient permissions return `403`.

## P00-S09 — JWT Storage, Logout and Expiration

**Status:** Approved

**Approved by:**

- Member 1
- Member 2
- Member 3

**Decision:** Use short-lived access JWTs and persistent refresh sessions stored in MongoDB. Store tokens in `HttpOnly` cookies and implement CSRF protection.

- Access JWT expires after 15 minutes.
- Refresh JWT expires after 7 days.
- Access cookie name: `flowsync_access`.
- Refresh cookie name: `flowsync_refresh`.
- Production cookies use `Secure=true`.
- Cross-origin Vercel-to-Render production cookies use `SameSite=None`.
- Local development should use an appropriate matching-origin or localhost configuration.
- Refresh tokens rotate and are stored only as hashes in refresh-session records.
- Logout revokes the matching refresh session and clears both cookies.
- Revoked or expired refresh sessions return `401` and require login.

A current access-token expiration triggers refresh. Backend restarts do not invalidate refresh sessions because session state remains in MongoDB.

## P01-M2 — Authentication and Workspace Implementation

**Status:** Implemented; awaiting three-member review and approval

**Decision record:** P01 uses the approved Bearer authentication contract and applies the explicit P01 24-hour JWT lifetime requirement. P00 refresh-cookie behavior is not implemented in P01.

Implemented backend scope:

- Express server and `/api/v1/health`
- MongoDB Mongoose connection
- User registration and login
- bcrypt password hashing
- 24-hour JWT access tokens
- Authentication middleware and current-user endpoint
- Stateless logout with client-side token discard
- Workspace creation, listing, retrieval and Owner-only editing
- Workspace membership with `owner`, `admin`, `member` and `viewer` role storage
- Workspace isolation and unauthorized access rejection
- Centralized success and error response handling

Password hashes are excluded from every API response. Actual integration evidence: 8 tests passed and 0 failed against an isolated local MongoDB instance. MongoDB Atlas connectivity remains dependent on a separately configured `MONGODB_URI`.
