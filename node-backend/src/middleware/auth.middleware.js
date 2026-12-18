import { verifyAccessToken } from "../utils/jwt.js";
import Admin from "../models/admin.schema.js";
import Employee from "../models/employee.schema.js";

const loadActiveAccount = async (decoded) => {
    if (!decoded?.userId || !decoded?.role) {
        return null;
    }

    if (decoded.role === "admin") {
        const admin = await Admin.findById(decoded.userId)
            .select("_id name email role isActive")
            .lean();
        if (!admin || !admin.isActive) return null;
        return {
            userId: admin._id.toString(),
            name: admin.name,
            email: admin.email,
            role: "admin",
            isFirstLogin: false,
        };
    }

    if (decoded.role === "employee") {
        const employee = await Employee.findById(decoded.userId)
            .select("_id name email role isActive isFirstLogin department empId")
            .lean();
        if (!employee || !employee.isActive) return null;
        return {
            userId: employee._id.toString(),
            name: employee.name,
            email: employee.email,
            role: "employee",
            isFirstLogin: Boolean(employee.isFirstLogin),
            department: employee.department || "",
            empId: employee.empId,
        };
    }

    return null;
};

const authenticateUser = async (req, res, next) => {
    try {
        const token = req.cookies?.accessToken;

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const decoded = verifyAccessToken(token);
        const activeUser = await loadActiveAccount(decoded);

        if (!activeUser) {
            return res.status(401).json({
                success: false,
                message: "Account is inactive or no longer exists",
            });
        }

        req.user = activeUser;
        next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired access token",
        });
    }
};

// Optional auth used for admin signup (allows bootstrap of first admin, or authenticated admin creating another admin)
const optionalAuthenticateUser = async (req, res, next) => {
    try {
        const token = req.cookies?.accessToken;
        if (!token) {
            req.user = null;
            return next();
        }
        const decoded = verifyAccessToken(token);
        req.user = await loadActiveAccount(decoded);
    } catch {
        req.user = null;
    }
    next();
};

const requirePasswordResetCompleted = (req, res, next) => {
    if (req.user?.role === "employee" && req.user?.isFirstLogin) {
        return res.status(403).json({
            success: false,
            code: "PASSWORD_RESET_REQUIRED",
            message: "Password reset is required before accessing workspace resources.",
        });
    }
    next();
};

const requireAdmin = (req, res, next) => {
    if (req.user?.role !== "admin") {
        return res.status(403).json({
            success: false,
            message: "Access denied. Admin role required.",
        });
    }
    next();
};

const requireEmployee = (req, res, next) => {
    if (req.user?.role !== "employee" && req.user?.role !== "admin") {
        return res.status(403).json({
            success: false,
            message: "Access denied. Employee role required.",
        });
    }
    next();
};

export {
    authenticateUser,
    optionalAuthenticateUser,
    requirePasswordResetCompleted,
    requireAdmin,
    requireEmployee,
};
