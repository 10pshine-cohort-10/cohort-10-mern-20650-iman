import { Router } from "express";
import { authController } from "../controllers/authController.js";
import { validateBody } from "../middleware/validate.js";
import { signupSchema, loginSchema } from "../validations/authValidation.js";
import { protect, optionalAuth } from "../middleware/auth.js";
import { requireTrustedOrigin } from "../middleware/csrf.js";
import { authLimiter } from "../middleware/rateLimiter.js";
import { requireUserIndexes } from "../config/userIndexes.js";

const router = Router();

router.post(
  "/signup",
  requireTrustedOrigin,
  authLimiter,
  validateBody(signupSchema),
  requireUserIndexes,
  authController.signup,
);
router.post(
  "/login",
  requireTrustedOrigin,
  authLimiter,
  validateBody(loginSchema),
  authController.login,
);
router.post("/logout", requireTrustedOrigin, optionalAuth, authController.logout);
router.get("/me", protect, authController.getMe);

export default router;
