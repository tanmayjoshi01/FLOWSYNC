import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateEnvironment } from "./config/environment.js";

const serverDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(serverDirectory, "../.env") });

async function startServer() {
  const configuration = validateEnvironment();
  process.env.JWT_ACCESS_EXPIRES_IN = configuration.jwtAccessExpiresIn;
  process.env.CORS_ORIGINS = configuration.corsOrigins.join(",");

  const [
    { default: app },
    { default: connectDatabase, initializeModelIndexes },
  ] = await Promise.all([
    import("./app.js"),
    import("./config/database.js"),
  ]);

  await connectDatabase(configuration.mongoUri);
  await initializeModelIndexes();

  app.listen(configuration.port, () => {
    console.log(`FLOWSYNC API listening on port ${configuration.port}`);
  });
}

startServer().catch((error) => {
  if (error?.name === "EnvironmentConfigurationError") {
    console.error(error.message);
  } else {
    console.error("Failed to start FLOWSYNC API. Verify MongoDB connectivity and server configuration.");
  }
  process.exit(1);
});
