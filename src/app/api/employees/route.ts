import { NextRequest, NextResponse } from "next/server";
import { Client, Account, ID, Query } from "node-appwrite";

import {
    serverUsers,
    serverTablesDB,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
} from "@/lib/appwrite-server";

// ==========================================
// COMMON ERROR CLASS
// ==========================================

class ApiError extends Error {
    status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }
}

// ==========================================
// COMMON HELPER - VERIFY ADMIN
// ==========================================

async function verifyAdmin(request: NextRequest) {
    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
        throw new ApiError("Authentication required.", 401);
    }

    const jwt = authorization.substring(7).trim();

    if (!jwt) {
        throw new ApiError("Authentication required.", 401);
    }

    const endpoint =
        process.env.APPWRITE_ENDPOINT ||
        process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;

    const projectId =
        process.env.APPWRITE_PROJECT_ID ||
        process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;

    if (!endpoint || !projectId) {
        throw new ApiError("Server configuration error.", 500);
    }

    try {
        const authClient = new Client()
            .setEndpoint(endpoint)
            .setProject(projectId)
            .setJWT(jwt);

        const authenticatedUser = await new Account(authClient).get();

        const adminProfileResponse = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_EMPLOYEES_TABLE_ID,
            queries: [
                Query.equal("user_id", authenticatedUser.$id),
                Query.limit(1),
            ],
        });

        const adminProfile = adminProfileResponse.rows?.[0];

        if (
            !adminProfile ||
            String(adminProfile.role).toLowerCase() !== "admin" ||
            adminProfile.is_active !== true
        ) {
            throw new ApiError(
                "Only active admins can perform this action.",
                403
            );
        }

        return authenticatedUser;

    } catch (error) {
        if (error instanceof ApiError) {
            throw error;
        }

        const appwriteError = error as { code?: number };

        if (
            appwriteError.code === 401 ||
            appwriteError.code === 403
        ) {
            throw new ApiError("Invalid or expired session.", 401);
        }

        throw error;
    }
}

// ==========================================
// COMMON HELPER - READ REQUEST BODY
// ==========================================

async function readRequestBody(request: NextRequest) {
    try {
        const body = await request.json();

        if (
            !body ||
            typeof body !== "object" ||
            Array.isArray(body)
        ) {
            throw new ApiError("Invalid request body.", 400);
        }

        return body;

    } catch (error) {
        if (error instanceof ApiError) {
            throw error;
        }

        throw new ApiError("Invalid JSON request body.", 400);
    }
}

// ==========================================
// COMMON HELPER - HANDLE API ERRORS
// ==========================================

function handleApiError(error: unknown, action: string) {
    console.error(`${action} ERROR:`, error);

    if (error instanceof ApiError) {
        return NextResponse.json(
            {
                success: false,
                message: error.message,
            },
            { status: error.status }
        );
    }

    const appwriteError = error as {
        code?: number;
        message?: string;
    };

    if (appwriteError.code === 404) {
        return NextResponse.json(
            {
                success: false,
                message: "Requested employee record was not found.",
            },
            { status: 404 }
        );
    }

    if (appwriteError.code === 409) {
        return NextResponse.json(
            {
                success: false,
                message: "An account with these details already exists.",
            },
            { status: 409 }
        );
    }

    if (appwriteError.code === 400) {
        return NextResponse.json(
            {
                success: false,
                message: "Invalid request. Please check the submitted data.",
            },
            { status: 400 }
        );
    }

    return NextResponse.json(
        {
            success: false,
            message: `Unable to ${action.toLowerCase()}. Please try again.`,
        },
        { status: 500 }
    );
}

// ==========================================
// COMMON HELPER - VALIDATE EMPLOYEE DETAILS
// ==========================================

function validateEmployeeDetails(data: {
    full_name: unknown;
    email: unknown;
    phone: unknown;
    department: unknown;
    designation: unknown;
}) {
    const fullName = String(data.full_name ?? "").trim();
    const email = String(data.email ?? "").trim().toLowerCase();
    const phone = String(data.phone ?? "").trim();
    const department = String(data.department ?? "").trim();
    const designation = String(data.designation ?? "").trim();

    if (
        !fullName ||
        !email ||
        !phone ||
        !department ||
        !designation
    ) {
        throw new ApiError(
            "All employee fields are required.",
            400
        );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
        throw new ApiError(
            "Please enter a valid email address.",
            400
        );
    }

    if (
        fullName.length > 100 ||
        email.length > 254 ||
        phone.length > 20 ||
        department.length > 100 ||
        designation.length > 100
    ) {
        throw new ApiError(
            "One or more fields exceed the allowed length.",
            400
        );
    }

    return {
        full_name: fullName,
        email,
        phone,
        department,
        designation,
    };
}

// ==========================================
// GET - FETCH ALL EMPLOYEES
// ==========================================

export async function GET(request: NextRequest) {
    try {
        await verifyAdmin(request);

        const employeesResponse = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_EMPLOYEES_TABLE_ID,
            queries: [
                Query.equal("role", "employee"),
                Query.limit(500),
            ],
        });

        return NextResponse.json(
            {
                success: true,
                message: "Employees fetched successfully.",
                employees: employeesResponse.rows,
                total: employeesResponse.total,
            },
            { status: 200 }
        );

    } catch (error) {
        return handleApiError(error, "Fetch Employees");
    }
}

// ==========================================
// POST - CREATE EMPLOYEE
// ==========================================

export async function POST(request: NextRequest) {
    let createdUserId: string | null = null;

    try {
        await verifyAdmin(request);

        const body = await readRequestBody(request);

        const {
            full_name,
            email,
            username,
            password,
            phone,
            department,
            designation,
        } = body;

        const normalizedName = String(full_name ?? "").trim();
        const normalizedEmail = String(email ?? "").trim().toLowerCase();
        const normalizedUsername = String(username ?? "").trim();
        const normalizedPassword = String(password ?? "");
        const normalizedPhone = String(phone ?? "").trim();
        const normalizedDepartment = String(department ?? "").trim();
        const normalizedDesignation = String(designation ?? "").trim();

        if (
            !normalizedName ||
            !normalizedEmail ||
            !normalizedUsername ||
            !normalizedPassword ||
            !normalizedPhone ||
            !normalizedDepartment ||
            !normalizedDesignation
        ) {
            throw new ApiError(
                "All employee fields are required.",
                400
            );
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(normalizedEmail)) {
            throw new ApiError(
                "Please enter a valid email address.",
                400
            );
        }

        if (
            normalizedPassword.length < 8 ||
            normalizedPassword.length > 256
        ) {
            throw new ApiError(
                "Password must contain between 8 and 256 characters.",
                400
            );
        }

        if (
            normalizedName.length > 100 ||
            normalizedEmail.length > 254 ||
            normalizedUsername.length > 50 ||
            normalizedPhone.length > 20 ||
            normalizedDepartment.length > 100 ||
            normalizedDesignation.length > 100
        ) {
            throw new ApiError(
                "One or more fields exceed the allowed length.",
                400
            );
        }

        // ==========================================
        // CHECK DUPLICATE EMAIL
        // ==========================================

        const emailCheck = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_EMPLOYEES_TABLE_ID,
            queries: [
                Query.equal("email", normalizedEmail),
                Query.limit(1),
            ],
        });

        if (emailCheck.rows?.length) {
            throw new ApiError(
                "An employee with this email already exists.",
                409
            );
        }

        // ==========================================
        // CHECK DUPLICATE USERNAME
        // ==========================================

        const usernameCheck = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_EMPLOYEES_TABLE_ID,
            queries: [
                Query.equal("username", normalizedUsername),
                Query.limit(1),
            ],
        });

        if (usernameCheck.rows?.length) {
            throw new ApiError(
                "This username is already taken.",
                409
            );
        }

        // ==========================================
        // CREATE AUTHENTICATION ACCOUNT
        // ==========================================

        const newUser = await serverUsers.create({
            userId: ID.unique(),
            email: normalizedEmail,
            password: normalizedPassword,
            name: normalizedName,
        });

        createdUserId = newUser.$id;

        // ==========================================
        // CREATE EMPLOYEE DATABASE ROW
        // ==========================================

        const employee = await serverTablesDB.createRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_EMPLOYEES_TABLE_ID,
            rowId: ID.unique(),
            data: {
                user_id: newUser.$id,
                full_name: normalizedName,
                email: normalizedEmail,
                username: normalizedUsername,
                role: "employee",
                phone: normalizedPhone,
                department: normalizedDepartment,
                designation: normalizedDesignation,
                is_active: true,
            },
        });

        // Creation successful - no rollback needed.
        createdUserId = null;

        return NextResponse.json(
            {
                success: true,
                message: "Employee created successfully.",
                employee,
            },
            { status: 201 }
        );

    } catch (error) {
        // ==========================================
        // ROLLBACK AUTH ACCOUNT IF ROW CREATION FAILS
        // ==========================================

        if (createdUserId) {
            try {
                await serverUsers.delete({
                    userId: createdUserId,
                });

            } catch (rollbackError) {
                console.error(
                    "Employee rollback failed:",
                    rollbackError
                );
            }
        }

        return handleApiError(error, "Create Employee");
    }
}

// ==========================================
// PATCH - UPDATE EMPLOYEE / CHANGE STATUS
// ==========================================

export async function PATCH(request: NextRequest) {
    try {
        await verifyAdmin(request);

        const body = await readRequestBody(request);

        const {
            employeeId,
            full_name,
            email,
            phone,
            department,
            designation,
            is_active,
        } = body;

        if (
            !employeeId ||
            typeof employeeId !== "string" ||
            !employeeId.trim()
        ) {
            throw new ApiError(
                "Employee ID is required.",
                400
            );
        }

        // ==========================================
        // FETCH EXISTING EMPLOYEE
        // ==========================================

        let existingEmployee;

        try {
            existingEmployee = await serverTablesDB.getRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_EMPLOYEES_TABLE_ID,
                rowId: employeeId,
            });

        } catch (error) {
            const appwriteError = error as { code?: number };

            if (appwriteError.code === 404) {
                throw new ApiError(
                    "Employee record not found.",
                    404
                );
            }

            throw error;
        }

        if (
            String(existingEmployee.role).toLowerCase() !== "employee"
        ) {
            throw new ApiError(
                "Employee record not found.",
                404
            );
        }

        // ==========================================
        // STATUS UPDATE
        // ==========================================

        if (typeof is_active === "boolean") {
            const updatedEmployee = await serverTablesDB.updateRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_EMPLOYEES_TABLE_ID,
                rowId: employeeId,
                data: {
                    is_active,
                },
            });

            return NextResponse.json(
                {
                    success: true,
                    message: `Employee ${
                        is_active ? "activated" : "deactivated"
                    } successfully.`,
                    employee: updatedEmployee,
                },
                { status: 200 }
            );
        }

        // ==========================================
        // NORMAL EMPLOYEE DETAILS UPDATE
        // ==========================================

        const validated = validateEmployeeDetails({
            full_name,
            email,
            phone,
            department,
            designation,
        });

        // ==========================================
        // CHECK DUPLICATE EMAIL
        // ==========================================

        const emailCheck = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_EMPLOYEES_TABLE_ID,
            queries: [
                Query.equal("email", validated.email),
                Query.limit(500),
            ],
        });

        const duplicateEmail = emailCheck.rows?.some(
            (row) => row.$id !== employeeId
        );

        if (duplicateEmail) {
            throw new ApiError(
                "Another employee already uses this email.",
                409
            );
        }

        // ==========================================
        // UPDATE AUTH EMAIL IF CHANGED
        // ==========================================

        const oldEmail = String(existingEmployee.email);
        const emailChanged =
            oldEmail.toLowerCase() !== validated.email;

        if (emailChanged) {
            await serverUsers.updateEmail({
                userId: String(existingEmployee.user_id),
                email: validated.email,
            });
        }

        // ==========================================
        // UPDATE EMPLOYEE DATABASE ROW
        // ==========================================

        try {
            const updatedEmployee = await serverTablesDB.updateRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_EMPLOYEES_TABLE_ID,
                rowId: employeeId,
                data: {
                    full_name: validated.full_name,
                    email: validated.email,
                    phone: validated.phone,
                    department: validated.department,
                    designation: validated.designation,
                },
            });

            return NextResponse.json(
                {
                    success: true,
                    message: "Employee updated successfully.",
                    employee: updatedEmployee,
                },
                { status: 200 }
            );

        } catch (updateError) {
            // ==========================================
            // RESTORE AUTH EMAIL IF DATABASE UPDATE FAILS
            // ==========================================

            if (emailChanged) {
                try {
                    await serverUsers.updateEmail({
                        userId: String(existingEmployee.user_id),
                        email: oldEmail,
                    });

                } catch (rollbackError) {
                    console.error(
                        "Email rollback failed:",
                        rollbackError
                    );
                }
            }

            throw updateError;
        }

    } catch (error) {
        return handleApiError(error, "Update Employee");
    }
}

// ==========================================
// DELETE - SAFE EMPLOYEE DEACTIVATION
// ==========================================

export async function DELETE(request: NextRequest) {
    try {
        await verifyAdmin(request);

        const body = await readRequestBody(request);

        const { employeeId } = body;

        if (
            !employeeId ||
            typeof employeeId !== "string" ||
            !employeeId.trim()
        ) {
            throw new ApiError(
                "Employee ID is required.",
                400
            );
        }

        // ==========================================
        // FETCH EMPLOYEE
        // ==========================================

        let employee;

        try {
            employee = await serverTablesDB.getRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_EMPLOYEES_TABLE_ID,
                rowId: employeeId,
            });

        } catch (error) {
            const appwriteError = error as { code?: number };

            if (appwriteError.code === 404) {
                throw new ApiError(
                    "Employee record not found.",
                    404
                );
            }

            throw error;
        }

        // ==========================================
        // PREVENT ADMIN DEACTIVATION THROUGH THIS API
        // ==========================================

        if (
            String(employee.role).toLowerCase() !== "employee"
        ) {
            throw new ApiError(
                "Admin accounts cannot be deactivated here.",
                403
            );
        }

        // ==========================================
        // SAFE DEACTIVATION
        // ==========================================

        if (employee.is_active === false) {
            return NextResponse.json(
                {
                    success: true,
                    message: "This employee is already deactivated.",
                    employee,
                },
                { status: 200 }
            );
        }

        const updatedEmployee = await serverTablesDB.updateRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_EMPLOYEES_TABLE_ID,
            rowId: employeeId,
            data: {
                is_active: false,
            },
        });

        // IMPORTANT:
        // Authentication account is NOT deleted.
        // Related Sales, Activities, Tasks, Targets,
        // Notifications, Settings and Avatar records
        // are preserved.

        return NextResponse.json(
            {
                success: true,
                message: "Employee deactivated successfully. All related records have been preserved.",
                employee: updatedEmployee,
            },
            { status: 200 }
        );

    } catch (error) {
        return handleApiError(error, "Deactivate Employee");
    }
}