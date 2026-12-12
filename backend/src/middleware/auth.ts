import type { Request, Response, NextFunction, CookieOptions } from "express";
import { authService } from "../services/authService.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const COOKIE_NAME = "token";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const baseCookieOptions = (): CookieOptions => {
  const isProduction = env.nodeEnv === "production";
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/",
  };
};

export const setAuthCookie = (res: Response, token: string): void => {
  res.cookie(COOKIE_NAME, token, { ...baseCookieOptions(), maxAge: SEVEN_DAYS_MS });
};

export const clearAuthCookie = (res: Response): void => {
  res.clearCookie(COOKIE_NAME, baseCookieOptions());
};

const extractToken = (req: Request): string | undefined => {
  const cookieToken: unknown = req.cookies?.[COOKIE_NAME];
  if (typeof cookieToken === "string" && cookieToken) return cookieToken;

  const header = req.headers.authorization;
  return header?.startsWith("Bearer ") ? header.slice(7) : undefined;
};

export const protect = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const token = extractToken(req);
  if (!token) {
    throw new AppError("You are not logged in. Please log in to get access.", 401, "UNAUTHORIZED");
  }

  let userId: string;
  try {
    userId = authService.verifyToken(token).id;
  } catch {
    throw new AppError("Invalid or expired session. Please log in again.", 401, "INVALID_TOKEN");
  }

  req.user = await authService.getCurrentUser(userId);
  next();
});

// Like protect, but never rejects: logout must still clear a stale or invalid cookie.
export const optionalAuth = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const token = extractToken(req);
    if (token) {
      try {
        req.user = await authService.getCurrentUser(authService.verifyToken(token).id);
      } catch {
        req.user = undefined;
      }
    }
    next();
  },
);
