import app from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./logger/index.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

let isShuttingDown = false;
let exitCode = 0;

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

  server.close((err?: Error) => {
    if (err) {
      logger.error({ err }, "Error while closing HTTP server");
      exitCode = 1;
    }
    process.exit(exitCode);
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

const server = app.listen(env.port, (err?: Error) => {
  if (err) {
    logger.fatal({ err }, `Failed to bind port ${env.port}`);
    shutdown("listenError", 1);
    return;
  }
  logger.info(`Server listening on port ${env.port} [${env.nodeEnv}]`);
});
