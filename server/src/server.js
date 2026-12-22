import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const serverDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(serverDirectory, "../.env") });

const { default: app } = await import("./app.js");
const { default: connectDatabase } = await import("./config/database.js");

const port = Number(process.env.PORT || 5001);

async function startServer() {
  await connectDatabase();

  app.listen(port, () => {
    console.log(`FLOWSYNC API listening on port ${port}`);
  });
}

startServer().catch((error) => {
  console.error("Failed to start FLOWSYNC API:", error.message);
  process.exit(1);
});
