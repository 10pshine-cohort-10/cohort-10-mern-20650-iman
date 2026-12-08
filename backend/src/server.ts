import type { Server } from "node:http";
import app from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./logger/index.js";
import { connectDB, disconnectDB } from "./config/db.js";

let server: Server | undefined;
let isShuttingDown = false;
let exitStatusCode = 0;
let isConnecting = false;

// Retry connecting to MongoDB using bounded exponential backoff
const connectWithRetry = async (maxAttempts = 10, baseDelayMs = 2000): Promise<void> => {
  if (isConnecting) {
    return;
  }
  isConnecting = true;

  try {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        await connectDB();
        return;
      } catch (dbError: unknown) {
        const err = dbError instanceof Error ? dbError : new Error(String(dbError));
        const isFinalFailure = attempt === maxAttempts - 1;

        if (isFinalFailure) {
          logger.error(
            { err },
            `MongoDB connection failed after ${maxAttempts} attempts. Server running; health check will report DB status.`,
          );
        } else {
          const delay = Math.min(baseDelayMs * 2 ** attempt, 30000);
          logger.warn(
            `MongoDB connection attempt ${attempt + 1}/${maxAttempts} failed: ${err.message}. Retrying in ${delay}ms...`,
          );
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }
  } finally {
    isConnecting = false;
  }
};

const startServer = async (): Promise<void> => {
  try {
    // Start DB connection with retry in background so server listens immediately
    void connectWithRetry();

    server = app.listen(env.port, () => {
      logger.info(
        `🚀 Server started on port ${env.port} in [${env.nodeEnv}] mode. Health check at http://localhost:${env.port}/api/health`,
      );
    });
  } catch (error: unknown) {
    const err = error instanceof Error ? error : new Error(String(error));
    logger.fatal({ err }, `Failed to start server: ${err.message}`);
    process.exit(1);
  }
};

void startServer();

// Unified, idempotent graceful shutdown with local try/catch around DB disconnect
const shutdown = (trigger: string, exitCode: number): void => {
  try {
    if (exitCode !== 0) {
      exitStatusCode = exitCode;
    }

    if (isShuttingDown) {
      logger.warn(`Shutdown already in progress. Retained failure exit code ${exitStatusCode} from ${trigger}.`);
      return;
    }
    isShuttingDown = true;

    logger.info(`Shutting down initiated by ${trigger} (exit code ${exitCode}). Closing HTTP server and database...`);

    // Enforce 10-second deadline for in-flight requests on signals and unhandled rejections
    const forceExitTimer = setTimeout(() => {
      logger.error("Could not close connections in time, forcefully shutting down");
      process.exit(exitStatusCode !== 0 ? exitStatusCode : 1);
    }, 10000);
    forceExitTimer.unref();

    const closeDatabase = async (): Promise<void> => {
      try {
        await disconnectDB();
      } catch (dbErr: unknown) {
        const err = dbErr instanceof Error ? dbErr : new Error(String(dbErr));
        logger.error({ err }, "Error while disconnecting database during shutdown");
      } finally {
        process.exit(exitStatusCode);
      }
    };

    if (server) {
      try {
        server.close((err?: Error) => {
          try {
            if (err) {
              logger.error({ err }, "Error occurred while closing HTTP server");
              exitStatusCode = 1;
            } else {
              logger.info("HTTP server closed.");
            }
          } catch (callbackErr: unknown) {
            const errObj = callbackErr instanceof Error ? callbackErr : new Error(String(callbackErr));
            logger.error({ err: errObj }, "Error in server close callback");
            exitStatusCode = 1;
          } finally {
            void closeDatabase();
          }
        });
      } catch (serverCloseErr: unknown) {
        const errObj = serverCloseErr instanceof Error ? serverCloseErr : new Error(String(serverCloseErr));
        logger.error({ err: errObj }, "Error initiating server.close");
        exitStatusCode = 1;
        void closeDatabase();
      }
    } else {
      void closeDatabase();
    }
  } catch (shutdownErr: unknown) {
    const errObj = shutdownErr instanceof Error ? shutdownErr : new Error(String(shutdownErr));
    logger.error({ err: errObj }, `Unexpected error during shutdown initiated by ${trigger}`);
    process.exit(exitStatusCode !== 0 ? exitStatusCode : 1);
  }
};

// Process-level uncaught exception handler
process.on("uncaughtException", (err: Error) => {
  try {
    logger.fatal({ err }, `Uncaught Exception thrown: ${err.message}. Shutting down...`);
  } catch (logErr: unknown) {
    const logErrObj = logErr instanceof Error ? logErr : new Error(String(logErr));
    logger.error({ err: logErrObj }, "Failed to log uncaught exception");
  } finally {
    shutdown("uncaughtException", 1);
  }
});

// Process-level unhandled promise rejection handler
process.on("unhandledRejection", (reason: unknown) => {
  try {
    logger.fatal(
      { reason },
      `Unhandled Promise Rejection: ${reason instanceof Error ? reason.message : String(reason)}. Shutting down...`,
    );
  } catch (logErr: unknown) {
    const logErrObj = logErr instanceof Error ? logErr : new Error(String(logErr));
    logger.error({ err: logErrObj }, "Failed to log unhandled rejection");
  } finally {
    shutdown("unhandledRejection", 1);
  }
});

// Graceful shutdown on termination signals
process.on("SIGTERM", () => {
  try {
    shutdown("SIGTERM", 0);
  } catch (err: unknown) {
    const errObj = err instanceof Error ? err : new Error(String(err));
    logger.error({ err: errObj }, "Error in SIGTERM handler");
    process.exit(1);
  }
});

process.on("SIGINT", () => {
  try {
    shutdown("SIGINT", 0);
  } catch (err: unknown) {
    const errObj = err instanceof Error ? err : new Error(String(err));
    logger.error({ err: errObj }, "Error in SIGINT handler");
    process.exit(1);
  }
});
