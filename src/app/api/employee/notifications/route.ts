import { NextRequest, NextResponse } from "next/server";
import { Client, Account, Query } from "node-appwrite";

import {
    serverTablesDB,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
    APPWRITE_NOTIFICATIONS_TABLE_ID,
} from "@/lib/appwrite-server";

// ==========================================
// TYPES
// ==========================================

type EmployeeAccess = {
    userId: string;
};

// ==========================================
// AUTHENTICATION
// ==========================================

async function verifyEmployee(
    request: NextRequest
): Promise<EmployeeAccess> {
    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
        throw new Error("AUTHENTICATION_REQUIRED");
    }

    const jwt = authorization.substring(7).trim();

    if (!jwt) {
        throw new Error("AUTHENTICATION_REQUIRED");
    }

    const endpoint =
        process.env.APPWRITE_ENDPOINT ||
        process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;

    const projectId =
        process.env.APPWRITE_PROJECT_ID ||
        process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;

    if (!endpoint || !projectId) {
        throw new Error("APPWRITE_CONFIGURATION_ERROR");
    }

    const authClient = new Client()
        .setEndpoint(endpoint)
        .setProject(projectId)
        .setJWT(jwt);

    const authenticatedUser = await new Account(authClient).get();

    const profileResponse = await serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: APPWRITE_EMPLOYEES_TABLE_ID,
        queries: [
            Query.equal("user_id", authenticatedUser.$id),
            Query.limit(1),
        ],
    });

    const profile = profileResponse.rows?.[0];

    if (
        !profile ||
        profile.is_active !== true ||
        String(profile.role).toLowerCase() !== "employee"
    ) {
        throw new Error("EMPLOYEE_ACCESS_REQUIRED");
    }

    return {
        userId: authenticatedUser.$id,
    };
}

// ==========================================
// ERROR HELPERS
// ==========================================

function handleApiError(error: unknown, action: string) {
    console.error(`${action} Employee Notifications ERROR:`, error);

    if (error instanceof Error) {
        if (
            error.message === "AUTHENTICATION_REQUIRED" ||
            error.message.includes("user_unauthorized") ||
            error.message.includes("general_unauthorized_scope") ||
            error.message.includes("user_invalid_token") ||
            error.message.includes("user_not_found")
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Authentication required. Please login again.",
                },
                { status: 401 }
            );
        }

        if (error.message === "EMPLOYEE_ACCESS_REQUIRED") {
            return NextResponse.json(
                {
                    success: false,
                    message: "Employee access required.",
                },
                { status: 403 }
            );
        }

        if (error.message === "APPWRITE_CONFIGURATION_ERROR") {
            return NextResponse.json(
                {
                    success: false,
                    message: "Server configuration error.",
                },
                { status: 500 }
            );
        }
    }

    return NextResponse.json(
        {
            success: false,
            message: `Unable to ${action.toLowerCase()} notifications.`,
        },
        { status: 500 }
    );
}

function errorResponse(message: string, status: number) {
    return NextResponse.json(
        {
            success: false,
            message,
        },
        { status }
    );
}

function isNotFoundError(error: unknown): boolean {
    if (typeof error === "object" && error !== null && "code" in error) {
        return Number((error as { code: unknown }).code) === 404;
    }

    return false;
}

async function getNotification(notificationId: string) {
    try {
        return await serverTablesDB.getRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_NOTIFICATIONS_TABLE_ID,
            rowId: notificationId,
        });
    } catch (error) {
        if (isNotFoundError(error)) {
            return null;
        }

        throw error;
    }
}

async function readRequestBody(request: NextRequest) {
    try {
        const body: unknown = await request.json();

        if (
            typeof body !== "object" ||
            body === null ||
            Array.isArray(body)
        ) {
            return null;
        }

        return body as Record<string, unknown>;
    } catch {
        return null;
    }
}

// ==========================================
// GET - FETCH EMPLOYEE NOTIFICATIONS
// ==========================================

export async function GET(request: NextRequest) {
    try {
        const access = await verifyEmployee(request);

        const result = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_NOTIFICATIONS_TABLE_ID,
            queries: [
                Query.equal("user_id", access.userId),
                Query.orderDesc("$createdAt"),
                Query.limit(500),
            ],
        });

        return NextResponse.json({
            success: true,
            count: result.rows.length,
            notifications: result.rows,
        });
    } catch (error) {
        return handleApiError(error, "Fetch");
    }
}

// ==========================================
// PATCH - UPDATE READ STATUS
// ==========================================

export async function PATCH(request: NextRequest) {
    try {
        const access = await verifyEmployee(request);

        const body = await readRequestBody(request);

        if (!body) {
            return errorResponse("Invalid request body.", 400);
        }

        const { id, is_read } = body;

        if (typeof id !== "string" || !id.trim()) {
            return errorResponse(
                "Notification ID is required.",
                400
            );
        }

        if (typeof is_read !== "boolean") {
            return errorResponse(
                "is_read must be true or false.",
                400
            );
        }

        const existingNotification = await getNotification(id.trim());

        if (!existingNotification) {
            return errorResponse(
                "Notification not found.",
                404
            );
        }

        if (existingNotification.user_id !== access.userId) {
            return errorResponse(
                "You cannot update this notification.",
                403
            );
        }

        const updatedNotification =
            await serverTablesDB.updateRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_NOTIFICATIONS_TABLE_ID,
                rowId: id.trim(),
                data: {
                    is_read,
                },
            });

        return NextResponse.json({
            success: true,
            message: "Notification updated successfully.",
            notification: updatedNotification,
        });
    } catch (error) {
        return handleApiError(error, "Update");
    }
}

// ==========================================
// DELETE - DELETE EMPLOYEE NOTIFICATION
// ==========================================

export async function DELETE(request: NextRequest) {
    try {
        const access = await verifyEmployee(request);

        const { searchParams } = new URL(request.url);

        const notificationId = searchParams.get("id")?.trim();

        if (!notificationId) {
            return errorResponse(
                "Notification ID is required.",
                400
            );
        }

        const existingNotification =
            await getNotification(notificationId);

        if (!existingNotification) {
            return errorResponse(
                "Notification not found.",
                404
            );
        }

        if (existingNotification.user_id !== access.userId) {
            return errorResponse(
                "You cannot delete this notification.",
                403
            );
        }

        await serverTablesDB.deleteRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_NOTIFICATIONS_TABLE_ID,
            rowId: notificationId,
        });

        return NextResponse.json({
            success: true,
            message: "Notification deleted successfully.",
        });
    } catch (error) {
        return handleApiError(error, "Delete");
    }
}