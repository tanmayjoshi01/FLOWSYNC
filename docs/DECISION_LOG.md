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
