import { randomUUID } from "node:crypto";
import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";
import { userRepository, type UserRepository } from "../repositories/userRepository.js";
import type { IUser } from "../models/User.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { logger } from "../logger/index.js";
import type { SignupDTO, LoginDTO } from "../validations/authValidation.js";
import type { AuthenticatedUser, JwtPayload } from "../types/auth.js";

export interface AuthResult {
  user: AuthenticatedUser;
  token: string;
  sessionId: string;
}

const toAuthUser = (user: IUser): AuthenticatedUser => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
});

const JWT_ALGORITHM = "HS256";
const BCRYPT_ROUNDS = 12;

// Compared against when the email is unknown, so a login costs one bcrypt check either way
// and response time does not reveal whether an account exists.
const DUMMY_PASSWORD_HASH = bcryptjs.hashSync("no-such-user", BCRYPT_ROUNDS);

const invalidCredentials = (): AppError =>
  new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");

export class AuthService {
  constructor(private readonly userRepo: UserRepository = userRepository) {}

  // Each sign-in gets its own session ID, so a tab can prove which sign-in it is showing
  private startSession(user: AuthenticatedUser): AuthResult {
    const sessionId = randomUUID();
    const token = jwt.sign({ id: user.id, sid: sessionId }, env.jwtSecret, {
      algorithm: JWT_ALGORITHM,
      expiresIn: env.jwtExpiresIn,
    } as jwt.SignOptions);
    return { user, token, sessionId };
  }

  public verifyToken(token: string): JwtPayload {
    const payload = jwt.verify(token, env.jwtSecret, { algorithms: [JWT_ALGORITHM] });
    if (typeof payload === "string" || typeof payload.id !== "string") {
      throw new jwt.JsonWebTokenError("Invalid token payload");
    }
    return payload as JwtPayload;
  }

  public async signup(dto: SignupDTO): Promise<AuthResult> {
    if (await this.userRepo.findByEmail(dto.email)) {
      throw new AppError("A user with this email already exists", 409, "USER_ALREADY_EXISTS");
    }

    const passwordHash = await bcryptjs.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.userRepo.create({ name: dto.name, email: dto.email, passwordHash });

    const authUser = toAuthUser(user);
    logger.info({ userId: authUser.id, event: "user.signup" }, "User signed up");
    return this.startSession(authUser);
  }

  public async login(dto: LoginDTO): Promise<AuthResult> {
    const user = await this.userRepo.findByEmailWithPassword(dto.email);
    const passwordMatches = await bcryptjs.compare(
      dto.password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );

    if (!user || !passwordMatches) {
      logger.warn({ email: dto.email, event: "user.login_failed" }, "Failed login attempt");
      throw invalidCredentials();
    }

    const authUser = toAuthUser(user);
    logger.info({ userId: authUser.id, event: "user.login" }, "User logged in");
    return this.startSession(authUser);
  }

  public async getCurrentUser(userId: string): Promise<AuthenticatedUser & { createdAt: Date }> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new AppError(
        "The user belonging to this token no longer exists",
        401,
        "USER_NOT_FOUND",
      );
    }
    return { ...toAuthUser(user), createdAt: user.createdAt };
  }
}

export const authService = new AuthService();
