import { rateLimit } from "express-rate-limit";

export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 50,
    skip: () => process.env.NODE_ENV === "test",
    message: { success: false, message: "Too many attempts. Try again in a few minutes." },
});
