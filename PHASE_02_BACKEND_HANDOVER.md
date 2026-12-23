# FLOWSYNC Phase 2 Backend Handover

## Status

Phase 2 backend Team Management and Project Management implementation is present on `phase2/m2-backend`.

## Features Implemented

### Team Management

- Workspace-scoped member listing.
- Add existing active registered user by normalized email and role.
- Update WorkspaceMember role.
- Remove WorkspaceMember.
- Owner, Admin, Member and Viewer role enforcement.
- Owner membership protection.
- Admin restrictions for Admin/Owner escalation and management.
- Cross-workspace target rejection.
- Duplicate membership protection through the existing compound unique index.

### Project Management

- Project Mongoose model with Workspace/User references and lifecycle fields.
- Workspace-scoped project create/list/get/update/archive/unarchive/soft-delete.
- Search and status/priority filtering.
- Date-only validation and date-range validation.
- Strict update allowlists and unknown-field rejection.
- Owner/Admin archive/delete, Member create/edit, and Viewer mutation rejection.

## Files Created or Modified

Created:

- `server/src/middleware/workspaceAccess.js`
- `server/src/controllers/memberController.js`
- `server/src/controllers/projectController.js`
- `server/src/models/Project.js`

Modified:

- `server/src/routes/workspaceRoutes.js`
- `server/src/controllers/workspaceController.js`
- `server/src/config/database.js`
- `server/test/api.test.js`
- `docs/API_CONTRACTS.md`
- `docs/DATABASE_SCHEMA.md`
- `docs/ROLE_PERMISSIONS.md`
- Environment examples where credentials were found and sanitized.

## Team API Contracts

- `GET /api/v1/workspaces/:workspaceId/members`
- `POST /api/v1/workspaces/:workspaceId/members`
- `PATCH /api/v1/workspaces/:workspaceId/members/:memberId`
- `DELETE /api/v1/workspaces/:workspaceId/members/:memberId`

Add member request: `{ "email": "member@example.com", "role": "member" }`.
Update role request: `{ "role": "viewer" }`.
`memberId` is a `WorkspaceMember` document ID.

Actual role values are `owner`, `admin`, `member`, and `viewer`. Password hashes and authentication secrets are excluded from member responses.

## Project API Contracts

- `GET /api/v1/workspaces/:workspaceId/projects`
- `POST /api/v1/workspaces/:workspaceId/projects`
- `GET /api/v1/workspaces/:workspaceId/projects/:projectId`
- `PATCH /api/v1/workspaces/:workspaceId/projects/:projectId`
- `PATCH /api/v1/workspaces/:workspaceId/projects/:projectId/archive`
- `DELETE /api/v1/workspaces/:workspaceId/projects/:projectId`

Create/update fields:

- `name`: required on create, 2-120 characters.
- `description`: optional string, maximum 2000 characters.
- `priority`: `low`, `medium`, `high`.
- `status`: `planning`, `in_progress`, `completed`, `on_hold`.
- `startDate` / `endDate`: date-only `YYYY-MM-DD` strings on API input, stored as UTC midnight Date values.

List query parameters:

- `q`
- `status`
- `priority`
- `archived=true|false`

Archive request: `{ "isArchived": true }` or `{ "isArchived": false }`.

Soft-delete response:

```json
{
  "success": true,
  "data": { "projectId": "<ProjectId>", "deletedAt": "<ISO-8601>" },
  "message": "Project deleted"
}
```

## Authorization Summary

- Owner: team administration for non-Owner roles and full project mutation.
- Admin: team Member/Viewer management and project create/edit/archive/delete.
- Member: project create/edit and project read; no team or archive/delete mutation.
- Viewer: read only.
- A workspace/target membership/project from a different workspace is not accessible.

## Database and Index Changes

Project indexes:

- `{ workspaceId: 1, isDeleted: 1, isArchived: 1, createdAt: -1 }`
- `{ workspaceId: 1, status: 1, isDeleted: 1, isArchived: 1 }`
- `{ workspaceId: 1, priority: 1, isDeleted: 1, isArchived: 1 }`
- `{ ownerId: 1, workspaceId: 1 }`

Existing WorkspaceMember unique index `(workspaceId,userId)` provides duplicate-membership protection. Project end-date-before-start-date validation is enforced in Zod and Mongoose pre-validation.

## Test Results

`npm --prefix server test` against isolated local MongoDB replica set: **22 tests passed, 0 failed**.

Coverage includes Phase 1 authentication/workspace behavior, Team listing/add/role/remove/scoping/escalation protection, Project create/get/edit/filter/archive/soft-delete/cross-workspace/Viewer behavior, malformed JSON, validation fields, JWT expiry and stateless logout.

The suite uses only `mongodb://127.0.0.1:27018/flowsync-test?replicaSet=flowsync-test-rs` and drops only `flowsync-test`.

## Remaining Limitations

- MongoDB Atlas was not tested with the exposed credentials; secrets must be rotated and a dedicated development URI configured locally.
- Logout remains stateless and a copied 24-hour token remains usable until expiry.
- No Task, Subtask, Kanban, Calendar, Collaboration or Analytics models/APIs were added.
- Browser automation for Team/Project UI is not yet committed; backend API contracts are ready for Member 1.
