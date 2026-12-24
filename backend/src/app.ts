import express, { type Application } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { getDBStatus } from "./config/db.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { notFound } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { protect } from "./middleware/auth.js";
import { authController } from "./controllers/authController.js";
import authRoutes from "./routes/authRoutes.js";
import noteRoutes from "./routes/noteRoutes.js";

const app: Application = express();

// Trust only explicitly configured proxy addresses or hop count (defaults to false)
app.set("trust proxy", env.trustProxy);

// First, so preflight requests and rejected bodies still get a request id and a log line
app.use(requestLogger);

app.use(helmet());
app.use(cors({ origin: env.clientUrl, credentials: true }));

app.use(express.json({ limit: "3mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    message: "Notes API is running",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: env.nodeEnv,
    database: getDBStatus(),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/notes", noteRoutes);
app.get("/api/users/me", protect, authController.getMe);

app.use(notFound);
app.use(errorHandler);

export default app;
