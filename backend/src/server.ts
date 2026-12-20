import { setTimeout as sleep } from "node:timers/promises";
import app from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./logger/index.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { ensureUserIndexes } from "./config/userIndexes.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;
const MAX_RETRY_DELAY_MS = 30_000;

let isShuttingDown = false;
let exitCode = 0;

// Keep retrying in the background with exponential backoff so the API (and /api/health)
// stays up while MongoDB is starting or temporarily unreachable.
const connectWithRetry = async (): Promise<void> => {
  for (let attempt = 1, delay = 1000; !isShuttingDown; attempt++) {
    try {
      await connectDB();
      await ensureUserIndexes();
      return;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      const log = attempt <= 5 ? logger.warn.bind(logger) : logger.error.bind(logger);
      log(`MongoDB setup attempt ${attempt} failed: ${message}. Retrying in ${delay}ms`);
      await sleep(delay);
      delay = Math.min(delay * 2, MAX_RETRY_DELAY_MS);
    }
  }
};

const shutdown = (trigger: string, code: number): void => {
  if (code !== 0) exitCode = code;
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info(`Shutting down (${trigger})`);

  // Don't wait forever on open connections
  setTimeout(() => {
    logger.error("Shutdown timed out, forcing exit");
    process.exit(exitCode || 1);
  }, SHUTDOWN_TIMEOUT_MS).unref();

  const closeDatabase = async (): Promise<void> => {
    try {
      await disconnectDB();
    } catch (err: unknown) {
      logger.error({ err }, "Error while disconnecting from MongoDB");
      exitCode ||= 1;
    } finally {
      process.exit(exitCode);
    }
  };

  server.close((err?: Error) => {
    if (err) {
      logger.error({ err }, "Error while closing HTTP server");
      exitCode = 1;
    }
    void closeDatabase();
  });
};

process.on("uncaughtException", (err: Error) => {
  logger.fatal({ err }, `Uncaught exception: ${err.message}`);
  shutdown("uncaughtException", 1);
});

process.on("unhandledRejection", (reason: unknown) => {
  logger.fatal({ reason }, "Unhandled promise rejection");
  shutdown("unhandledRejection", 1);
});

process.on("SIGTERM", () => shutdown("SIGTERM", 0));
process.on("SIGINT", () => shutdown("SIGINT", 0));

const listenHost = env.nodeEnv === "production" ? "0.0.0.0" : "127.0.0.1";

const server = app.listen(env.port, listenHost, (err?: Error) => {
  if (err) {
    logger.fatal({ err }, `Failed to bind ${listenHost}:${env.port}`);
    shutdown("listenError", 1);
    return;
  }
  logger.info(`Server listening on ${listenHost}:${env.port} [${env.nodeEnv}]`);
});

void connectWithRetry();
