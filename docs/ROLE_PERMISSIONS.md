# FLOWSYNC Role Permissions

## Status

Approved in P00-S08 by Member 1, Member 2 and Member 3.

## Permission Model

Permissions are based on a user's role in a workspace. The same membership role governs access to projects, tasks and subtasks within that workspace. Project-level role overrides are excluded from the initial scope.

## Matrix

| Capability | Owner | Admin | Member | Viewer |
|---|---:|---:|---:|---:|
| View workspace | Yes | Yes | Yes | Yes |
| View projects and tasks | Yes | Yes | Yes | Yes |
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

## Role Rules

- The Owner is the protected workspace owner role.
- Admins may manage users and role assignments except for actions affecting the Owner.
- Members may mutate approved project and task resources but cannot manage workspace membership or delete projects.
- Viewers have read-only access to approved workspace content.
- Authentication and membership checks happen before authorization checks.
- Missing or invalid authentication returns `401`.
- Authenticated users without sufficient permission return `403`.
- Authorization decisions must be enforced server-side on every mutation and sensitive read.

## P02 Team and Project Rules

- Owner may list, add and remove non-Owner team members and may assign Admin, Member or Viewer roles.
- Admin may list/invite/remove Member and Viewer memberships and may change Member/Viewer roles.
- Admin may not manage Admin memberships, assign Admin, or modify/remove the Owner membership.
- Member may view projects and team listings where the listing contract permits it, but may not perform team administration or archive/delete projects.
- Viewer has read-only access and cannot create/edit/archive/delete projects or manage team membership.
- Owner/Admin may create, archive, unarchive and soft-delete projects; Member may create and edit non-archived projects; Viewer may not mutate projects.
- Workspace membership and project lookups must include the current workspace ID. A membership or project from another workspace cannot be targeted.
