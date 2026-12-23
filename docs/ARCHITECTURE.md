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

Current P01 implementation uses a signed JWT in `Authorization: Bearer <token>`.

- Access JWT lifetime: 24 hours (`JWT_ACCESS_EXPIRES_IN`, default `24h`).
- Registration and login return `accessToken` and public user data.
- Authentication middleware verifies signature/expiry and loads the active user.
- Logout is stateless: the client discards the token; the backend does not revoke it. A copied token remains valid until expiry.
- The older refresh-cookie design is not implemented and must not be assumed by frontend integration.
- Before public production use, plan revocable sessions; recommended direction is short-lived access JWTs with rotated, hashed refresh sessions, secure HttpOnly cookies and appropriate CSRF protection if cookie authentication is adopted.

Startup requires `MONGODB_URI` and a non-placeholder `JWT_ACCESS_SECRET` of at least 32 characters. The configured JWT duration is validated before connecting to MongoDB.

## Cross-Cutting Rules

- Shared contracts require team review.
- The frontend must not access MongoDB directly.
- The backend must not commit secrets or environment-specific credentials.
- Database schema changes require P00-S07 approval and migration or compatibility review.
- API behavior must follow `API_CONTRACTS.md`.
