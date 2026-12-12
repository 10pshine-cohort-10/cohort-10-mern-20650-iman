import { z } from "zod";

const MAX_BCRYPT_BYTES = 72;

const withinBcryptByteLimit = (value: string): boolean =>
  Buffer.byteLength(value, "utf8") <= MAX_BCRYPT_BYTES;

export const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters long")
    .max(50, "Name cannot exceed 50 characters"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters long")
    .refine(withinBcryptByteLimit, `Password cannot exceed ${MAX_BCRYPT_BYTES} UTF-8 bytes`),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address"),
  password: z
    .string()
    .min(1, "Password is required")
    .refine(withinBcryptByteLimit, `Password cannot exceed ${MAX_BCRYPT_BYTES} UTF-8 bytes`),
});

export type SignupDTO = z.infer<typeof signupSchema>;
export type LoginDTO = z.infer<typeof loginSchema>;
