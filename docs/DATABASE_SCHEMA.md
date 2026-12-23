# FLOWSYNC Database Schema

## Status

Approved in P00-S07 by Member 1, Member 2 and Member 3.

## Model Strategy

Use normalized MongoDB collections with ObjectId references. Embed only small, frequently read values when an explicit performance need is demonstrated.

## Entities

### User

- `_id: ObjectId`
- `name: String`
- `email: String`, unique
- `passwordHash: String`
- `avatarUrl: String`, optional
- `isActive: Boolean`
- `createdAt: Date`
- `updatedAt: Date`

### Workspace

- `_id: ObjectId`
- `name: String`
- `slug: String`, unique within approved scope
- `description: String`, optional
- `ownerId: ObjectId`, reference to User
- `createdAt: Date`
- `updatedAt: Date`

### WorkspaceMember

- `_id: ObjectId`
- `workspaceId: ObjectId`, reference to Workspace
- `userId: ObjectId`, reference to User
- `role: owner | admin | member | viewer`
- `joinedAt: Date`
- `invitedBy: ObjectId`, reference to User

A unique compound index on `(workspaceId, userId)` prevents duplicate membership.

### Project

- `_id: ObjectId`
- `workspaceId: ObjectId`, required reference to Workspace
- `name: String`, required, trim, 2-120 characters
- `description: String`, optional, trim, max 2000 characters, default `null`
- `priority: String`, enum `low | medium | high`, default `medium`, required
- `status: String`, enum `planning | in_progress | completed | on_hold`, default `planning`, required
- `startDate: Date`, optional, default `null`; API accepts date-only `YYYY-MM-DD` and stores UTC midnight
- `endDate: Date`, optional, default `null`; must not precede `startDate`
- `ownerId: ObjectId`, required reference to the project owner user
- `createdBy: ObjectId`, required reference to the creating user
- `isArchived: Boolean`, default `false`
- `isDeleted: Boolean`, default `false`
- `deletedAt: Date`, nullable, default `null`
- Mongoose timestamps

Project indexes support workspace listings and archive/status/priority filtering:

- `{ workspaceId: 1, isDeleted: 1, isArchived: 1, createdAt: -1 }`
- `{ workspaceId: 1, status: 1, isDeleted: 1, isArchived: 1 }`
- `{ workspaceId: 1, priority: 1, isDeleted: 1, isArchived: 1 }`
- `{ ownerId: 1, workspaceId: 1 }`

### Task

- `_id: ObjectId`
- `projectId: ObjectId`, reference to Project
- `title: String`
- `description: String`, optional
- `status: String`
- `priority: String`
- `assigneeId: ObjectId`, reference to User, optional
- `dueDate: Date`, optional
- `order: Number`
- `createdBy: ObjectId`, reference to User
- `createdAt: Date`
- `updatedAt: Date`

### Subtask

- `_id: ObjectId`
- `taskId: ObjectId`, reference to Task
- `title: String`
- `isCompleted: Boolean`
- `order: Number`
- `createdAt: Date`
- `updatedAt: Date`

## Relationships

```text
User 1 --- * WorkspaceMember * --- 1 Workspace
Workspace 1 --- * Project
Project 1 --- * Task
Task 1 --- * Subtask
User 1 --- * Task (assignee)
User 1 --- * Project (owner)
```

Workspace ownership is represented by `Workspace.ownerId` and an `owner` membership. Workspaces, projects and tasks use soft deletion rather than destructive deletion during implementation. Required indexes include unique user email, unique workspace memberships and foreign-key fields used for workspace, project and task queries.
