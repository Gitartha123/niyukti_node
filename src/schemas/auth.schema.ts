import { z } from "zod";

export const registerSchema = z.object({
    username: z.string().min(3, "Username must be at least 3 characters").max(50, "Username too long"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    name: z.string().min(2, "Name must be at least 2 characters").max(100, "Name too long"),
    user_level: z.number().int().optional(),
});

export const loginSchema = z.object({
    username: z.string().min(1, "Username is required"),
    encryptedPassword: z.string().min(1, "Password is required"),
});
