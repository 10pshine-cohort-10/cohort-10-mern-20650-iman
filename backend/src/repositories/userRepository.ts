import { User, type IUser } from "../models/User.js";

export class UserRepository {
  public findByEmail(email: string): Promise<IUser | null> {
    return User.findOne({ email }).exec();
  }

  public findByEmailWithPassword(email: string): Promise<IUser | null> {
    return User.findOne({ email }).select("+passwordHash").exec();
  }

  public findById(id: string): Promise<IUser | null> {
    return User.findById(id).exec();
  }

  public create(data: Pick<IUser, "name" | "email" | "passwordHash">): Promise<IUser> {
    return User.create(data);
  }
}

export const userRepository = new UserRepository();
