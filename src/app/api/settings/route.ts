import { NextRequest, NextResponse } from "next/server";
import { Client, Account, Query, ID } from "node-appwrite";

import {
    serverTablesDB,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
    APPWRITE_SETTINGS_TABLE_ID,
} from "@/lib/appwrite-server";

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
// ADMIN AUTHENTICATION
// ==========================================

async function verifyAdmin(request: NextRequest) {
    const authHeader = request.headers.get("authorization");

    if (!authHeader?.startsWith("Bearer ")) {
        throw new ApiError("Authentication required.", 401);
    }

    const jwt = authHeader.substring(7).trim();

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
        const client = new Client()
            .setEndpoint(endpoint)
            .setProject(projectId)
            .setJWT(jwt);

        const account = new Account(client);
        const user = await account.get();

        const employeeResponse = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_EMPLOYEES_TABLE_ID,
            queries: [
                Query.equal("user_id", user.$id),
                Query.limit(1),
            ],
        });

        const employee = employeeResponse.rows[0];

        if (
            !employee ||
            String(employee.role).toLowerCase() !== "admin" ||
            employee.is_active !== true
        ) {
            throw new ApiError(
                "Only active admins can access these settings.",
                403
            );
        }

        return {
            userId: user.$id,
        };

    } catch (error) {
        if (error instanceof ApiError) {
            throw error;
        }

        const appwriteError = error as {
            code?: number;
        };

        if (
            appwriteError.code === 401 ||
            appwriteError.code === 403
        ) {
            throw new ApiError(
                "Invalid or expired authentication session.",
                401
            );
        }

        throw error;
    }
}

// ==========================================
// READ REQUEST BODY
// ==========================================

async function readRequestBody(request: NextRequest) {
    try {
        const body = await request.json();

        if (
            !body ||
            typeof body !== "object" ||
            Array.isArray(body) ||
            body === null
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
// ERROR RESPONSE
// ==========================================

function handleApiError(error: unknown, action: string) {
    console.error(`${action} Settings Error:`, error);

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
    };

    if (appwriteError.code === 404) {
        return NextResponse.json(
            {
                success: false,
                message: "Requested settings record was not found.",
            },
            { status: 404 }
        );
    }

    if (appwriteError.code === 409) {
        return NextResponse.json(
            {
                success: false,
                message: "A conflicting settings record already exists.",
            },
            { status: 409 }
        );
    }

    if (appwriteError.code === 400) {
        return NextResponse.json(
            {
                success: false,
                message: "Invalid settings data.",
            },
            { status: 400 }
        );
    }

    return NextResponse.json(
        {
            success: false,
            message: `Failed to ${action.toLowerCase()} settings. Please try again.`,
        },
        { status: 500 }
    );
}

// ==========================================
// VALIDATE SETTINGS OBJECT
// ==========================================

function validateSettingsObject(settings: unknown) {
    if (
        !settings ||
        typeof settings !== "object" ||
        Array.isArray(settings)
    ) {
        throw new ApiError(
            "Settings must be a valid object.",
            400
        );
    }

    const allowedKeys = [
        "company",
        "profile",
        "notifications",
        "security",
    ];

    const entries = Object.entries(settings);

    if (entries.length === 0) {
        throw new ApiError(
            "No settings provided.",
            400
        );
    }

    const validatedEntries: [string, unknown][] = [];

    for (const [key, value] of entries) {
        if (!allowedKeys.includes(key)) {
            throw new ApiError(
                `Invalid settings category: ${key}.`,
                400
            );
        }

        if (
            !value ||
            typeof value !== "object" ||
            Array.isArray(value)
        ) {
            throw new ApiError(
                `${key} settings must be a valid object.`,
                400
            );
        }

        let serializedValue: string;

        try {
            serializedValue = JSON.stringify(value);

        } catch {
            throw new ApiError(
                `${key} settings contain invalid data.`,
                400
            );
        }

        if (
            !serializedValue ||
            serializedValue.length > 1000
        ) {
            throw new ApiError(
                `${key} settings exceed the 1000 character limit.`,
                400
            );
        }

        // Security toggle is stored as a preference only.
        // This does not implement actual two-factor authentication.
        if (
            key === "security" &&
            "twoFactorEnabled" in value &&
            typeof (value as Record<string, unknown>)
                .twoFactorEnabled !== "boolean"
        ) {
            throw new ApiError(
                "Invalid two-factor authentication preference.",
                400
            );
        }

        validatedEntries.push([key, value]);
    }

    return validatedEntries;
}

// ==========================================
// GET SETTINGS
// ==========================================

export async function GET(request: NextRequest) {
    try {
        const access = await verifyAdmin(request);

        const response = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_SETTINGS_TABLE_ID,
            queries: [
                Query.equal("user_id", access.userId),
                Query.limit(100),
            ],
        });

        const settings: Record<string, unknown> = {};

        response.rows.forEach((row) => {
            const key = String(row.settings_key);
            const rawValue = String(row.settings_value);

            try {
                settings[key] = JSON.parse(rawValue);
            } catch {
                settings[key] = rawValue;
            }
        });

        return NextResponse.json({
            success: true,
            settings,
        });

    } catch (error) {
        return handleApiError(error, "Fetch");
    }
}

// ==========================================
// PUT - SAVE SETTINGS
// ==========================================

export async function PUT(request: NextRequest) {
    try {
        const access = await verifyAdmin(request);

        const body = await readRequestBody(request);

        const entries = validateSettingsObject(body.settings);

        const results = [];

        for (const [key, value] of entries) {
            const settingsValue = JSON.stringify(value);

            // ==========================================
            // FIND EXISTING USER SETTING
            // ==========================================

            const existing = await serverTablesDB.listRows({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_SETTINGS_TABLE_ID,
                queries: [
                    Query.equal("user_id", access.userId),
                    Query.equal("settings_key", key),
                    Query.limit(1),
                ],
            });

            if (existing.rows.length > 0) {
                const row = existing.rows[0];

                const updated = await serverTablesDB.updateRow({
                    databaseId: APPWRITE_DATABASE_ID,
                    tableId: APPWRITE_SETTINGS_TABLE_ID,
                    rowId: row.$id,
                    data: {
                        settings_value: settingsValue,
                        updated_by: access.userId,
                    },
                });

                results.push(updated);

            } else {
                // ==========================================
                // CREATE NEW SETTING
                // ==========================================

                const created = await serverTablesDB.createRow({
                    databaseId: APPWRITE_DATABASE_ID,
                    tableId: APPWRITE_SETTINGS_TABLE_ID,
                    rowId: ID.unique(),
                    data: {
                        user_id: access.userId,
                        settings_key: key,
                        settings_value: settingsValue,
                        created_by: access.userId,
                        updated_by: access.userId,
                    },
                });

                results.push(created);
            }
        }

        return NextResponse.json({
            success: true,
            message: "Settings saved successfully.",
            count: results.length,
        });

    } catch (error) {
        return handleApiError(error, "Save");
    }
}