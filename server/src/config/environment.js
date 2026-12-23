const DEFAULT_CORS_ORIGINS = ["http://localhost:5173"];
const JWT_EXPIRY_PATTERN = /^[1-9]\d*(?:ms|s|m|h|d|w|y)$/;

export class EnvironmentConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = "EnvironmentConfigurationError";
  }
}

export function parseCorsOrigins(value) {
  const configuredOrigins = value === undefined
    ? DEFAULT_CORS_ORIGINS
    : value.split(",").map((origin) => origin.trim()).filter(Boolean);

  if (configuredOrigins.length === 0) {
    throw new EnvironmentConfigurationError("CORS_ORIGINS must contain at least one origin.");
  }

  const origins = configuredOrigins.map((origin) => {
    if (origin === "*") {
      throw new EnvironmentConfigurationError("CORS_ORIGINS must not use a wildcard origin.");
    }

    let parsedOrigin;
    try {
      parsedOrigin = new URL(origin);
    } catch {
      throw new EnvironmentConfigurationError("CORS_ORIGINS contains an invalid origin.");
    }

    if (!['http:', 'https:'].includes(parsedOrigin.protocol)
      || parsedOrigin.pathname !== "/"
      || parsedOrigin.search
      || parsedOrigin.hash) {
      throw new EnvironmentConfigurationError("CORS_ORIGINS values must be HTTP or HTTPS origins without paths.");
    }

    return parsedOrigin.origin;
  });

  return [...new Set(origins)];
}

export function validateEnvironment(environment = process.env) {
  const errors = [];
  const mongoUri = environment.MONGODB_URI?.trim();
  const jwtAccessSecret = environment.JWT_ACCESS_SECRET?.trim();
  const jwtAccessExpiresIn = environment.JWT_ACCESS_EXPIRES_IN?.trim() || "24h";
  const port = Number(environment.PORT || 5001);

  if (!mongoUri || !/^mongodb(?:\+srv)?:\/\//i.test(mongoUri)) {
    errors.push("MONGODB_URI must be a MongoDB connection string");
  }

  if (!jwtAccessSecret || jwtAccessSecret.length < 32 || /replace|change.?me|example/i.test(jwtAccessSecret)) {
    errors.push("JWT_ACCESS_SECRET must be a non-placeholder value of at least 32 characters");
  }

  if (!JWT_EXPIRY_PATTERN.test(jwtAccessExpiresIn)) {
    errors.push("JWT_ACCESS_EXPIRES_IN must be a positive duration such as 24h");
  }

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    errors.push("PORT must be an integer between 1 and 65535");
  }

  let corsOrigins = [];
  try {
    corsOrigins = parseCorsOrigins(environment.CORS_ORIGINS);
  } catch (error) {
    errors.push(error.message);
  }

  if (errors.length > 0) {
    throw new EnvironmentConfigurationError(`Invalid environment configuration: ${errors.join("; ")}.`);
  }

  return {
    mongoUri,
    jwtAccessSecret,
    jwtAccessExpiresIn,
    port,
    corsOrigins,
  };
}
