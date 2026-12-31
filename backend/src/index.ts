import { app } from "./app";
import { config } from "./config";
import { initDb } from "./database";
import { userRepository } from "./repositories/UserRepository";
import { logger } from "./logging/logger";

// Starts the server. The Express app itself is in app.ts so tests can use it without listening.
initDb()
  .then(() => userRepository.ensureIndexes())
  .then(() => {
    app.listen(config.port, () => logger.info({ port: config.port }, "Server is running"));
  })
  .catch(() => {
    logger.fatal("Failed to initialise database. Server will not start.");
    process.exit(1);
  });
