import test from "node:test";
import assert from "node:assert/strict";
import {
  EnvironmentConfigurationError,
  parseCorsOrigins,
  validateEnvironment,
} from "../src/config/environment.js";

const validEnvironment = {
  MONGODB_URI: "mongodb://127.0.0.1:27018/flowsync-test",
  JWT_ACCESS_SECRET: "flowsync-test-secret-that-is-at-least-32-characters",
  JWT_ACCESS_EXPIRES_IN: "24h",
  PORT: "5001",
  CORS_ORIGINS: "http://localhost:5173",
};

test("environment validator accepts the backend test configuration", () => {
  const configuration = validateEnvironment(validEnvironment);

  assert.equal(configuration.mongoUri, validEnvironment.MONGODB_URI);
  assert.equal(configuration.jwtAccessExpiresIn, "24h");
  assert.equal(configuration.port, 5001);
  assert.deepEqual(configuration.corsOrigins, ["http://localhost:5173"]);
});

test("environment validator requires MongoDB URI and a strong non-placeholder JWT secret", () => {
  assert.throws(
    () => validateEnvironment({ ...validEnvironment, MONGODB_URI: "", JWT_ACCESS_SECRET: "short" }),
    (error) => error instanceof EnvironmentConfigurationError
      && error.message.includes("MONGODB_URI")
      && error.message.includes("JWT_ACCESS_SECRET")
      && !error.message.includes("short"),
  );
});

test("environment validator rejects invalid JWT duration and port", () => {
  assert.throws(
    () => validateEnvironment({ ...validEnvironment, JWT_ACCESS_EXPIRES_IN: "tomorrow", PORT: "70000" }),
    (error) => error instanceof EnvironmentConfigurationError
      && error.message.includes("JWT_ACCESS_EXPIRES_IN")
      && error.message.includes("PORT"),
  );
});

test("CORS origins are explicit, normalized, and reject wildcard or URL paths", () => {
  assert.deepEqual(
    parseCorsOrigins("http://localhost:5173, https://app.example.com/"),
    ["http://localhost:5173", "https://app.example.com"],
  );
  assert.throws(() => parseCorsOrigins("*"), EnvironmentConfigurationError);
  assert.throws(() => parseCorsOrigins("http://localhost:5173/path"), EnvironmentConfigurationError);
});
