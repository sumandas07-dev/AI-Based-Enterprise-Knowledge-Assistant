import crypto from "crypto";
import mongoose from "mongoose";
import XLSX from "xlsx";

import Employee from "../models/employee.schema.js";
import { hashPassword } from "../utils/hash.js";
import { sendEmployeeCredentialsToMail } from "./email.service.js";
import { AppError } from "../utils/AppError.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const createEmployee = async (body) => {
    const { empId, department, name, email } = body || {};

    if (!empId || !name || !email) {
        throw new AppError("Employee ID, name and email are required", 400);
    }

    const normalizedEmpId = String(empId).trim();
    const normalizedEmail = String(email).trim().toLowerCase();
    const trimmedName = String(name).trim();

    if (!EMAIL_REGEX.test(normalizedEmail)) {
        throw new AppError("Please provide a valid email address", 400);
    }

    if (trimmedName.length < 2 || trimmedName.length > 100) {
        throw new AppError("Name must be between 2 and 100 characters", 400);
    }

    const existingEmployee = await Employee.findOne({
        $or: [{ empId: normalizedEmpId }, { email: normalizedEmail }],
    });

    if (existingEmployee) {
        throw new AppError("Employee ID or email already exists", 409);
    }

    const temporaryPassword = crypto
        .randomBytes(9)
        .toString("base64")
        .slice(0, 12);

    const passwordHash = await hashPassword(temporaryPassword);

    const employee = await Employee.create({
        empId: normalizedEmpId,
        department: department ? String(department).trim() : "",
        name: trimmedName,
        email: normalizedEmail,
        passwordHash,
        role: "employee",
        isFirstLogin: true,
        isActive: true,
    });

    return {
        message: "Employee created successfully",
        employeeId: employee._id,
        empId: employee.empId,
        department: employee.department || "NA",
        name: employee.name,
        email: employee.email,
        temporaryPassword,
    };
};

// Import employees from Excel
export const createEmployeesFromExcel = async (fileUrl) => {
    const response = await fetch(fileUrl);

    if (!response.ok) {
        throw new AppError(
            "Failed to download Excel file from Cloudinary",
            502
        );
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    const workbook = XLSX.read(buffer);
    const sheetName = workbook.SheetNames[0];

    if (!sheetName) {
        throw new AppError("Excel file does not contain a sheet", 400);
    }

    const worksheet = workbook.Sheets[sheetName];
    const employees = XLSX.utils.sheet_to_json(worksheet);

    if (employees.length === 0) {
        throw new AppError("Excel file is empty", 400);
    }

    const createdEmployees = [];
    const failedEmployees = [];

    for (let i = 0; i < employees.length; i++) {
        const employeeData = employees[i];
        const { empId, department, name, email } = employeeData;

        if (!empId || !name || !email) {
            failedEmployees.push({
                row: i + 2,
                empId: empId ?? null,
                department: department ?? null,
                name: name ?? null,
                email: email ?? null,
                reason: "Employee ID, name and email are required",
            });
            continue;
        }

        const normalizedEmpId = String(empId).trim();
        const normalizedEmail = String(email).trim().toLowerCase();
        const trimmedName = String(name).trim();

        if (!EMAIL_REGEX.test(normalizedEmail)) {
            failedEmployees.push({
                row: i + 2,
                empId: normalizedEmpId,
                department: department ?? null,
                name: trimmedName,
                email: normalizedEmail,
                reason: "Invalid email address",
            });
            continue;
        }

        const existingEmployee = await Employee.findOne({
            $or: [{ empId: normalizedEmpId }, { email: normalizedEmail }],
        });

        if (existingEmployee) {
            failedEmployees.push({
                row: i + 2,
                empId: normalizedEmpId,
                department: department ?? null,
                name: trimmedName,
                email: normalizedEmail,
                reason: "Employee ID or email already exists",
            });
            continue;
        }

        const temporaryPassword = crypto
            .randomBytes(9)
            .toString("base64")
            .slice(0, 12);

        const passwordHash = await hashPassword(temporaryPassword);

        try {
            const employee = await Employee.create({
                empId: normalizedEmpId,
                department: department ? String(department).trim() : "",
                name: trimmedName,
                email: normalizedEmail,
                passwordHash,
                role: "employee",
                isFirstLogin: true,
                isActive: true,
            });

            createdEmployees.push({
                row: i + 2,
                employeeId: employee._id,
                empId: normalizedEmpId,
                name: trimmedName,
                email: normalizedEmail,
                emailStatus: "pending",
            });

            try {
                await sendEmployeeCredentialsToMail({
                    email: normalizedEmail,
                    name: trimmedName,
                    temporaryPassword,
                });

                employee.credentialsEmailStatus = "sent";
                await employee.save();

                createdEmployees[createdEmployees.length - 1].emailStatus = "sent";
            } catch (emailError) {
                console.error(`Failed to send email to ${normalizedEmail}:`, emailError.message);

                employee.credentialsEmailStatus = "failed";
                await employee.save();

                createdEmployees[createdEmployees.length - 1].emailStatus = "failed";
                createdEmployees[createdEmployees.length - 1].emailReason =
                    emailError.message || "Failed to send email";
            }
        } catch (error) {
            if (error.code === 11000) {
                failedEmployees.push({
                    row: i + 2,
                    empId: normalizedEmpId,
                    email: normalizedEmail,
                    reason: "Employee ID or email already exists",
                });
                continue;
            }
            throw error;
        }
    }

    return {
        message: "Employee import completed",
        total: employees.length,
        created: createdEmployees.length,
        failed: failedEmployees.length,
        emailFailed: createdEmployees.filter((e) => e.emailStatus === "failed").length,
        createdEmployees,
        failedEmployees,
    };
};

// Retrieve all employees (excluding passwordHash)
export const getEmployees = async (searchQuery = "") => {
    let query = {};
    if (searchQuery && typeof searchQuery === "string" && searchQuery.trim()) {
        const escaped = searchQuery.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(escaped, "i");
        query = {
            $or: [
                { name: regex },
                { email: regex },
                { empId: regex },
                { department: regex },
            ],
        };
    }
    return await Employee.find(query)
        .select("-passwordHash")
        .sort({ createdAt: -1 })
        .lean();
};

// Retrieve employee by ID (excluding passwordHash)
export const getEmployeeById = async (id) => {
    if (!mongoose.isValidObjectId(id)) {
        throw new AppError("Invalid employee ID", 400);
    }
    const employee = await Employee.findById(id).select("-passwordHash").lean();
    if (!employee) {
        throw new AppError("Employee not found", 404);
    }
    return employee;
};

// Update employee details
export const updateEmployee = async (id, body) => {
    if (!mongoose.isValidObjectId(id)) {
        throw new AppError("Invalid employee ID", 400);
    }
    const { name, department, email } = body || {};

    if (!name || !email) {
        throw new AppError("Name and email are required", 400);
    }

    const employee = await Employee.findById(id);
    if (!employee) {
        throw new AppError("Employee not found", 404);
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
        throw new AppError("Please provide a valid email address", 400);
    }

    if (normalizedEmail !== employee.email) {
        const clash = await Employee.findOne({ email: normalizedEmail });
        if (clash) {
            throw new AppError("Email already registered to another employee", 409);
        }
    }

    employee.name = String(name).trim();
    employee.department = department ? String(department).trim() : "";
    employee.email = normalizedEmail;

    await employee.save();

    const safeEmployee = employee.toObject();
    delete safeEmployee.passwordHash;
    return safeEmployee;
};

// Toggle active status
export const toggleEmployeeStatus = async (id) => {
    if (!mongoose.isValidObjectId(id)) {
        throw new AppError("Invalid employee ID", 400);
    }
    const employee = await Employee.findById(id);
    if (!employee) {
        throw new AppError("Employee not found", 404);
    }
    employee.isActive = !employee.isActive;
    await employee.save();

    const safeEmployee = employee.toObject();
    delete safeEmployee.passwordHash;
    return safeEmployee;
};

// Delete employee
export const deleteEmployee = async (id) => {
    if (!mongoose.isValidObjectId(id)) {
        throw new AppError("Invalid employee ID", 400);
    }
    const employee = await Employee.findById(id);
    if (!employee) {
        throw new AppError("Employee not found", 404);
    }
    await Employee.deleteOne({ _id: id });
};
