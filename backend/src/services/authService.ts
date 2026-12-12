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
}

const toAuthUser = (user: IUser): AuthenticatedUser => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
});

const invalidCredentials = (): AppError =>
  new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");

export class AuthService {
  constructor(private readonly userRepo: UserRepository = userRepository) {}

  public signToken(userId: string): string {
    return jwt.sign({ id: userId }, env.jwtSecret, {
      expiresIn: env.jwtExpiresIn,
    } as jwt.SignOptions);
  }

  public verifyToken(token: string): JwtPayload {
    return jwt.verify(token, env.jwtSecret) as JwtPayload;
  }

  public async signup(dto: SignupDTO): Promise<AuthResult> {
    if (await this.userRepo.findByEmail(dto.email)) {
      throw new AppError("A user with this email already exists", 409, "USER_ALREADY_EXISTS");
    }

    const passwordHash = await bcryptjs.hash(dto.password, 12);
    const user = await this.userRepo.create({ name: dto.name, email: dto.email, passwordHash });

    const authUser = toAuthUser(user);
    logger.info({ userId: authUser.id, event: "user.signup" }, "User signed up");
    return { user: authUser, token: this.signToken(authUser.id) };
  }

  public async login(dto: LoginDTO): Promise<AuthResult> {
    const user = await this.userRepo.findByEmailWithPassword(dto.email);
    const passwordMatches = user ? await bcryptjs.compare(dto.password, user.passwordHash) : false;

    if (!user || !passwordMatches) {
      logger.warn({ email: dto.email, event: "user.login_failed" }, "Failed login attempt");
      throw invalidCredentials();
    }

    const authUser = toAuthUser(user);
    logger.info({ userId: authUser.id, event: "user.login" }, "User logged in");
    return { user: authUser, token: this.signToken(authUser.id) };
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
