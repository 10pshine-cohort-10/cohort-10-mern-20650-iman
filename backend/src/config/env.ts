import dotenv from "dotenv";

dotenv.config();

export interface EnvConfig {
  nodeEnv: "development" | "production" | "test";
  port: number;
  host: string;
  trustProxy: false | number | string | string[];
  clientUrl: string;
  mongodbUri: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  jwtExpiresInMs: number;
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

const DURATION_UNIT_MS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
  w: 7 * 24 * 60 * 60 * 1000,
  y: 365.25 * 24 * 60 * 60 * 1000,
};

const parseJwtExpiresIn = (raw = "7d"): { value: string; ms: number } => {
  const value = raw.trim();
  const match = /^([1-9]\d*)([smhdwy])$/.exec(value);
  if (value.length > 100 || !match) {
    throw new Error(`JWT_EXPIRES_IN must be a duration like 15m, 12h or 7d, got "${raw}".`);
  }
  const ms = Number(match[1]) * DURATION_UNIT_MS[match[2]];
  // The auth cookie expires at now + ms, which must be a date JavaScript can represent
  if (Number.isNaN(new Date(Date.now() + ms).getTime())) {
    throw new Error(`JWT_EXPIRES_IN duration "${raw}" is too long for a cookie expiry date.`);
  }
  return { value, ms };
};

const resolveMongoUri = (): string => {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI environment variable must be set.");
  }
  return uri;
};

const parseTrustProxy = (raw = ""): EnvConfig["trustProxy"] => {
  const value = raw.trim();
  if (!value || value.toLowerCase() === "false") return false;
  if (value.toLowerCase() === "true") {
    throw new Error(
      'TRUST_PROXY cannot be "true" (unrestricted). Specify a hop count or trusted proxy address/CIDR.',
    );
  }
  if (/^\d+$/.test(value)) {
    return Number(value);
  }
  const entries = value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  return entries.length === 1 ? entries[0] : entries;
};

const parsedJwtExpiresIn = parseJwtExpiresIn(process.env.JWT_EXPIRES_IN || undefined);

export const env: EnvConfig = {
  nodeEnv,
  port: parsePort(process.env.PORT),
  // Loopback unless HOST is set, e.g. HOST=0.0.0.0 behind an HTTPS proxy
  host: process.env.HOST?.trim() || "127.0.0.1",
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
  mongodbUri: resolveMongoUri(),
  jwtSecret: resolveJwtSecret(),
  jwtExpiresIn: parsedJwtExpiresIn.value,
  jwtExpiresInMs: parsedJwtExpiresIn.ms,
  logLevel: process.env.LOG_LEVEL || "info",
};
