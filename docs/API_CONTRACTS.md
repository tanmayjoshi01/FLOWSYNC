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

## Response Rules

- Use `success: true` for successful responses.
- Use `success: false` for error responses.
- Use stable machine-readable error codes.
- Use ISO 8601 strings for timestamps.
- Pagination uses one-based `page` numbering.
- Endpoint implementations must not invent a response shape outside this contract.
