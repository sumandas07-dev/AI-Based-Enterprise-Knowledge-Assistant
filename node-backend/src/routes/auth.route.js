import { Router } from "express";
import {
    setupStatus,
    login,
    resetPassword,
    refreshAccessToken,
    logout,
    forgotPassword,
    verifyOtp,
    signupAdmin,
    getMe,
} from "../controllers/auth.controller.js";
import {
    authenticateUser,
    optionalAuthenticateUser,
} from "../middleware/auth.middleware.js";
import { createRateLimiter } from "../middleware/rateLimit.middleware.js";

const router = Router();

const loginLimiter = createRateLimiter({
    keyPrefix: "rl-login",
    windowSeconds: 900,
    maxRequests: 20,
    message: "Too many login attempts. Please wait 15 minutes and try again.",
});

const otpLimiter = createRateLimiter({
    keyPrefix: "rl-otp",
    windowSeconds: 900,
    maxRequests: 10,
    message: "Too many password reset requests. Please try again later.",
});

const signupLimiter = createRateLimiter({
    keyPrefix: "rl-signup",
    windowSeconds: 900,
    maxRequests: 10,
    message: "Too many signup attempts. Please try again later.",
});

// Check whether initial admin setup has been completed
router.get("/setup-status", setupStatus);

// Admin Sign Up (bootstrap when no admin exists, or authorized by existing admin / setup key)
router.post("/admin/signup", signupLimiter, optionalAuthenticateUser, signupAdmin);

// Admin Auth
router.post("/admin/login", loginLimiter, login);
router.post("/admin/reset-password", otpLimiter, resetPassword);
router.post("/admin/refresh", refreshAccessToken);
router.post("/admin/logout", logout);
router.post("/admin/forgot-password", otpLimiter, forgotPassword);
router.post("/admin/verify-otp", otpLimiter, verifyOtp);

// Employee Auth
router.post("/employee/login", loginLimiter, login);
router.post("/employee/reset-password", otpLimiter, resetPassword);
router.post("/employee/refresh", refreshAccessToken);
router.post("/employee/logout", logout);
router.post("/employee/forgot-password", otpLimiter, forgotPassword);
router.post("/employee/verify-otp", otpLimiter, verifyOtp);

// Get current user details and role
router.get("/me", authenticateUser, getMe);

export default router;
