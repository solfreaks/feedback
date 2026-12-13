import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { googleAuth, adminLogin, createAdmin, changePassword, authenticate } from "../middleware/auth";
import { adminGuard, superAdminGuard } from "../middleware/adminGuard";

const router = Router();

// Brute-force protection: 10 failed admin logins per IP per 15 minutes.
// Successful logins don't count, so legitimate admins aren't locked out.
const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many login attempts. Please try again in 15 minutes." },
});

// Guessing the current password via the change-password endpoint.
const changePasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many attempts. Please try again in 15 minutes." },
});

// Mobile apps — Google sign-in
router.post("/google", googleAuth);

// Admin panel — email + password login
router.post("/admin/login", adminLoginLimiter, adminLogin);

// Create new admin account (super_admin only)
router.post("/admin/register", authenticate, superAdminGuard, createAdmin);

// Change password (authenticated admin)
router.patch("/admin/password", authenticate, adminGuard, changePasswordLimiter, changePassword);

export default router;
