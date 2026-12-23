import test from "node:test";
import assert from "node:assert/strict";

process.env.JWT_ACCESS_SECRET = "flowsync-error-test-secret-at-least-32-characters";
process.env.CORS_ORIGINS = "http://localhost:5173";

const { default: app } = await import("../src/app.js");
let server;
let baseUrl;

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, options);
  return {
    status: response.status,
    headers: response.headers,
    body: await response.json(),
  };
}

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test("Zod validation errors return field details in the existing error envelope", async () => {
  const response = await request("/api/v1/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "x", email: "invalid", password: "1" }),
  });

  assert.equal(response.status, 422);
  assert.equal(response.body.success, false);
  assert.equal(response.body.error.code, "VALIDATION_ERROR");
  assert.equal(response.body.error.message, "The request contains invalid fields.");
  assert.equal(typeof response.body.error.fields.name, "string");
  assert.equal(typeof response.body.error.fields.email, "string");
  assert.equal(typeof response.body.error.fields.password, "string");
});

test("malformed JSON returns stable generic HTTP 400 without parser details", async () => {
  const response = await request("/api/v1/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{not valid json",
  });

  assert.equal(response.status, 400);
  assert.deepEqual(response.body, {
    success: false,
    error: {
      code: "INVALID_JSON",
      message: "Request body must contain valid JSON.",
    },
  });
});

test("CORS allows the configured Vite origin and rejects other browser origins", async () => {
  const allowed = await request("/api/v1/health", {
    headers: { Origin: "http://localhost:5173" },
  });
  assert.equal(allowed.headers.get("access-control-allow-origin"), "http://localhost:5173");

  const rejected = await request("/api/v1/health", {
    headers: { Origin: "https://unapproved.example" },
  });
  assert.equal(rejected.status, 403);
  assert.equal(rejected.body.error.code, "CORS_ORIGIN_NOT_ALLOWED");
});
