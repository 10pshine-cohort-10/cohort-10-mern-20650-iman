import type { Request, Response, NextFunction } from "express";
import type { CookieOptions } from "express";
import { authService } from "../services/authService.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const getCookieOptions = (): CookieOptions => {
  const isProduction = env.nodeEnv === "production";
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: "/",
  };
};

export const setAuthCookie = (res: Response, token: string): void => {
  res.cookie("token", token, getCookieOptions());
};

export const clearAuthCookie = (res: Response): void => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: env.nodeEnv === "production",
    sameSite: env.nodeEnv === "production" ? "none" : "lax",
    path: "/",
  });
};

const extractToken = (req: Request): string | undefined => {
  if (req.cookies && req.cookies.token) {
    return req.cookies.token as string;
  }
  if (req.headers.authorization && req.headers.authorization.startsWith("Bearer ")) {
    return req.headers.authorization.split(" ")[1];
  }
  return undefined;
};

export const protect = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const token = extractToken(req);

    if (!token) {
      throw new AppError(
        "You are not logged in. Please log in to get access.",
        401,
        "UNAUTHORIZED",
      );
    }

    let decoded;
    try {
      decoded = authService.verifyToken(token);
    } catch {
      throw new AppError("Invalid or expired session. Please log in again.", 401, "INVALID_TOKEN");
    }

    const currentUser = await authService.getCurrentUser(decoded.id);
    req.user = currentUser;
    next();
  },
);

export const optionalAuth = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const token = extractToken(req);
    if (!token) {
      next();
      return;
    }

    try {
      const decoded = authService.verifyToken(token);
      req.user = await authService.getCurrentUser(decoded.id);
    } catch {
      // Allow logout to proceed and clear cookies even with expired or invalid tokens
    }

    next();
  },
);
