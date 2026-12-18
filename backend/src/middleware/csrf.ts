import type { Request, Response, NextFunction } from "express";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { COOKIE_NAME } from "./auth.js";

const normalizeOrigin = (raw: string): string | null => {
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
};

export const requireTrustedOrigin = (req: Request, _res: Response, next: NextFunction): void => {
  const allowedOrigin = normalizeOrigin(env.clientUrl);
  const fetchSite = req.headers["sec-fetch-site"];

  const originHeader = req.headers.origin;
  if (typeof originHeader === "string") {
    const requestOrigin = normalizeOrigin(originHeader);
    if (!allowedOrigin || requestOrigin !== allowedOrigin) {
      throw new AppError("Untrusted request origin", 403, "FORBIDDEN_ORIGIN");
    }
    next();
    return;
  }

  // CLIENT_URL may be on another site, but then the browser also sends its Origin (checked above)
  if (fetchSite === "cross-site") {
    throw new AppError("Cross-site request blocked", 403, "FORBIDDEN_ORIGIN");
  }

  const refererHeader = req.headers.referer;
  if (typeof refererHeader === "string") {
    const refererOrigin = normalizeOrigin(refererHeader);
    if (!allowedOrigin || refererOrigin !== allowedOrigin) {
      throw new AppError("Untrusted request referer", 403, "FORBIDDEN_ORIGIN");
    }
    next();
    return;
  }

  // Browsers attach the cookie by themselves, so it needs proof of origin. Bearer clients do not.
  if (req.cookies?.[COOKIE_NAME]) {
    throw new AppError("Request origin is required", 403, "FORBIDDEN_ORIGIN");
  }

  next();
};
