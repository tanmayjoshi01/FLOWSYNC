# FLOWSYNC Architecture

## Approved Architecture

FLOWSYNC uses one Git repository with separate frontend and backend applications:

```text
Browser
  -> React SPA (Vite, TypeScript)
  -> HTTPS REST API
  -> Express.js application
  -> Mongoose
  -> MongoDB Atlas
```

## Deployment

- Frontend: Vercel
- Backend: Render
- Database: MongoDB Atlas
- Source control: GitHub

Development and production use separate environment variables and separate MongoDB databases.

## Frontend

- React.js
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- dnd-kit for Kanban interactions
- Recharts for analytics

The frontend communicates only through the versioned REST API contracts in `API_CONTRACTS.md`.

## Backend

- Node.js
- Express.js using JavaScript
- JWT authentication
- bcrypt password hashing
- Mongoose

Backend responsibility boundaries:

```text
routes -> controllers -> services -> models
                  |
             middleware
```

Routes select HTTP handlers. Controllers translate requests and responses. Services contain business rules. Models define database persistence. Middleware handles authentication, authorization, validation and common error handling.

## Database

MongoDB Atlas stores workspace, project, task, subtask and supporting collaboration data. Mongoose owns schemas and document relationships in the backend application.

Development and production database names and credentials must be separated. Database credentials must remain in environment variables and must never be committed.

## Authentication and Sessions

FLOWSYNC uses short-lived JWT access tokens and MongoDB-backed refresh sessions.

- Access JWT lifetime: 15 minutes.
- Refresh JWT lifetime: 7 days.
- Access and refresh cookies are `HttpOnly`.
- Cookies use `Secure=true` in production.
- Production cross-origin cookies use `SameSite=None` for Vercel-to-Render requests.
- Refresh tokens are rotated and stored in MongoDB only as hashes.
- Logout revokes the refresh session and clears access and refresh cookies.
- CSRF protection is required for cookie-authenticated mutation and refresh requests.
- Expired access tokens may be refreshed; expired or revoked refresh sessions require login.

## Cross-Cutting Rules

- Shared contracts require team review.
- The frontend must not access MongoDB directly.
- The backend must not commit secrets or environment-specific credentials.
- Database schema changes require P00-S07 approval and migration or compatibility review.
- API behavior must follow `API_CONTRACTS.md`.
