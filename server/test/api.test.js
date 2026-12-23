import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../src/models/User.js";
import Workspace from "../src/models/Workspace.js";
import WorkspaceMember from "../src/models/WorkspaceMember.js";
import Project from "../src/models/Project.js";

process.env.JWT_ACCESS_SECRET = "flowsync-test-secret-that-is-at-least-32-characters";
process.env.JWT_ACCESS_EXPIRES_IN = "24h";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27018/flowsync-test?replicaSet=flowsync-test-rs";
process.env.CORS_ORIGINS = "http://localhost:5173";

const { default: app } = await import("../src/app.js");
const { default: connectDatabase } = await import("../src/config/database.js");

let server;
let baseUrl;
let ownerToken;
let ownerUserId;
let otherToken;
let workspaceId;
let otherWorkspaceId;
let teamMemberToken;
let teamMemberId;
let viewerToken;
let viewerId;
let adminMembershipId;
let projectId;
let projectViewerToken;

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const text = await response.text();
  const body = text ? JSON.parse(text) : null;

  return { status: response.status, body };
}

test.before(async () => {
  const testDatabaseUri = new URL(process.env.MONGODB_URI);
  assert.equal(testDatabaseUri.hostname, "127.0.0.1");
  assert.equal(testDatabaseUri.pathname, "/flowsync-test");
  assert.equal(testDatabaseUri.searchParams.get("replicaSet"), "flowsync-test-rs");

  await connectDatabase();
  await mongoose.connection.db.dropDatabase();
  await Promise.all([
    User.createIndexes(),
    Workspace.createIndexes(),
    WorkspaceMember.createIndexes(),
    Project.createIndexes(),
  ]);

  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });

  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await mongoose.connection.close();
  await new Promise((resolve) => server.close(resolve));
});

test("health check succeeds", async () => {
  const response = await request("/api/v1/health");

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.database, "connected");
});

test("registration creates a public user and 24-hour JWT", async () => {
  const response = await request("/api/v1/auth/register", {
    method: "POST",
    body: {
      name: "Owner One",
      email: "owner@example.com",
      password: "StrongPass123!",
    },
  });

  assert.equal(response.status, 201);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.user.email, "owner@example.com");
  assert.equal("passwordHash" in response.body.data.user, false);
  assert.equal(typeof response.body.data.accessToken, "string");

  ownerToken = response.body.data.accessToken;
  ownerUserId = response.body.data.user.id;

  const payload = JSON.parse(Buffer.from(ownerToken.split(".")[1], "base64url").toString());
  assert.equal(payload.exp - payload.iat, 24 * 60 * 60);
});

test("duplicate email is rejected", async () => {
  const response = await request("/api/v1/auth/register", {
    method: "POST",
    body: {
      name: "Duplicate User",
      email: "owner@example.com",
      password: "AnotherPass123!",
    },
  });

  assert.equal(response.status, 409);
  assert.equal(response.body.error.code, "EMAIL_ALREADY_EXISTS");
});

test("login succeeds and wrong password fails", async () => {
  const success = await request("/api/v1/auth/login", {
    method: "POST",
    body: {
      email: "owner@example.com",
      password: "StrongPass123!",
    },
  });

  assert.equal(success.status, 200);
  assert.equal(success.body.success, true);
  assert.equal("passwordHash" in success.body.data.user, false);

  const failure = await request("/api/v1/auth/login", {
    method: "POST",
    body: {
      email: "owner@example.com",
      password: "WrongPassword123!",
    },
  });

  assert.equal(failure.status, 401);
  assert.equal(failure.body.error.code, "INVALID_CREDENTIALS");
});

test("private current-user route rejects missing and accepts valid auth", async () => {
  const missing = await request("/api/v1/auth/me");
  assert.equal(missing.status, 401);

  const valid = await request("/api/v1/auth/me", {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });

  assert.equal(valid.status, 200);
  assert.equal(valid.body.data.user.email, "owner@example.com");
  assert.equal("passwordHash" in valid.body.data.user, false);
});

test("private routes reject malformed and expired JWTs", async () => {
  const malformed = await request("/api/v1/auth/me", {
    headers: { Authorization: "Bearer invalid.token.value" },
  });
  assert.equal(malformed.status, 401);
  assert.equal(malformed.body.error.code, "INVALID_TOKEN");

  const expiredToken = jwt.sign(
    {},
    process.env.JWT_ACCESS_SECRET,
    { subject: "507f1f77bcf86cd799439011", expiresIn: -1 },
  );
  const expired = await request("/api/v1/auth/me", {
    headers: { Authorization: `Bearer ${expiredToken}` },
  });
  assert.equal(expired.status, 401);
  assert.equal(expired.body.error.code, "INVALID_TOKEN");
});

test("another user registers and workspace access is isolated", async () => {
  const registration = await request("/api/v1/auth/register", {
    method: "POST",
    body: {
      name: "Member Two",
      email: "member@example.com",
      password: "MemberPass123!",
    },
  });

  assert.equal(registration.status, 201);
  otherToken = registration.body.data.accessToken;

  const create = await request("/api/v1/workspaces", {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: {
      name: "Engineering Team",
      description: "Backend and frontend delivery",
    },
  });

  assert.equal(create.status, 201);
  assert.equal(create.body.data.membership.role, "owner");
  workspaceId = create.body.data.workspace._id;

  const deniedGet = await request(`/api/v1/workspaces/${workspaceId}`, {
    headers: { Authorization: `Bearer ${otherToken}` },
  });
  assert.equal(deniedGet.status, 403);

  const deniedPatch = await request(`/api/v1/workspaces/${workspaceId}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${otherToken}` },
    body: { name: "Unauthorized Rename" },
  });
  assert.equal(deniedPatch.status, 403);

  const otherWorkspace = await request("/api/v1/workspaces", {
    method: "POST",
    headers: { Authorization: `Bearer ${otherToken}` },
    body: { name: "Member Workspace" },
  });
  assert.equal(otherWorkspace.status, 201);
  otherWorkspaceId = otherWorkspace.body.data.workspace._id;

  const crossWorkspace = await request(`/api/v1/workspaces/${otherWorkspaceId}`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(crossWorkspace.status, 403);
});

test("team APIs list curated memberships and safely add existing users", async () => {
  const memberRegistration = await request("/api/v1/auth/register", {
    method: "POST",
    body: { name: "Team Member", email: "team-member@example.test", password: "TeamMember123!" },
  });
  assert.equal(memberRegistration.status, 201);
  teamMemberToken = memberRegistration.body.data.accessToken;

  const viewerRegistration = await request("/api/v1/auth/register", {
    method: "POST",
    body: { name: "Team Viewer", email: "team-viewer@example.test", password: "TeamViewer123!" },
  });
  assert.equal(viewerRegistration.status, 201);
  viewerToken = viewerRegistration.body.data.accessToken;

  const invalidEmail = await request(`/api/v1/workspaces/${workspaceId}/members`, {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: { email: "not-an-email", role: "member" },
  });
  assert.equal(invalidEmail.status, 422);
  assert.equal(typeof invalidEmail.body.error.fields.email, "string");

  const unknownUser = await request(`/api/v1/workspaces/${workspaceId}/members`, {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: { email: "absent@example.test", role: "member" },
  });
  assert.equal(unknownUser.status, 404);
  assert.equal(unknownUser.body.error.code, "USER_NOT_FOUND");

  const addedMember = await request(`/api/v1/workspaces/${workspaceId}/members`, {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: { email: "team-member@example.test", role: "member" },
  });
  assert.equal(addedMember.status, 201);
  assert.equal(addedMember.body.data.member.role, "member");
  assert.equal(addedMember.body.data.member.user.email, "team-member@example.test");
  assert.equal("passwordHash" in addedMember.body.data.member.user, false);
  teamMemberId = addedMember.body.data.member.memberId;

  const duplicateMember = await request(`/api/v1/workspaces/${workspaceId}/members`, {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: { email: "team-member@example.test", role: "viewer" },
  });
  assert.equal(duplicateMember.status, 409);
  assert.equal(duplicateMember.body.error.code, "MEMBERSHIP_ALREADY_EXISTS");

  await User.create({
    name: "Inactive User",
    email: "inactive@example.test",
    passwordHash: "not-used-in-test",
    isActive: false,
  });
  const inactiveUser = await request(`/api/v1/workspaces/${workspaceId}/members`, {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: { email: "inactive@example.test", role: "member" },
  });
  assert.equal(inactiveUser.status, 404);
  assert.equal(inactiveUser.body.error.code, "USER_NOT_FOUND");

  const addedViewer = await request(`/api/v1/workspaces/${workspaceId}/members`, {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: { email: "team-viewer@example.test", role: "viewer" },
  });
  assert.equal(addedViewer.status, 201);
  viewerId = addedViewer.body.data.member.memberId;

  const addedAdmin = await request(`/api/v1/workspaces/${workspaceId}/members`, {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: { email: "member@example.com", role: "admin" },
  });
  assert.equal(addedAdmin.status, 201);
  adminMembershipId = addedAdmin.body.data.member.memberId;

  const list = await request(`/api/v1/workspaces/${workspaceId}/members`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(list.status, 200);
  assert.equal(list.body.data.members.length, 4);
  assert.ok(list.body.data.members.every((member) => member.memberId && member.user && member.role && member.joinedAt));

  const viewerCannotList = await request(`/api/v1/workspaces/${workspaceId}/members`, {
    headers: { Authorization: `Bearer ${viewerToken}` },
  });
  assert.equal(viewerCannotList.status, 403);
});

test("Admin limits, Owner protection, target workspace scoping and removal are enforced", async () => {
  const ownerMembership = await WorkspaceMember.findOne({ workspaceId, userId: ownerUserId }).lean();
  const foreignMembership = await WorkspaceMember.findOne({ workspaceId: otherWorkspaceId }).lean();

  const foreignTarget = await request(`/api/v1/workspaces/${workspaceId}/members/${foreignMembership._id}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: { role: "member" },
  });
  assert.equal(foreignTarget.status, 404);

  const ownerProtected = await request(`/api/v1/workspaces/${workspaceId}/members/${ownerMembership._id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(ownerProtected.status, 403);
  assert.equal(ownerProtected.body.error.code, "OWNER_ROLE_PROTECTED");

  const adminPromotesMember = await request(`/api/v1/workspaces/${workspaceId}/members/${teamMemberId}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${otherToken}` },
    body: { role: "admin" },
  });
  assert.equal(adminPromotesMember.status, 403);
  assert.equal(adminPromotesMember.body.error.code, "ROLE_ESCALATION_DENIED");

  const adminModifiesAdmin = await request(`/api/v1/workspaces/${workspaceId}/members/${adminMembershipId}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${otherToken}` },
    body: { role: "member" },
  });
  assert.equal(adminModifiesAdmin.status, 403);

  const adminRemovesOwner = await request(`/api/v1/workspaces/${workspaceId}/members/${ownerMembership._id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${otherToken}` },
  });
  assert.equal(adminRemovesOwner.status, 403);

  const updatedByAdmin = await request(`/api/v1/workspaces/${workspaceId}/members/${teamMemberId}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${otherToken}` },
    body: { role: "viewer" },
  });
  assert.equal(updatedByAdmin.status, 200);
  assert.equal(updatedByAdmin.body.data.member.role, "viewer");

  const restoredByOwner = await request(`/api/v1/workspaces/${workspaceId}/members/${teamMemberId}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: { role: "member" },
  });
  assert.equal(restoredByOwner.status, 200);

  const removed = await request(`/api/v1/workspaces/${workspaceId}/members/${viewerId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${otherToken}` },
  });
  assert.equal(removed.status, 200);
  assert.equal(removed.body.data.memberId, viewerId);

  const removedUserAccess = await request(`/api/v1/workspaces/${workspaceId}`, {
    headers: { Authorization: `Bearer ${viewerToken}` },
  });
  assert.equal(removedUserAccess.status, 403);
});

test("Project APIs support create, retrieval, editing, search and filtering", async () => {
  const viewerRegistration = await request("/api/v1/auth/register", {
    method: "POST",
    body: { name: "Project Viewer", email: "project-viewer@example.test", password: "ProjectViewer123!" },
  });
  assert.equal(viewerRegistration.status, 201);
  projectViewerToken = viewerRegistration.body.data.accessToken;

  const viewerAdded = await request(`/api/v1/workspaces/${workspaceId}/members`, {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: { email: "project-viewer@example.test", role: "viewer" },
  });
  assert.equal(viewerAdded.status, 201);

  const viewerCreate = await request(`/api/v1/workspaces/${workspaceId}/projects`, {
    method: "POST",
    headers: { Authorization: `Bearer ${projectViewerToken}` },
    body: { name: "Viewer Project" },
  });
  assert.equal(viewerCreate.status, 403);

  const ownerCreate = await request(`/api/v1/workspaces/${workspaceId}/projects`, {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: {
      name: "Phoenix Launch",
      description: "Browser and API launch",
      priority: "high",
      status: "in_progress",
      startDate: "2026-12-23",
      endDate: "2026-12-31",
    },
  });
  assert.equal(ownerCreate.status, 201);
  assert.equal(ownerCreate.body.data.project.priority, "high");
  assert.equal(ownerCreate.body.data.project.status, "in_progress");
  projectId = ownerCreate.body.data.project._id;

  const invalidStatus = await request(`/api/v1/workspaces/${workspaceId}/projects`, {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: { name: "Invalid Status", status: "blocked" },
  });
  assert.equal(invalidStatus.status, 422);
  assert.equal(typeof invalidStatus.body.error.fields.status, "string");

  const invalidPriority = await request(`/api/v1/workspaces/${workspaceId}/projects`, {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: { name: "Invalid Priority", priority: "urgent" },
  });
  assert.equal(invalidPriority.status, 422);
  assert.equal(typeof invalidPriority.body.error.fields.priority, "string");

  const invalidDateRange = await request(`/api/v1/workspaces/${workspaceId}/projects`, {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: { name: "Invalid Dates", startDate: "2026-12-31", endDate: "2026-12-23" },
  });
  assert.equal(invalidDateRange.status, 422);
  assert.equal(typeof invalidDateRange.body.error.fields.endDate, "string");

  const memberCreate = await request(`/api/v1/workspaces/${workspaceId}/projects`, {
    method: "POST",
    headers: { Authorization: `Bearer ${teamMemberToken}` },
    body: { name: "Member Project", priority: "low", status: "planning" },
  });
  assert.equal(memberCreate.status, 201);

  const emptyEdit = await request(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${teamMemberToken}` },
    body: {},
  });
  assert.equal(emptyEdit.status, 422);

  const unknownEdit = await request(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${teamMemberToken}` },
    body: { unknownField: "rejected" },
  });
  assert.equal(unknownEdit.status, 422);

  const memberEdit = await request(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${teamMemberToken}` },
    body: { status: "completed", description: "Member updated" },
  });
  assert.equal(memberEdit.status, 200);
  assert.equal(memberEdit.body.data.project.status, "completed");

  const viewerEdit = await request(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${projectViewerToken}` },
    body: { name: "Viewer Edit" },
  });
  assert.equal(viewerEdit.status, 403);

  const getProject = await request(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(getProject.status, 200);
  assert.equal(getProject.body.data.project.name, "Phoenix Launch");

  const invalidProjectId = await request(`/api/v1/workspaces/${workspaceId}/projects/not-an-object-id`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(invalidProjectId.status, 400);
  assert.equal(invalidProjectId.body.error.code, "INVALID_ID");

  const filtered = await request(`/api/v1/workspaces/${workspaceId}/projects?status=completed&priority=high&q=phoenix`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(filtered.status, 200);
  assert.equal(filtered.body.data.projects.length, 1);
  assert.equal(filtered.body.data.projects[0]._id, projectId);

  const crossWorkspace = await request(`/api/v1/workspaces/${otherWorkspaceId}/projects/${projectId}`, {
    headers: { Authorization: `Bearer ${teamMemberToken}` },
  });
  assert.equal(crossWorkspace.status, 403);
});

test("Project archive, unarchive and soft deletion enforce Owner/Admin mutation rules", async () => {
  const viewerArchive = await request(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/archive`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${projectViewerToken}` },
    body: { isArchived: true },
  });
  assert.equal(viewerArchive.status, 403);

  const memberArchive = await request(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/archive`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${teamMemberToken}` },
    body: { isArchived: true },
  });
  assert.equal(memberArchive.status, 403);

  const adminArchive = await request(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/archive`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${otherToken}` },
    body: { isArchived: true },
  });
  assert.equal(adminArchive.status, 200);
  assert.equal(adminArchive.body.data.project.isArchived, true);

  const archivedList = await request(`/api/v1/workspaces/${workspaceId}/projects?archived=true`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(archivedList.status, 200);
  assert.equal(archivedList.body.data.projects.some((project) => project._id === projectId), true);

  const editArchived = await request(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: { name: "Must Unarchive" },
  });
  assert.equal(editArchived.status, 409);

  const adminUnarchive = await request(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/archive`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${otherToken}` },
    body: { isArchived: false },
  });
  assert.equal(adminUnarchive.status, 200);
  assert.equal(adminUnarchive.body.data.project.isArchived, false);

  const memberDelete = await request(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${teamMemberToken}` },
  });
  assert.equal(memberDelete.status, 403);

  const ownerDelete = await request(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(ownerDelete.status, 200);

  const deletedGet = await request(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(deletedGet.status, 404);
});

test("workspace listing, retrieval and owner editing work", async () => {
  const list = await request("/api/v1/workspaces", {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });

  assert.equal(list.status, 200);
  assert.equal(list.body.data.workspaces.length, 1);
  assert.equal(list.body.data.workspaces[0].membershipRole, "owner");

  const get = await request(`/api/v1/workspaces/${workspaceId}`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(get.status, 200);
  assert.equal(get.body.data.membershipRole, "owner");

  const update = await request(`/api/v1/workspaces/${workspaceId}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: {
      name: "Platform Engineering",
      description: "Updated workspace",
    },
  });

  assert.equal(update.status, 200);
  assert.equal(update.body.data.workspace.name, "Platform Engineering");
  assert.equal(update.body.data.workspace.slug, "engineering-team");
  assert.equal(update.body.data.membershipRole, "owner");
});

test("invalid workspace IDs and duplicate slugs return stable client errors", async () => {
  const invalidInput = await request("/api/v1/workspaces", {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: { name: "x", slug: "not a valid slug" },
  });
  assert.equal(invalidInput.status, 422);
  assert.equal(invalidInput.body.error.code, "VALIDATION_ERROR");
  assert.equal(typeof invalidInput.body.error.fields.name, "string");
  assert.equal(typeof invalidInput.body.error.fields.slug, "string");

  const invalidId = await request("/api/v1/workspaces/not-an-object-id", {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(invalidId.status, 400);
  assert.equal(invalidId.body.error.code, "INVALID_ID");

  const duplicateSlug = await request("/api/v1/workspaces", {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: { name: "Duplicate Slug", slug: "engineering-team" },
  });
  assert.equal(duplicateSlug.status, 409);
});

test("workspace creation rolls back if Owner membership creation fails", async () => {
  const workspaceCountBefore = await Workspace.countDocuments({});
  const membershipCountBefore = await WorkspaceMember.countDocuments({});
  const originalCreate = WorkspaceMember.create;

  WorkspaceMember.create = async function failMembershipCreate() {
    throw new Error("forced membership write failure");
  };

  try {
    const response = await request("/api/v1/workspaces", {
      method: "POST",
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: { name: "Transaction Rollback" },
    });
    assert.equal(response.status, 500);
    assert.equal(response.body.error.code, "INTERNAL_ERROR");
  } finally {
    WorkspaceMember.create = originalCreate;
  }

  assert.equal(await Workspace.countDocuments({}), workspaceCountBefore);
  assert.equal(await WorkspaceMember.countDocuments({}), membershipCountBefore);
});

test("logout succeeds", async () => {
  const response = await request("/api/v1/auth/logout", {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}` },
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);

  const tokenStillWorks = await request("/api/v1/auth/me", {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(tokenStillWorks.status, 200);
});
