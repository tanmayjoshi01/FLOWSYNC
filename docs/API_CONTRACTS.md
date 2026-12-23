# FLOWSYNC API Contracts

## Status

Approved in P00-S06 by Member 1, Member 2 and Member 3.

## Base URL

All API routes begin with `/api/v1`.

Examples:

```text
GET /api/v1/workspaces
POST /api/v1/workspaces
GET /api/v1/workspaces/:workspaceId/projects
```

## Authentication

Authenticated endpoints use:

```text
Authorization: Bearer <token>
```

## Success Response

```json
{
  "success": true,
  "data": {},
  "message": "Operation successful"
}
```

## Paginated Response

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

## Error Response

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

Validation errors may include `fields`. Unexpected server errors must not expose stack traces or secrets.

## HTTP Status Codes

| Status | Usage |
|---|---|
| 200 | Successful read or action |
| 201 | Resource created |
| 204 | Successful deletion with no response body |
| 400 | Malformed request or invalid parameters |
| 401 | Missing or invalid authentication |
| 403 | Authenticated user lacks permission |
| 404 | Resource missing or hidden |
| 409 | Duplicate or conflicting state |
| 422 | Semantic or validation failure |
| 429 | Rate limit exceeded |
| 500 | Unexpected server failure |
| 503 | Required service unavailable |

## P01 Authentication Endpoints

| Method | Path | Access |
|---|---|---|
| POST | `/api/v1/auth/register` | Public |
| POST | `/api/v1/auth/login` | Public |
| GET | `/api/v1/auth/me` | Bearer token |
| POST | `/api/v1/auth/logout` | Bearer token |

P01 uses a 24-hour JWT access token in `Authorization: Bearer <token>`.

Registration, login and current-user responses return public user fields only. `passwordHash` is never exposed.

Logout is a server-confirmed, stateless operation. The client must discard the access token.

## P01 Workspace Endpoints

| Method | Path | Access |
|---|---|---|
| POST | `/api/v1/workspaces` | Authenticated user |
| GET | `/api/v1/workspaces` | Workspace members |
| GET | `/api/v1/workspaces/:workspaceId` | Workspace members |
| PATCH | `/api/v1/workspaces/:workspaceId` | Workspace Owner |

Creating a workspace sets the creator as `ownerId` and creates an `owner` `WorkspaceMember` record.

A request for a workspace where the authenticated user has no membership returns `403 WORKSPACE_ACCESS_DENIED`.

## Response Rules

- Use `success: true` for successful responses.
- Use `success: false` for error responses.
- Use stable machine-readable error codes.
- Use ISO 8601 strings for timestamps.
- Pagination uses one-based `page` numbering.
- Endpoint implementations must not invent a response shape outside this contract.

## Current P01 Wire Formats

These are the shapes returned by the existing implementation. Keep the top-level success/error envelopes unchanged for frontend integration.

### `GET /api/v1/health`

Public, no body; returns HTTP 200:

```json
{
  "success": true,
  "data": { "status": "ok", "database": "connected" },
  "message": "FLOWSYNC API is running"
}
```

### `POST /api/v1/auth/register`

Public request: `{ "name": "Taylor Morgan", "email": "taylor@example.com", "password": "..." }`.
Returns HTTP 201 with `data.user` public fields (`id`, `name`, `email`, `avatarUrl`, `isActive`, `createdAt`, `updatedAt`) and `data.accessToken`. `passwordHash` is never returned.

Registration and login success body (login uses HTTP 200; registration HTTP 201):

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "<userId>",
      "name": "Taylor Morgan",
      "email": "taylor@example.com",
      "avatarUrl": null,
      "isActive": true,
      "createdAt": "<ISO-8601>",
      "updatedAt": "<ISO-8601>"
    },
    "accessToken": "<24-hour-jwt>"
  },
  "message": "Registration successful"
}
```

### `POST /api/v1/auth/login`

Public request: `{ "email": "taylor@example.com", "password": "..." }`.
Returns HTTP 200 with the same `data.user` and `data.accessToken` shape as registration. Invalid credentials return 401.

### `GET /api/v1/auth/me`

Requires `Authorization: Bearer <token>`; no body. Returns HTTP 200: `{ "success": true, "data": { "user": { "id", "name", "email", "avatarUrl", "isActive", "createdAt", "updatedAt" } }, "message": "Current user" }`.

The current-user data uses the same public user fields as auth success, nested under `data.user`; it does not include `accessToken`.

### `POST /api/v1/auth/logout`

Requires a valid Bearer token; no body. Returns HTTP 200 with `data: null` and message `Logout successful. Discard the access token.` This endpoint does not revoke the JWT. A copied token remains valid until its 24-hour expiry.

```json
{
  "success": true,
  "data": null,
  "message": "Logout successful. Discard the access token."
}
```

### `POST /api/v1/workspaces`

Requires Bearer authentication. Request: `{ "name": "Engineering Team", "slug": "engineering-team", "description": "..." }`; `slug` and `description` are optional. If `slug` is omitted, the server derives it from the initial name.

Returns HTTP 201 with `data.workspace` (workspace document) and sibling `data.membership: { "role": "owner" }`. The `membershipRole` property is not nested inside the create response's workspace.

```json
{
  "success": true,
  "data": {
    "workspace": {
      "_id": "<workspaceId>",
      "name": "Engineering Team",
      "slug": "engineering-team",
      "description": null,
      "ownerId": "<userId>",
      "createdAt": "<ISO-8601>",
      "updatedAt": "<ISO-8601>"
    },
    "membership": { "role": "owner" }
  },
  "message": "Workspace created"
}
```

### `GET /api/v1/workspaces`

Requires Bearer authentication; no body. Returns HTTP 200 with `data.workspaces`, an array containing workspace fields plus `membershipRole` on each workspace item. The database query starts from the caller's `WorkspaceMember` documents and populates only non-deleted workspace fields.

Each list item has `_id`, `name`, `slug`, `description`, `ownerId`, `createdAt`, `updatedAt`, and `membershipRole`. The endpoint returns `{ "success": true, "data": { "workspaces": [<workspace-with-membershipRole>] }, "message": "Workspaces retrieved" }`.

### `GET /api/v1/workspaces/:workspaceId`

Requires Bearer authentication and workspace membership. Returns HTTP 200 with sibling properties `data.workspace` and `data.membershipRole`. The current `.lean()` workspace value also contains Mongoose/internal soft-delete/version fields; clients should use the documented public fields and ignore unknown properties.

Response envelope: `{ "success": true, "data": { "workspace": <workspace-document>, "membershipRole": "owner|admin|member|viewer" }, "message": "Workspace retrieved" }`.

### `PATCH /api/v1/workspaces/:workspaceId`

Requires Bearer authentication and the Owner membership. Request is a non-empty subset of `{ "name": "...", "slug": "...", "description": "..." }`. Returns HTTP 200 with sibling `data.workspace` and `data.membershipRole: "owner"`.

Changing `name` does not regenerate `slug` during PATCH. To change the slug, the request must include `slug` explicitly. The current `.lean()` response can include Mongoose/internal soft-delete/version fields; clients should ignore unknown properties.

Response envelope: `{ "success": true, "data": { "workspace": <updated-workspace-document>, "membershipRole": "owner" }, "message": "Workspace updated" }`.

## P01 Error Codes

- `422 VALIDATION_ERROR`: includes `error.fields` as a map from field name to message.
- `400 INVALID_JSON`: malformed JSON body; parser details are not exposed.
- `400 INVALID_ID`: malformed workspace ObjectId.
- `401 UNAUTHORIZED` / `401 INVALID_TOKEN` / `401 INVALID_CREDENTIALS`: authentication failure.
- `403 WORKSPACE_ACCESS_DENIED` / `403 FORBIDDEN`: no workspace membership or insufficient role.
- `409 EMAIL_ALREADY_EXISTS` / `409 CONFLICT`: duplicate email or unique workspace slug.

The API accepts `http://localhost:5173` and `http://127.0.0.1:5173` by default for local Vite development. Configure additional exact HTTP/HTTPS origins through `CORS_ORIGINS`; wildcard origins are rejected.

## P02 Team Member Endpoints

All team routes require the workspace route guard plus the permissions below.

### `GET /api/v1/workspaces/:workspaceId/members`

Owner/Admin only. Returns active curated users joined to membership metadata:

```json
{
  "success": true,
  "data": {
    "members": [
      {
        "memberId": "<WorkspaceMemberId>",
        "role": "member",
        "joinedAt": "<ISO-8601>",
        "user": {
          "id": "<UserId>",
          "name": "Taylor Morgan",
          "email": "taylor@example.com",
          "avatarUrl": null,
          "isActive": true,
          "createdAt": "<ISO-8601>",
          "updatedAt": "<ISO-8601>"
        }
      }
    ]
  },
  "message": "Workspace members retrieved"
}
```

### `POST /api/v1/workspaces/:workspaceId/members`

Owner/Admin. Owner may assign `admin`, `member` or `viewer`; Admin may assign only `member` or `viewer`.

Request: `{ "email": "member@example.com", "role": "member" }`.

Returns 201:

```json
{
  "success": true,
  "data": {
    "member": {
      "memberId": "<WorkspaceMemberId>",
      "role": "member",
      "joinedAt": "<ISO-8601>",
      "user": { "id": "<UserId>", "name": "Member Name", "email": "member@example.com", "avatarUrl": null, "isActive": true, "createdAt": "<ISO-8601>", "updatedAt": "<ISO-8601>" }
    }
  },
  "message": "Workspace member added"
}
```

Unknown/inactive users return `404 USER_NOT_FOUND`; duplicate membership returns `409 MEMBERSHIP_ALREADY_EXISTS`.

### `PATCH /api/v1/workspaces/:workspaceId/members/:memberId`

Owner/Admin. `memberId` is a `WorkspaceMember` document ID.

Request: `{ "role": "viewer" }`.

Owner may change non-Owner memberships. Admin may change only Member/Viewer memberships and may not assign Admin or modify another Admin. Owner/owner-target operations return `403 OWNER_ROLE_PROTECTED`; unauthorized escalation returns `403 ROLE_ESCALATION_DENIED`; a target from another workspace returns `404 MEMBER_NOT_FOUND`.

### `DELETE /api/v1/workspaces/:workspaceId/members/:memberId`

Owner/Admin. Admin may remove Member/Viewer only. Owner membership cannot be removed.

Returns 200:

```json
{
  "success": true,
  "data": { "memberId": "<WorkspaceMemberId>", "userId": "<UserId>" },
  "message": "Workspace member removed"
}
```

## P02 Project Endpoints

### Project fields

- `name`: String, 2-120 characters, required on create.
- `description`: String, max 2000 characters, optional/null.
- `priority`: `low | medium | high`, default `medium`.
- `status`: `planning | in_progress | completed | on_hold`, default `planning`.
- `startDate` / `endDate`: optional date-only `YYYY-MM-DD`; API stores UTC midnight Dates.
- `isArchived`: Boolean.
- `workspaceId`, `ownerId`, `createdBy`, timestamps are server-derived/returned metadata.

### `GET /api/v1/workspaces/:workspaceId/projects`

All workspace members may list projects. Query parameters:

- `q`: text search in name/description, maximum 100 characters.
- `status`: one of `planning`, `in_progress`, `completed`, `on_hold`.
- `priority`: `low`, `medium`, `high`.
- `archived`: `true` or `false`; default `false`.

Normal lists exclude soft-deleted projects and default to non-archived projects.

### `POST /api/v1/workspaces/:workspaceId/projects`

Owner/Admin/Member. Request may contain `name`, `description`, `priority`, `status`, `startDate`, `endDate`. `workspaceId` and `createdBy` are derived server-side.

Returns 201 with `{ data: { project }, message: "Project created" }`.

### `GET /api/v1/workspaces/:workspaceId/projects/:projectId`

All workspace members; project must belong to the workspace and not be soft-deleted.

### `PATCH /api/v1/workspaces/:workspaceId/projects/:projectId`

Owner/Admin/Member; body is a non-empty allowlisted subset of `name`, `description`, `priority`, `status`, `startDate`, `endDate`. Archived projects must be unarchived before editing. Unknown fields and empty updates return `422`.

### `PATCH /api/v1/workspaces/:workspaceId/projects/:projectId/archive`

Owner/Admin. Request: `{ "isArchived": true }` or `{ "isArchived": false }`.

### `DELETE /api/v1/workspaces/:workspaceId/projects/:projectId`

Owner/Admin. Uses soft deletion, returning:

```json
{
  "success": true,
  "data": { "projectId": "<ProjectId>", "deletedAt": "<ISO-8601>" },
  "message": "Project deleted"
}
```

Viewer mutations return `403`. Cross-workspace project IDs return `404 PROJECT_NOT_FOUND`. Invalid date ranges return `422 VALIDATION_ERROR` with `error.fields.endDate`.
