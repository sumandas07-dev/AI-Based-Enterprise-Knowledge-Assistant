import {
    getSetupStatus,
    createAdmin,
    loginUser,
    resetUserPassword,
    refreshUserAccessToken,
    logoutUser,
    forgotPassword as forgotPasswordService,
    verifyOtp as verifyOtpService,
} from "../services/auth.service.js";
import Admin from "../models/admin.schema.js";
import Employee from "../models/employee.schema.js";

const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
};

export const setupStatus = async (req, res, next) => {
    try {
        const result = await getSetupStatus();
        res.status(200).json({ success: true, ...result });
    } catch (error) {
        next(error);
    }
};

export const signupAdmin = async (req, res, next) => {
    try {
        const result = await createAdmin(req.body, req.user);
        res.status(201).json(result);
    } catch (error) {
        next(error);
    }
};

export const login = async (req, res, next) => {
    try {
        const result = await loginUser(req.body);

        res.cookie("accessToken", result.accessToken, {
            ...cookieOptions,
            maxAge: 15 * 60 * 1000,
        });

        res.cookie("refreshToken", result.refreshToken, {
            ...cookieOptions,
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });

        res.status(200).json({
            message: "Login Successfully...",
            role: result.role,
            requiresPasswordReset: result.requiresPasswordReset,
        });
    } catch (error) {
        next(error);
    }
};

export const resetPassword = async (req, res, next) => {
    try {
        const result = await resetUserPassword(req.body);

        if (result.accessToken && result.refreshToken) {
            res.cookie("accessToken", result.accessToken, {
                ...cookieOptions,
                maxAge: 15 * 60 * 1000,
            });

            res.cookie("refreshToken", result.refreshToken, {
                ...cookieOptions,
                maxAge: 7 * 24 * 60 * 60 * 1000,
            });
        }

        res.status(200).json({
            isFirstLogin: result.isFirstLogin,
            message: result.message,
        });
    } catch (error) {
        next(error);
    }
};

export const refreshAccessToken = async (req, res, next) => {
    try {
        const refreshToken = req.cookies?.refreshToken;

        const result = await refreshUserAccessToken({
            refreshToken,
        });

        res.cookie("accessToken", result.accessToken, {
            ...cookieOptions,
            maxAge: 15 * 60 * 1000,
        });

        res.cookie("refreshToken", result.refreshToken, {
            ...cookieOptions,
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });

        res.status(200).json({
            message: "Access token refreshed",
        });
    } catch (error) {
        next(error);
    }
};

export const logout = async (req, res, next) => {
    try {
        const refreshToken = req.cookies?.refreshToken;

        await logoutUser({
            refreshToken,
        });

        res.clearCookie("accessToken", cookieOptions);
        res.clearCookie("refreshToken", cookieOptions);

        res.status(200).json({
            message: "Logged out successfully",
        });
    } catch (error) {
        next(error);
    }
};

export const forgotPassword = async (req, res, next) => {
    try {
        const result = await forgotPasswordService(req.body);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

export const verifyOtp = async (req, res, next) => {
    try {
        const result = await verifyOtpService(req.body);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

export const getMe = async (req, res, next) => {
    try {
        const userId = req.user?.userId;
        const role = req.user?.role;

        if (!userId || !role) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized",
            });
        }

        let userDetails = null;
        if (role === "admin") {
            userDetails = await Admin.findById(userId)
                .select("name email role company_name preferences")
                .lean();
        } else if (role === "employee") {
            userDetails = await Employee.findById(userId)
                .select("name email role empId department isFirstLogin preferences")
                .lean();
        }

        if (!userDetails) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        return res.status(200).json({
            success: true,
            user: {
                id: userDetails._id,
                name: userDetails.name,
                email: userDetails.email,
                role: userDetails.role,
                company_name: userDetails.company_name || undefined,
                empId: userDetails.empId || undefined,
                department: userDetails.department || undefined,
                requiresPasswordReset:
                    role === "employee" && Boolean(userDetails.isFirstLogin),
                preferences: userDetails.preferences || undefined,
            },
        });
    } catch (error) {
        next(error);
    }
};
