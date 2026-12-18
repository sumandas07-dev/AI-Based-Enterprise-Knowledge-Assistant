
import crypto from "crypto";

import transporter from "../config/mail.js";
import { envConfig } from "../config/envConfig.js";
import Admin from "../models/admin.schema.js";
import Employee from "../models/employee.schema.js";
import { cacheStore } from "../config/redisDB.js";
import { comparePassword, hashPassword } from "../utils/hash.js";
import {
    generateAccessToken,
    generateRefreshToken,
    verifyRefreshToken,
} from "../utils/jwt.js";
import { AppError } from "../utils/AppError.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalizeEmail = (email) =>
    String(email || "").trim().toLowerCase();

const timingSafeStringEqual = (a, b) => {
    if (typeof a !== "string" || typeof b !== "string") return false;

    const bufA = Buffer.from(a, "utf8");
    const bufB = Buffer.from(b, "utf8");

    if (bufA.length !== bufB.length) return false;

    return crypto.timingSafeEqual(bufA, bufB);
};

export const getSetupStatus = async () => {
    const adminCount = await Admin.countDocuments();

    return {
        adminExists: adminCount > 0,
    };
};

// Admin Signup
export const createAdmin = async (body, requester = null) => {
    const { company_name, name, email, password, setupSecret } = body || {};

    if (
        typeof name !== "string" ||
        typeof email !== "string" ||
        typeof password !== "string" ||
        !name.trim() ||
        !email.trim() ||
        !password
    ) {
        throw new AppError(
            "Name, email and password are required",
            400
        );
    }

    const normalizedEmail = normalizeEmail(email);
    const trimmedName = name.trim();

    if (!EMAIL_REGEX.test(normalizedEmail)) {
        throw new AppError("Please provide a valid email address", 400);
    }

    if (trimmedName.length < 2 || trimmedName.length > 100) {
        throw new AppError(
            "Name must be between 2 and 100 characters",
            400
        );
    }

    if (password.length < 8) {
        throw new AppError(
            "Password must be at least 8 characters long",
            400
        );
    }

    const adminCount = await Admin.countDocuments();

    if (adminCount > 0) {
        const isRequesterAdmin = requester?.role === "admin";

        const hasValidSecret =
            Boolean(envConfig.ADMIN_SIGNUP_SECRET) &&
            timingSafeStringEqual(
                String(setupSecret || ""),
                envConfig.ADMIN_SIGNUP_SECRET
            );

        if (!isRequesterAdmin && !hasValidSecret) {
            throw new AppError(
                "Admin registration is restricted. Only an existing administrator or valid setup key can register a new admin.",
                403
            );
        }
    }

    const existingAdmin = await Admin.findOne({
        email: normalizedEmail,
    });

    if (existingAdmin) {
        throw new AppError(
            "An administrator with this email already exists",
            409
        );
    }

    const passwordHash = await hashPassword(password);

    if (!passwordHash || !passwordHash.startsWith("$2")) {
        throw new AppError(
            "Password hashing failed",
            500
        );
    }

    const admin = await Admin.create({
        company_name: company_name
            ? String(company_name).trim()
            : "",
        name: trimmedName,
        email: normalizedEmail,
        passwordHash,
        role: "admin",
    });

    console.info("[AUTH] Admin created successfully:", normalizedEmail);

    return {
        message: "Admin created successfully",
        adminId: admin._id,
    };
};

// Login Admin / Employee
export const loginUser = async (body) => {
    const { loginType, email, password } = body || {};

    if (
        typeof loginType !== "string" ||
        typeof email !== "string" ||
        typeof password !== "string" ||
        !loginType ||
        !email.trim() ||
        !password
    ) {
        throw new AppError(
            "Login type, email and password are required",
            400
        );
    }

    const normalizedEmail = normalizeEmail(email);

    let user;

    if (loginType === "admin") {
        user = await Admin.findOne({
            email: normalizedEmail,
        });
    } else if (loginType === "employee") {
        user = await Employee.findOne({
            email: normalizedEmail,
        });
    } else {
        throw new AppError("Invalid login type", 400);
    }

    if (!user) {
        console.warn("[AUTH] Login failed: account not found", {
            loginType,
            email: normalizedEmail,
        });

        throw new AppError("Invalid credentials", 401);
    }

    if (!user.isActive) {
        throw new AppError(
            "Account is inactive. Please contact your administrator.",
            403
        );
    }

    if (
        typeof user.passwordHash !== "string" ||
        !user.passwordHash.startsWith("$2")
    ) {
        console.error("[AUTH] Invalid password hash format", {
            loginType,
            email: normalizedEmail,
        });

        throw new AppError(
            "Account password data is invalid. Please reset your password.",
            500
        );
    }

    const isPasswordValid = await comparePassword(
        password,
        user.passwordHash
    );

    if (!isPasswordValid) {
        console.warn("[AUTH] Login failed: password mismatch", {
            loginType,
            email: normalizedEmail,
        });

        throw new AppError("Invalid credentials", 401);
    }

    const requiresPasswordReset =
        loginType === "employee" && Boolean(user.isFirstLogin);

    const payload = {
        userId: user._id.toString(),
        role: user.role,
    };

    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    const decodedRefreshToken = verifyRefreshToken(refreshToken);

    await cacheStore.set(
        `refresh:${decodedRefreshToken.jti}`,
        user._id.toString(),
        {
            EX: 7 * 24 * 60 * 60,
        }
    );

    console.info("[AUTH] Login successful:", {
        loginType,
        email: normalizedEmail,
    });

    return {
        accessToken,
        refreshToken,
        role: user.role,
        requiresPasswordReset,
    };
};

// Reset Password
export const resetUserPassword = async (body) => {
    const {
        loginType,
        email,
        currentPassword,
        resetToken,
        newPassword,
    } = body || {};

    if (!loginType || !email || !newPassword) {
        throw new AppError(
            "Login type, email and new password are required",
            400
        );
    }

    if (typeof newPassword !== "string" || newPassword.length < 8) {
        throw new AppError(
            "New password must be at least 8 characters long",
            400
        );
    }

    if (!currentPassword && !resetToken) {
        throw new AppError(
            "Current password or reset token is required",
            400
        );
    }

    if (currentPassword && resetToken) {
        throw new AppError(
            "Provide either current password or reset token, not both",
            400
        );
    }

    const normalizedEmail = normalizeEmail(email);

    let user;

    if (loginType === "admin") {
        user = await Admin.findOne({ email: normalizedEmail });
    } else if (loginType === "employee") {
        user = await Employee.findOne({ email: normalizedEmail });
    } else {
        throw new AppError("Invalid login type", 400);
    }

    if (!user) {
        throw new AppError("User not found", 404);
    }

    if (!user.isActive) {
        throw new AppError("Account is inactive", 403);
    }

    if (currentPassword) {
        const isPasswordValid = await comparePassword(
            currentPassword,
            user.passwordHash
        );

        if (!isPasswordValid) {
            throw new AppError(
                "Current password is incorrect",
                401
            );
        }
    }

    let hashedResetToken;

    if (resetToken) {
        hashedResetToken = crypto
            .createHash("sha256")
            .update(String(resetToken))
            .digest("hex");

        const resetData = await cacheStore.get(
            `password-reset:${hashedResetToken}`
        );

        if (!resetData) {
            throw new AppError(
                "Invalid or expired reset token",
                401
            );
        }

        const parsedData = JSON.parse(resetData);

        if (
            parsedData.loginType !== loginType ||
            parsedData.email !== normalizedEmail
        ) {
            throw new AppError("Invalid reset token", 401);
        }
    }

    user.passwordHash = await hashPassword(newPassword);

    if (loginType === "employee") {
        user.isFirstLogin = false;
    }

    await user.save();

    if (hashedResetToken) {
        await cacheStore.del(
            `password-reset:${hashedResetToken}`
        );
    }

    let accessToken = null;
    let refreshToken = null;

    if (currentPassword) {
        const payload = {
            userId: user._id.toString(),
            role: user.role,
        };

        accessToken = generateAccessToken(payload);
        refreshToken = generateRefreshToken(payload);

        const decodedRefresh = verifyRefreshToken(refreshToken);

        await cacheStore.set(
            `refresh:${decodedRefresh.jti}`,
            user._id.toString(),
            {
                EX: 7 * 24 * 60 * 60,
            }
        );
    }

    return {
        isFirstLogin: Boolean(user.isFirstLogin),
        message: "Password reset successfully",
        accessToken,
        refreshToken,
    };
};

// Refresh Access Token
export const refreshUserAccessToken = async (body) => {
    const { refreshToken } = body || {};

    if (!refreshToken) {
        throw new AppError("Refresh token is required", 401);
    }

    let decoded;

    try {
        decoded = verifyRefreshToken(refreshToken);
    } catch {
        throw new AppError(
            "Invalid or expired refresh token",
            401
        );
    }

    const storedUserId = await cacheStore.get(
        `refresh:${decoded.jti}`
    );

    if (!storedUserId || storedUserId !== String(decoded.userId)) {
        throw new AppError(
            "Invalid or expired refresh token",
            401
        );
    }

    let user = null;

    if (decoded.role === "admin") {
        user = await Admin.findById(decoded.userId)
            .select("_id role isActive")
            .lean();
    } else if (decoded.role === "employee") {
        user = await Employee.findById(decoded.userId)
            .select("_id role isActive")
            .lean();
    }

    if (!user || !user.isActive) {
        await cacheStore.del(`refresh:${decoded.jti}`);

        throw new AppError(
            "Account is inactive or no longer exists",
            403
        );
    }

    await cacheStore.del(`refresh:${decoded.jti}`);

    const payload = {
        userId: user._id.toString(),
        role: user.role,
    };

    const accessToken = generateAccessToken(payload);
    const newRefreshToken = generateRefreshToken(payload);
    const newDecoded = verifyRefreshToken(newRefreshToken);

    await cacheStore.set(
        `refresh:${newDecoded.jti}`,
        user._id.toString(),
        {
            EX: 7 * 24 * 60 * 60,
        }
    );

    return {
        accessToken,
        refreshToken: newRefreshToken,
    };
};

// Logout
export const logoutUser = async (body) => {
    const { refreshToken } = body || {};

    if (!refreshToken) {
        return {
            message: "Logged out successfully",
        };
    }

    try {
        const decoded = verifyRefreshToken(refreshToken);

        if (decoded?.jti) {
            await cacheStore.del(`refresh:${decoded.jti}`);
        }
    } catch {
        // Ignore invalid/expired token on logout
    }

    return {
        message: "Logged out successfully",
    };
};

// Forgot Password
export const forgotPassword = async (body) => {
    const { loginType, email } = body || {};

    if (!loginType || !email) {
        throw new AppError(
            "Login type and email are required",
            400
        );
    }

    const normalizedEmail = normalizeEmail(email);

    let user;

    if (loginType === "admin") {
        user = await Admin.findOne({ email: normalizedEmail });
    } else if (loginType === "employee") {
        user = await Employee.findOne({ email: normalizedEmail });
    } else {
        throw new AppError("Invalid login type", 400);
    }

    if (!user) {
        throw new AppError(
            "No account found with that email and role",
            404
        );
    }

    if (!user.isActive) {
        throw new AppError("Account is inactive", 403);
    }

    const otp = crypto.randomInt(100000, 1000000).toString();

    const hashedOtp = crypto
        .createHash("sha256")
        .update(otp)
        .digest("hex");

    await cacheStore.set(
        `otp:${loginType}:${normalizedEmail}`,
        hashedOtp,
        {
            EX: 10 * 60,
        }
    );

    await cacheStore.del(
        `otp-attempts:${loginType}:${normalizedEmail}`
    );

    try {
        await transporter.sendMail({
            from: envConfig.SMTP_USER,
            to: user.email,
            subject: "Password Reset OTP",
            text: `Your password reset OTP is ${otp}. It is valid for 10 minutes.`,
        });
    } catch (mailErr) {
        console.error(
            "Failed to send OTP email:",
            mailErr.message
        );

        throw new AppError(
            "Unable to send OTP email. Please verify SMTP mail configuration.",
            502
        );
    }

    return {
        message: "OTP sent successfully",
    };
};

// Verify OTP
export const verifyOtp = async (body) => {
    const { loginType, email, otp } = body || {};

    if (!loginType || !email || !otp) {
        throw new AppError(
            "Login type, email and OTP are required",
            400
        );
    }

    const normalizedEmail = normalizeEmail(email);

    const otpKey = `otp:${loginType}:${normalizedEmail}`;
    const attemptsKey = `otp-attempts:${loginType}:${normalizedEmail}`;

    const storedHashedOtp = await cacheStore.get(otpKey);

    if (!storedHashedOtp) {
        throw new AppError(
            "OTP expired or not found",
            400
        );
    }

    const hashedOtp = crypto
        .createHash("sha256")
        .update(String(otp).trim())
        .digest("hex");

    if (!timingSafeStringEqual(hashedOtp, storedHashedOtp)) {
        const failedAttempts = await cacheStore.incr(
            attemptsKey,
            10 * 60
        );

        if (failedAttempts >= 5) {
            await cacheStore.del(otpKey);
            await cacheStore.del(attemptsKey);

            throw new AppError(
                "Too many invalid OTP attempts. Please request a new OTP.",
                429
            );
        }

        throw new AppError("Invalid OTP", 400);
    }

    await cacheStore.del(otpKey);
    await cacheStore.del(attemptsKey);

    const resetToken = crypto.randomBytes(32).toString("hex");

    const hashedResetToken = crypto
        .createHash("sha256")
        .update(resetToken)
        .digest("hex");

    await cacheStore.set(
        `password-reset:${hashedResetToken}`,
        JSON.stringify({
            loginType,
            email: normalizedEmail,
        }),
        {
            EX: 10 * 60,
        }
    );

    return {
        message: "OTP verified successfully",
        resetToken,
    };
};
