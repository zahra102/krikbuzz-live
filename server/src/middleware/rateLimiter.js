import rateLimit from "express-rate-limit";
export const chatRateLimiter = rateLimit({ windowMs: 10_000, limit: 5, standardHeaders: "draft-7", legacyHeaders: false, message: { error: "Too many messages. Try again shortly." } });
