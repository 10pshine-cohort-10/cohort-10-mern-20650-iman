import dotenv from "dotenv";

dotenv.config();

export interface EnvConfig {
  nodeEnv: "development" | "production" | "test";
  port: number;
  clientUrl: string;
  mongodbUri: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  logLevel: string;
}

const validNodeEnvs = ["development", "production", "test"] as const;
const rawNodeEnv = process.env.NODE_ENV;
const nodeEnv: EnvConfig["nodeEnv"] =
  rawNodeEnv && validNodeEnvs.includes(rawNodeEnv as (typeof validNodeEnvs)[number])
    ? (rawNodeEnv as EnvConfig["nodeEnv"])
    : "production";

const PLACEHOLDER_JWT_SECRETS = new Set([
  "default_jwt_secret_change_me",
  "change_me",
  "changeme",
  "your_jwt_secret",
]);

const resolveJwtSecret = (): string => {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret || PLACEHOLDER_JWT_SECRETS.has(secret.toLowerCase())) {
    throw new Error(
      "JWT_SECRET environment variable must be set to a secure, non-placeholder value.",
    );
  }
  return secret;
};

const parsePort = (raw = "5000"): number => {
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT must be an integer between 1 and 65535, got "${raw}".`);
  }
  return port;
};

const parseJwtExpiresIn = (raw = "7d"): string => {
  const value = raw.trim();
  if (value.length > 100 || !/^[1-9]\d*[smhdwy]$/.test(value)) {
    throw new Error(`JWT_EXPIRES_IN must be a duration like 15m, 12h or 7d, got "${raw}".`);
  }
  return value;
};

const resolveMongoUri = (): string => {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI environment variable must be set.");
  }
  return uri;
};

export const env: EnvConfig = {
  nodeEnv,
  port: parsePort(process.env.PORT),
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
  mongodbUri: resolveMongoUri(),
  jwtSecret: resolveJwtSecret(),
  jwtExpiresIn: parseJwtExpiresIn(process.env.JWT_EXPIRES_IN || undefined),
  logLevel: process.env.LOG_LEVEL || "info",
};
