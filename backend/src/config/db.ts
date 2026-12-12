import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "../logger/index.js";

mongoose.connection.on("connected", () => logger.info("MongoDB connected"));
mongoose.connection.on("disconnected", () => logger.warn("MongoDB disconnected"));
mongoose.connection.on("error", (err: Error) => {
  logger.error({ err }, `MongoDB connection error: ${err.message}`);
});

// Log only host and db name, never the credentials inside the URI
const describeTarget = (uri: string): string => {
  try {
    const { host, pathname } = new URL(uri);
    return `host=${host}, db=${pathname.slice(1) || "default"}`;
  } catch {
    return "configured MongoDB target";
  }
};

export const connectDB = async (): Promise<void> => {
  logger.info(`Connecting to MongoDB (${describeTarget(env.mongodbUri)})`);
  await mongoose.connect(env.mongodbUri, { serverSelectionTimeoutMS: 5000, autoIndex: true });
};

export const disconnectDB = async (): Promise<void> => {
  if (mongoose.connection.readyState !== mongoose.ConnectionStates.disconnected) {
    await mongoose.disconnect();
  }
};

const STATES = ["disconnected", "connected", "connecting", "disconnecting"] as const;

export const getDBStatus = (): { status: (typeof STATES)[number]; readyState: number } => {
  const readyState = mongoose.connection.readyState as number;
  return { status: STATES[readyState] ?? "disconnected", readyState };
};
