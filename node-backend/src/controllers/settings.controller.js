import Admin from "../models/admin.schema.js";
import Employee from "../models/employee.schema.js";
import { AppError } from "../utils/AppError.js";

const findUserModel = (role) => (role === "admin" ? Admin : Employee);

export const getSettingsController = async (req, res, next) => {
    try {
        const { userId, role } = req.user;
        const Model = findUserModel(role);

        const user = await Model.findById(userId)
            .select("name email role company_name empId department preferences")
            .lean();

        if (!user) {
            throw new AppError("User not found", 404);
        }

        res.status(200).json({
            success: true,
            profile: {
                name: user.name,
                email: user.email,
                role: user.role,
                company_name: user.company_name || "",
                empId: user.empId || "",
                department: user.department || "",
            },
            appearance: {
                theme: user.preferences?.theme || "dark",
            },
            aiPreferences: {
                model: user.preferences?.aiModel || "openai/gpt-oss-120b",
            },
            notifications: {
                email: user.preferences?.emailNotifications ?? true,
            },
        });
    } catch (error) {
        next(error);
    }
};

export const updateSettingsController = async (req, res, next) => {
    try {
        const { userId, role } = req.user;
        const Model = findUserModel(role);
        const { profile, appearance, aiPreferences, notifications } = req.body || {};

        const user = await Model.findById(userId);
        if (!user) {
            throw new AppError("User not found", 404);
        }

        if (profile?.name !== undefined) {
            const trimmedName = String(profile.name).trim();
            if (trimmedName.length < 2 || trimmedName.length > 100) {
                throw new AppError("Name must be between 2 and 100 characters", 400);
            }
            user.name = trimmedName;
        }

        if (role === "admin" && profile?.company_name !== undefined) {
            user.company_name = String(profile.company_name).trim();
        }

        if (!user.preferences) {
            user.preferences = {};
        }

        if (appearance?.theme === "dark" || appearance?.theme === "light") {
            user.preferences.theme = appearance.theme;
        }

        if (aiPreferences?.model && typeof aiPreferences.model === "string") {
            user.preferences.aiModel = aiPreferences.model.trim();
        }

        if (typeof notifications?.email === "boolean") {
            user.preferences.emailNotifications = notifications.email;
        }

        await user.save();

        res.status(200).json({
            success: true,
            message: "Settings updated successfully",
            profile: {
                name: user.name,
                email: user.email,
                role: user.role,
                company_name: user.company_name || "",
                empId: user.empId || "",
                department: user.department || "",
            },
            appearance: {
                theme: user.preferences.theme || "dark",
            },
            aiPreferences: {
                model: user.preferences.aiModel || "openai/gpt-oss-120b",
            },
            notifications: {
                email: user.preferences.emailNotifications ?? true,
            },
        });
    } catch (error) {
        next(error);
    }
};
