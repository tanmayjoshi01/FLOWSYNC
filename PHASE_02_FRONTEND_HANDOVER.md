# FLOWSYNC Phase 2 Frontend Handover

## 1. Git state

- Working branch: `phase2/m1-frontend`
- Current commit: `ef2e001`
- Backend handover commit merged: `0872a6e`
- Commit relationship: commit `0872a6e` is an ancestor of the working branch.
- Worktree: frontend implementation changes are present and not committed.
- No commit, push, merge, or deployment was performed.

## 2. Features implemented

- Phase 2 navigation for Workspaces, Team, and Projects in the existing application shell.
- Workspace-scoped Team directory, role controls, add-member form, and remove-member confirmation.
- Workspace-scoped Projects list, search, status filter, priority filter, archive filter, detail view, create/edit forms, archive/unarchive actions, and soft-delete confirmation.
- Permission-aware controls for Owner, Admin, Member, and Viewer roles.
- Workspace-generation and request-generation guards against stale Team/Project responses after workspace switches or logout.
- Bearer-authenticated Team and Project API services through the existing typed fetch infrastructure.
- Network timeout handling and existing centralized HTTP 401 behavior.
- Member and project response normalization for the actual backend wire formats.
- Frontend-only public `client/.env` configuration.

## 3. Existing functionality reused

- Existing React 19 state-based navigation in `App.tsx`.
- Existing application shell, dialogs, buttons, inputs, form fields, feedback states, and visual design.
- Existing typed `fetch` client and `ApiError` error envelope in `client/src/lib/api-client.ts`.
- Existing in-memory bearer JWT authentication and Phase 1 workspace operations.
- Existing loading, empty, error, and validation-state components.

## 4. Files created and modified

Created:

- `client/src/features/team/member-form.tsx`
- `client/src/features/team/team-page.tsx`
- `client/src/features/projects/project-form.tsx`
- `client/src/features/projects/project-card.tsx`
- `client/src/features/projects/projects-page.tsx`

Modified:

- `client/src/App.tsx`
- `client/src/components/layout/app-shell.tsx`
- `client/src/index.css`
- `client/src/lib/api-client.ts`
- `client/src/lib/contracts.ts`

Environment:

- `client/.env.example` contains only `VITE_API_URL`.
- The ignored `client/.env` was sanitized to contain only `VITE_API_URL`.
- Git ignore rules continue to exclude `.env` and `.env.*` files.

No mock service or hidden mock-success behavior remains in the production frontend.

## 5. Frontend structure

```text
client/src/
  App.tsx
  components/
    layout/app-shell.tsx
    ui/
  features/
    auth/
    workspaces/
    team/
      member-form.tsx
      team-page.tsx
    projects/
      project-form.tsx
      project-card.tsx
      projects-page.tsx
  lib/
    api-client.ts
    contracts.ts
    utils.ts
```

## 6. Component architecture

`main.tsx` mounts `App.tsx`. `App.tsx` owns authentication, workspaces, active section, active workspace, Team state, Project state, filters, request generations, and logout.

`AppShell` renders Workspaces, Team, Projects, workspace switching, user profile, and logout. Team and Projects navigation is disabled until the selected workspace has completed its workspace-access request.

`TeamPage` renders the member directory and permission-aware controls. `MemberForm` owns controlled email/role form state. `WorkspaceMember.memberId` is used for role updates and removals; `user.id` identifies the user and is separate from the membership ID.

`ProjectsPage` owns filters, detail selection, and confirmation dialogs. `ProjectCard` renders reusable project summary information. `ProjectForm` owns controlled create/edit fields and local validation.

## 7. TypeScript contracts

The contracts include:

- `WorkspaceRole`
- `WorkspaceMember` with `memberId`, nested `user`, `role`, and `joinedAt`
- `ProjectPriority`: `low | medium | high`
- `ProjectStatus`: `planning | in_progress | completed | on_hold`
- `ProjectArchiveFilter`: `false | true`
- `Project` with `_id`, metadata, date strings, and `isArchived`
- `ProjectCreateInput`
- `ProjectUpdateInput`
- `ProjectDeleteResult`

The API client normalizes project dates to `YYYY-MM-DD` for HTML date inputs. Backend ISO UTC values are truncated to their date portion only for display and form values; date values are sent back to the backend as `YYYY-MM-DD`.

## 8. API endpoints integrated

Team:

- `GET /api/v1/workspaces/:workspaceId/members`
- `POST /api/v1/workspaces/:workspaceId/members`
- `PATCH /api/v1/workspaces/:workspaceId/members/:memberId`
- `DELETE /api/v1/workspaces/:workspaceId/members/:memberId`

Projects:

- `GET /api/v1/workspaces/:workspaceId/projects`
- `POST /api/v1/workspaces/:workspaceId/projects`
- `GET /api/v1/workspaces/:workspaceId/projects/:projectId`
- `PATCH /api/v1/workspaces/:workspaceId/projects/:projectId`
- `PATCH /api/v1/workspaces/:workspaceId/projects/:projectId/archive`
- `DELETE /api/v1/workspaces/:workspaceId/projects/:projectId`

Project list requests use `q`, `status`, `priority`, and `archived=true|false`. There is no `archived=all` request.

## 9. Differences from earlier proposed contracts

- Team membership identity is `memberId`; `user.id` is the separate User ID.
- Project identity is `_id`, matching the Mongoose response.
- Project names allow 2-120 characters.
- Project descriptions allow up to 2000 characters.
- Search uses `q`, not `search`.
- Archive filtering is `archived=true|false`, not `archived=all`.
- Delete returns `data.projectId` and `data.deletedAt`.
- Project dates are ISO UTC in Mongo/Mongoose but are normalized to date-only values in the frontend.
- The project model also returns `workspaceId`, `ownerId`, `createdBy`, timestamps, and `isArchived`.

## 10. Important implementation explanations

`App.tsx` uses:

- React state for the active section and records.
- `useEffect` for workspace-specific data loading.
- `useRef` generation counters to ignore stale Team/Project and workspace-switch responses.
- `useCallback` to keep project-filter changes stable enough for the debounced effect.

The shared API client:

- Builds requests with `Accept: application/json`.
- Adds `Content-Type: application/json` for bodies.
- Adds `Authorization: Bearer <in-memory-token>` for authenticated requests.
- Parses JSON and the existing success/error envelopes.
- Converts fetch, abort timeout, HTTP and invalid-response failures into `ApiError`.
- Preserves field-level validation errors.
- Uses a 15-second request timeout.

Project mutation functions refresh the filtered project list after successful create/edit/archive/unarchive. Delete uses the actual `projectId`/`deletedAt` delete response and refreshes the list.

## 11. Execution flows

### Add workspace member

1. Owner/Admin opens the Add Member dialog.
2. `MemberForm` validates email syntax and pending state.
3. `TeamPage` calls `onAdd`.
4. `App` calls `teamApi.add(workspaceId, email, role)`.
5. `fetch` sends `POST /members` with bearer authentication and `{email, role}`.
6. `loadWorkspaceAccess` loads membership; the route guard verifies Owner/Admin.
7. `memberController` validates the active user, role and unique membership.
8. MongoDB creates `WorkspaceMember`; the response contains `memberId`, nested user, role and joinedAt.
9. `App` refreshes the member list for the same workspace.

### Update member role

1. The permitted row's role selector calls `onUpdateRole`.
2. `App` calls `teamApi.updateRole(workspaceId, memberId, role)`.
3. The backend updates the `WorkspaceMember` document and returns the complete member shape.
4. `App` refreshes the member list and current workspace role if the changed member is the current user.

### Remove member

1. The remove button opens a confirmation dialog.
2. The confirmed action sends `DELETE /members/:memberId`.
3. The backend removes the targeted WorkspaceMember.
4. On success, the frontend refreshes members.
5. If the removed user then retries workspace access, a 403/404 refresh clears inaccessible workspace data.

### Create project

1. Owner/Admin/Member opens the create dialog.
2. The form validates name, description, priority, status and date range.
3. `App` sends `POST /projects` with date-only strings.
4. Zod/Mongoose validate and store UTC-midnight Date values.
5. MongoDB creates the project; the frontend normalizes response dates.
6. The list is refreshed using the current filters.

### Edit project

1. Edit is shown only for Owner/Admin/Member and only for an active project.
2. The form sends an allowlisted subset or complete edited fields.
3. The backend rejects archived projects with `409 PROJECT_ARCHIVED`.
4. The frontend replaces the detail project and refreshes the list.

### Search/filter projects

1. Controlled filter inputs update local state.
2. The Projects page debounces the filter callback.
3. `App` builds `q`, `status`, `priority`, and `archived` query parameters.
4. `projectApi.list` sends `GET /projects?...`.
5. The project array replaces only the state for the current workspace generation.

### Archive/unarchive

1. Owner/Admin chooses the archive or unarchive confirmation.
2. `PATCH /projects/:projectId/archive` sends `{isArchived}`.
3. The complete project response is normalized and replaces detail state.
4. The list is refreshed under the current archive filter.

### Soft-delete

1. Owner/Admin confirms deletion.
2. `DELETE /projects/:projectId` sets `isDeleted` and `deletedAt`.
3. The actual response contains `projectId` and `deletedAt`.
4. The project disappears from detail/list views and the list is refreshed.

## 12. Role-based frontend behavior

- Owner: Team add/manage non-Owner controls and full project mutation controls.
- Admin: Team Member/Viewer controls, project create/edit/archive/delete controls.
- Member: Project read/create/edit controls; no team administration or archive/delete controls.
- Viewer: Read-only Team/Project controls.
- Owner membership is never offered for role assignment or rendered as modifiable/removable.
- Current account role/removal controls are hidden so no current-user role-change or removal is displayed.
- All mutations still depend on backend authorization; 403 responses remain meaningful errors.

## 13. Production build results

Command: `npm --prefix client run build`

Result: passed.

TypeScript `tsc --noEmit` passed. Vite production build passed and emitted:

- `dist/index.html`
- `dist/assets/index-*.css`
- `dist/assets/index-*.js`

The final build completed successfully after contract alignment.

## 14. Browser integration test results

Pass:

- Frontend served at `http://localhost:5173` with HTTP 200.
- Invalid login attempt reached the live backend.
- HTTP 401 returned “Email or password is incorrect.”
- The UI displayed the alert and re-enabled the submit button.
- Backend CORS preflight passed for the frontend origin.
- Backend health endpoint responded with `status=ok`.

Not run / blocked:

- Full Owner/Admin/Member/Viewer browser mutations.
- Real MongoDB-backed member/project CRUD.
- Workspace switching with real Team/Project records.
- Duplicate membership, unknown users, role changes and removal with live data.
- Project create/search/filter/archive/delete with live data.

No JWT or password was recorded in reports or screenshots.

## 15. Phase 1 regression results

Pass:

- Frontend production build.
- Frontend server availability.
- Live invalid-credential response and UI error handling.
- Existing bearer-authenticated API client behavior was retained.

Blocked/not verified:

- Registration.
- Correct credentials.
- Workspace CRUD and switching.
- Logout with a real token.
- 401 session clearing in a real authenticated browser session.

The live backend health now reports database connected, but no safe test account credentials were available for browser end-to-end mutation testing.

## 16. MongoDB and backend test results

- Live backend health: `status=ok`.
- Live reported database health: `database=connected`.
- `npm --prefix server test` was executed.
- Isolated test MongoDB port `127.0.0.1:27018` was not reachable.
- 7 non-database Node tests passed.
- 16 database/API tests failed at setup or remained blocked by `ECONNREFUSED 127.0.0.1:27018`.
- The reported test-run failure is therefore infrastructure/setup-blocked, not evidence of passing or failing frontend behavior.

The MongoDB URI and JWT secret in `client/.env` were removed. The real frontend file is ignored and now public-only.

## 17. Remaining defects and limitations

### Team listing permission mismatch

Actual backend route:

- `server/src/routes/workspaceRoutes.js` allows Team listing only for Owner/Admin.

Prompted role matrix requires Member/Viewer Team directory read access.

Expected:

- Member and Viewer should receive the member directory.

Actual:

- Member and Viewer receive `403 FORBIDDEN`.

Reproduction:

1. Authenticate with Member or Viewer.
2. `GET /api/v1/workspaces/:workspaceId/members`.
3. Observe 403.

Responsible file:

- `server/src/routes/workspaceRoutes.js`

### Self role-change and self-removal protection

The role matrix states that users cannot change their own role or remove themselves through administrative endpoints.

Actual member controller:

- `assertTargetManageable` protects Owner and rejects Admin modifying/removing Admin/Owner.
- It does not explicitly compare the target membership's user ID to `req.user._id`.

Potential behavior:

- An Owner cannot remove itself due to Owner protection.
- An Admin whose own membership is Member or Viewer could potentially target itself through the backend if the role/test restriction does not already block it.

The frontend suppresses its own role/removal controls. Backend verification/reproduction is still required.

Responsible files:

- `server/src/controllers/memberController.js`
- `server/src/middleware/workspaceAccess.js`

## 18. Backend issues requiring Member 2 attention

1. Decide whether Member/Viewer should read Team members and align `workspaceRoutes.js` with the approved matrix.
2. Add explicit self-role-change and self-removal checks if these operations must be prohibited.
3. Verify Admin cannot manipulate Admin memberships beyond the current controller/routing checks.
4. Provide and verify a runnable isolated MongoDB replica set for `27018` so the 22-test suite can run.
5. Retain and verify the soft-delete, archive, date, role and cross-workspace behaviors in browser tests.

## 19. Recommended integration corrections

- Once the Team listing route is aligned, remove or adjust the current frontend 403 behavior only if the actual contract changes.
- Add backend tests for Member/Viewer Team listing and self role/removal attempts.
- Keep the frontend self-protection as defense in depth, not as an authorization mechanism.
- Keep project dates normalized to date-only values and never convert them to timezone-shifted local dates.
- Retain `memberId` and `_id` separately in future UI work.

## 20. Phase 2 completion status

- Frontend implementation: complete enough for final integration against the merged backend contract.
- Contract alignment: complete.
- Frontend build: pass.
- Live invalid-login browser behavior: pass.
- Live MongoDB-backed Team/Project browser testing: blocked/not run.
- Isolated backend suite: blocked because the isolated MongoDB endpoint is unavailable.
- Backend discrepancies: documented for Member 2.
- Overall status: implementation complete; database-backed end-to-end verification remains blocked.
