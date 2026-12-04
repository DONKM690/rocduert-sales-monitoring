
import { NextRequest, NextResponse } from "next/server";

import {
    Client,
    Account,
    ID,
    Query,
} from "node-appwrite";

import {
    serverUsers,
    serverTablesDB,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
} from "@/lib/appwrite-server";

export const runtime = "nodejs";

// ==========================================
// TYPES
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
// ERROR RESPONSE
// ==========================================

function errorResponse(
    message: string,
    status: number
) {
    return NextResponse.json(
        {
            success: false,
            message,
        },
        { status }
    );
}

// ==========================================
// VALIDATION HELPERS
// ==========================================

function isValidEmail(email: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidUsername(username: string) {
    return /^[a-zA-Z0-9._-]{3,30}$/.test(username);
}

function isValidPhone(phone: string) {
    return /^[+\d\s()-]+$/.test(phone);
}

// ==========================================
// READ REQUEST BODY
// ==========================================

async function readRequestBody(
    request: NextRequest
): Promise<Record<string, unknown>> {
    try {
        const body = await request.json();

        if (
            !body ||
            typeof body !== "object" ||
            Array.isArray(body)
        ) {
            throw new ApiError(
                "Invalid request data.",
                400
            );
        }

        return body as Record<string, unknown>;
    } catch (error) {
        if (error instanceof ApiError) {
            throw error;
        }

        throw new ApiError(
            "Invalid JSON request body.",
            400
        );
    }
}

// ==========================================
// VERIFY ADMIN
// ==========================================

async function verifyAdmin(request: NextRequest) {
    const authorization =
        request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
        throw new ApiError(
            "Authentication required.",
            401
        );
    }

    const jwt = authorization.substring(7).trim();

    if (!jwt) {
        throw new ApiError(
            "Invalid authentication token.",
            401
        );
    }

    const endpoint =
        process.env.APPWRITE_ENDPOINT ||
        process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;

    const projectId =
        process.env.APPWRITE_PROJECT_ID ||
        process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;

    if (!endpoint || !projectId) {
        throw new ApiError(
            "Server authentication configuration is missing.",
            500
        );
    }

    try {
        const jwtClient = new Client()
            .setEndpoint(endpoint)
            .setProject(projectId)
            .setJWT(jwt);

        const jwtAccount = new Account(jwtClient);

        const currentUser = await jwtAccount.get();

        const adminResult =
            await serverTablesDB.listRows({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_EMPLOYEES_TABLE_ID,
                queries: [
                    Query.equal("user_id", currentUser.$id),
                    Query.limit(1),
                ],
            });

        const adminProfile = adminResult.rows?.[0];

        if (!adminProfile) {
            throw new ApiError(
                "Admin profile not found.",
                403
            );
        }

        if (adminProfile.is_active !== true) {
            throw new ApiError(
                "Your account is inactive.",
                403
            );
        }

        if (
            String(adminProfile.role || "").toLowerCase() !==
            "admin"
        ) {
            throw new ApiError(
                "You are not authorized to create employees.",
                403
            );
        }

        return {
            user: currentUser,
            adminProfile,
        };
    } catch (error) {
        if (error instanceof ApiError) {
            throw error;
        }

        console.error(
            "Admin authentication error:",
            error
        );

        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            [401, 403].includes(
                Number((error as { code?: unknown }).code)
            )
        ) {
            throw new ApiError(
                "Your session is invalid or expired. Please log in again.",
                401
            );
        }

        throw new ApiError(
            "Unable to verify admin access.",
            500
        );
    }
}

// ==========================================
// VALIDATE EMPLOYEE INPUT
// ==========================================

function validateEmployeeInput(
    body: Record<string, unknown>
) {
    const requiredFields = [
        "full_name",
        "email",
        "username",
        "password",
    ];

    for (const field of requiredFields) {
        if (
            typeof body[field] !== "string" ||
            !String(body[field]).trim()
        ) {
            throw new ApiError(
                "Please fill all required fields.",
                400
            );
        }
    }

    const fullName =
        String(body.full_name).trim();

    const email =
        String(body.email).trim().toLowerCase();

    const username =
        String(body.username).trim().toLowerCase();

    const password =
        String(body.password);

    const phone =
        body.phone === undefined
            ? ""
            : typeof body.phone === "string"
                ? body.phone.trim()
                : null;

    const department =
        body.department === undefined
            ? ""
            : typeof body.department === "string"
                ? body.department.trim()
                : null;

    const designation =
        body.designation === undefined
            ? ""
            : typeof body.designation === "string"
                ? body.designation.trim()
                : null;

    if (
        phone === null ||
        department === null ||
        designation === null
    ) {
        throw new ApiError(
            "Invalid employee information.",
            400
        );
    }

    if (fullName.length > 100) {
        throw new ApiError(
            "Full name cannot exceed 100 characters.",
            400
        );
    }

    if (!isValidEmail(email) || email.length > 254) {
        throw new ApiError(
            "Please enter a valid email address.",
            400
        );
    }

    if (!isValidUsername(username)) {
        throw new ApiError(
            "Username must be 3-30 characters and can contain letters, numbers, dots, underscores or hyphens.",
            400
        );
    }

    if (password.length < 8 || password.length > 256) {
        throw new ApiError(
            "Password must contain between 8 and 256 characters.",
            400
        );
    }

    if (
        phone.length > 20 ||
        (phone && !isValidPhone(phone))
    ) {
        throw new ApiError(
            "Please enter a valid phone number.",
            400
        );
    }

    if (department.length > 100) {
        throw new ApiError(
            "Department cannot exceed 100 characters.",
            400
        );
    }

    if (designation.length > 100) {
        throw new ApiError(
            "Designation cannot exceed 100 characters.",
            400
        );
    }

    return {
        fullName,
        email,
        username,
        password,
        phone,
        department,
        designation,
    };
}

// ==========================================
// CHECK DUPLICATE EMPLOYEE EMAIL
// ==========================================

async function checkDuplicateEmail(email: string) {
    const response =
        await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_EMPLOYEES_TABLE_ID,
            queries: [
                Query.equal("email", email),
                Query.limit(1),
            ],
        });

    return response.rows.length > 0;
}

// ==========================================
// CHECK DUPLICATE USERNAME
// ==========================================

async function checkDuplicateUsername(username: string) {
    const response =
        await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_EMPLOYEES_TABLE_ID,
            queries: [
                Query.equal("username", username),
                Query.limit(1),
            ],
        });

    return response.rows.length > 0;
}

// ==========================================
// POST - CREATE EMPLOYEE
// ==========================================

export async function POST(request: NextRequest) {
    let createdUserId: string | null = null;

    try {
        // 1. Verify Admin
        await verifyAdmin(request);

        // 2. Read and validate request body
        const body =
            await readRequestBody(request);

        const employeeData =
            validateEmployeeInput(body);

        const {
            fullName,
            email,
            username,
            password,
            phone,
            department,
            designation,
        } = employeeData;

        // 3. Check duplicate email
        const emailExists =
            await checkDuplicateEmail(email);

        if (emailExists) {
            throw new ApiError(
                "This email is already registered.",
                409
            );
        }

        // 4. Check duplicate username
        const usernameExists =
            await checkDuplicateUsername(username);

        if (usernameExists) {
            throw new ApiError(
                "This username is already taken.",
                409
            );
        }

        // 5. Create Appwrite Authentication account
        const newUser = await serverUsers.create({
            userId: ID.unique(),
            email,
            password,
            name: fullName,
            ...(phone ? { phone } : {}),
        });

        createdUserId = newUser.$id;

        // 6. Create Employee profile
        await serverTablesDB.createRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_EMPLOYEES_TABLE_ID,
            rowId: ID.unique(),
            data: {
                user_id: newUser.$id,
                full_name: fullName,
                email,
                username,
                role: "employee",
                phone,
                department,
                designation,
                is_active: true,
            },
        });

        // 7. Success
        return NextResponse.json(
            {
                success: true,
                message: "Employee account created successfully.",
                employee: {
                    user_id: newUser.$id,
                    full_name: fullName,
                    email,
                    username,
                    role: "employee",
                    designation,
                },
            },
            { status: 201 }
        );
    } catch (error) {
        console.error(
            "CREATE EMPLOYEE ERROR:",
            error
        );

        // Rollback Auth account if employee profile creation failed.
        if (createdUserId) {
            try {
                await serverUsers.delete({
                    userId: createdUserId,
                });
            } catch (rollbackError) {
                console.error(
                    "EMPLOYEE ROLLBACK ERROR:",
                    rollbackError
                );
            }
        }

        if (error instanceof ApiError) {
            return errorResponse(
                error.message,
                error.status
            );
        }

        const errorCode =
            typeof error === "object" &&
            error !== null &&
            "code" in error
                ? Number(
                    (error as { code?: unknown }).code
                )
                : 0;

        if (errorCode === 409) {
            return errorResponse(
                "This email or username is already registered.",
                409
            );
        }

        return errorResponse(
            "Unable to create employee. Please check the details and try again.",
            500
        );
    }
}
