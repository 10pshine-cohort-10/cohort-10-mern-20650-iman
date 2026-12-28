import type { Request, Response } from "express";
import { authService, type AuthService } from "../services/authService.js";
import { setAuthCookie, clearAuthCookie, assertShownUser } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { logger } from "../logger/index.js";
import type { SignupDTO, LoginDTO } from "../validations/authValidation.js";

export class AuthController {
  constructor(private readonly service: AuthService = authService) {}

  public signup = asyncHandler(async (req: Request, res: Response) => {
    const { user, token, sessionId } = await this.service.signup(req.body as SignupDTO);
    setAuthCookie(res, token);
    res.status(201).json({
      success: true,
      message: "Account created successfully",
      data: { user, sessionId },
    });
  });

  public login = asyncHandler(async (req: Request, res: Response) => {
    const { user, token, sessionId } = await this.service.login(req.body as LoginDTO);
    setAuthCookie(res, token);
    res.json({ success: true, message: "Logged in successfully", data: { user, sessionId } });
  });

  public logout = (req: Request, res: Response): void => {
    // A missing or invalid cookie is still cleared; a valid one for another account is kept
    assertShownUser(req, 409);
    clearAuthCookie(res);
    logger.info({ userId: req.user?.id, event: "user.logout" }, "User logged out");
    res.json({ success: true, message: "Logged out successfully" });
  };

  public getMe = (req: Request, res: Response): void => {
    res.json({ success: true, data: { user: req.user, sessionId: req.sessionId } });
  };
}

export const authController = new AuthController();
