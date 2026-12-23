import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../src/models/User.js";
import Workspace from "../src/models/Workspace.js";
import WorkspaceMember from "../src/models/WorkspaceMember.js";

process.env.JWT_ACCESS_SECRET = "flowsync-test-secret-that-is-at-least-32-characters";
process.env.JWT_ACCESS_EXPIRES_IN = "24h";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27018/flowsync-test?replicaSet=flowsync-test-rs";
process.env.CORS_ORIGINS = "http://localhost:5173";

const { default: app } = await import("../src/app.js");
const { default: connectDatabase } = await import("../src/config/database.js");

let server;
let baseUrl;
let ownerToken;
let otherToken;
let workspaceId;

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
  await Promise.all([User.createIndexes(), Workspace.createIndexes(), WorkspaceMember.createIndexes()]);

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

  const crossWorkspace = await request(`/api/v1/workspaces/${otherWorkspace.body.data.workspace._id}`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(crossWorkspace.status, 403);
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
