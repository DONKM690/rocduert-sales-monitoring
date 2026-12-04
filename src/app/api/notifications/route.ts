import { NextRequest, NextResponse } from "next/server";
import { Client, Account, Query, ID } from "node-appwrite";

import {
    serverTablesDB,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
    APPWRITE_NOTIFICATIONS_TABLE_ID,
} from "@/lib/appwrite-server";

// ==========================================
// TYPES
// ==========================================

type UserAccess = {
    userId: string;
};

class ApiError extends Error {
    status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }
}

// ==========================================
// RESPONSE HELPER
// ==========================================

function errorResponse(message: string, status: number) {
    return NextResponse.json(
        {
            success: false,
            message,
        },
        { status }
    );
}

// ==========================================
// VERIFY ADMIN
// ==========================================

async function verifyAdmin(
    request: NextRequest
): Promise<UserAccess> {
    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
        throw new ApiError(
            "Authentication token is required.",
            401
        );
    }

    const jwt = authorization.substring(7).trim();

    if (!jwt) {
        throw new ApiError(
            "Authentication token is required.",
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
            "Server configuration error.",
            500
        );
    }

    try {
        const authClient = new Client()
            .setEndpoint(endpoint)
            .setProject(projectId)
            .setJWT(jwt);

        const account = new Account(authClient);
        const authenticatedUser = await account.get();

        const profileResult = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_EMPLOYEES_TABLE_ID,
            queries: [
                Query.equal("user_id", authenticatedUser.$id),
                Query.limit(1),
            ],
        });

        const profile = profileResult.rows[0];

        if (
            !profile ||
            profile.is_active !== true ||
            String(profile.role).toLowerCase() !== "admin"
        ) {
            throw new ApiError(
                "Only active admins can perform this action.",
                403
            );
        }

        return {
            userId: authenticatedUser.$id,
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
            Array.isArray(body)
        ) {
            throw new ApiError(
                "Invalid request body.",
                400
            );
        }

        return body;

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
// HANDLE API ERRORS
// ==========================================

function handleApiError(error: unknown, action: string) {
    console.error(`${action} ERROR:`, error);

    if (error instanceof ApiError) {
        return errorResponse(
            error.message,
            error.status
        );
    }

    const appwriteError = error as {
        code?: number;
    };

    if (appwriteError.code === 404) {
        return errorResponse(
            "Notification not found.",
            404
        );
    }

    if (appwriteError.code === 409) {
        return errorResponse(
            "A conflicting record already exists.",
            409
        );
    }

    if (appwriteError.code === 400) {
        return errorResponse(
            "Invalid request data.",
            400
        );
    }

    return errorResponse(
        `Failed to ${action.toLowerCase()}. Please try again.`,
        500
    );
}

// ==========================================
// GET NOTIFICATION
// ==========================================

async function getNotification(notificationId: string) {
    try {
        return await serverTablesDB.getRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_NOTIFICATIONS_TABLE_ID,
            rowId: notificationId,
        });

    } catch (error) {
        const appwriteError = error as {
            code?: number;
        };

        if (appwriteError.code === 404) {
            return null;
        }

        throw error;
    }
}

// ==========================================
// VALIDATE NOTIFICATION LINK
// ==========================================

function validateNotificationLink(link: unknown): string {
    if (link === undefined || link === null || link === "") {
        return "";
    }

    if (
        typeof link !== "string" ||
        link.length > 500
    ) {
        throw new ApiError(
            "Invalid notification link.",
            400
        );
    }

    const trimmedLink = link.trim();

    if (!trimmedLink) {
        return "";
    }

    // Allow internal application routes.
    if (trimmedLink.startsWith("/")) {
        if (
            trimmedLink.startsWith("//") ||
            trimmedLink.includes("\\")
        ) {
            throw new ApiError(
                "Invalid notification link.",
                400
            );
        }

        return trimmedLink;
    }

    // Allow only HTTP/HTTPS external links.
    try {
        const parsedUrl = new URL(trimmedLink);

        if (
            parsedUrl.protocol !== "http:" &&
            parsedUrl.protocol !== "https:"
        ) {
            throw new Error("Invalid protocol");
        }

        return trimmedLink;

    } catch {
        throw new ApiError(
            "Notification link must be a valid HTTP, HTTPS, or internal application URL.",
            400
        );
    }
}

// ==========================================
// GET - FETCH ADMIN & SENT NOTIFICATIONS
// ==========================================

export async function GET(request: NextRequest) {
    try {
        const access = await verifyAdmin(request);

        // ==========================================
        // ADMIN'S OWN NOTIFICATIONS
        // ==========================================

        const ownResult = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_NOTIFICATIONS_TABLE_ID,
            queries: [
                Query.equal("user_id", access.userId),
                Query.orderDesc("$createdAt"),
                Query.limit(500),
            ],
        });

        // ==========================================
        // NOTIFICATIONS CREATED BY THIS ADMIN
        // ==========================================

        const sentResult = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_NOTIFICATIONS_TABLE_ID,
            queries: [
                Query.equal("created_by", access.userId),
                Query.orderDesc("$createdAt"),
                Query.limit(500),
            ],
        });

        // ==========================================
        // FETCH EMPLOYEE PROFILES
        // ==========================================

        const employeesResult = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_EMPLOYEES_TABLE_ID,
            queries: [
                Query.equal("role", "employee"),
                Query.limit(500),
            ],
        });

        const employeeMap = new Map<string, string>();

        for (const employee of employeesResult.rows) {
            const employeeName =
                employee.full_name ||
                employee.name ||
                employee.employee_name ||
                employee.email ||
                "Unknown Employee";

            if (employee.user_id) {
                employeeMap.set(
                    String(employee.user_id),
                    String(employeeName)
                );
            }
        }

        // ==========================================
        // FORMAT SENT NOTIFICATIONS
        // ==========================================

        const sentNotifications = sentResult.rows
            .filter(
                (notification) =>
                    notification.user_id !== access.userId
            )
            .map((notification) => ({
                ...notification,
                employeeName:
                    employeeMap.get(
                        String(notification.user_id)
                    ) || "Unknown Employee",
            }));

        return NextResponse.json({
            success: true,
            count: ownResult.rows.length,
            notifications: ownResult.rows,
            sentCount: sentNotifications.length,
            sentNotifications,
        });

    } catch (error) {
        return handleApiError(
            error,
            "Fetch Notifications"
        );
    }
}

// ==========================================
// POST - CREATE NOTIFICATION
// ==========================================

export async function POST(request: NextRequest) {
    try {
        const access = await verifyAdmin(request);

        const body = await readRequestBody(request);

        const {
            title,
            message,
            type,
            user_id,
        } = body;

        // ==========================================
        // VALIDATE TITLE
        // ==========================================

        if (
            typeof title !== "string" ||
            !title.trim()
        ) {
            throw new ApiError(
                "Notification title is required.",
                400
            );
        }

        if (title.trim().length > 255) {
            throw new ApiError(
                "Title cannot exceed 255 characters.",
                400
            );
        }

        // ==========================================
        // VALIDATE MESSAGE
        // ==========================================

        if (
            typeof message !== "string" ||
            !message.trim()
        ) {
            throw new ApiError(
                "Notification message is required.",
                400
            );
        }

        if (message.trim().length > 1000) {
            throw new ApiError(
                "Message cannot exceed 1000 characters.",
                400
            );
        }

        // ==========================================
        // VALIDATE TYPE
        // ==========================================

        const validTypes = [
            "Targets",
            "Follow-ups",
            "Sales",
            "Performance",
        ];

        const notificationType =
            type === undefined || type === null || type === ""
                ? "Performance"
                : type;

        if (
            typeof notificationType !== "string" ||
            !validTypes.includes(notificationType)
        ) {
            throw new ApiError(
                "Invalid notification type.",
                400
            );
        }

        // ==========================================
        // VALIDATE LINK
        // ==========================================

        const validatedLink = validateNotificationLink(
            body.link
        );

        // ==========================================
        // VALIDATE RECIPIENT
        // ==========================================

        if (
            user_id !== undefined &&
            user_id !== null &&
            typeof user_id !== "string"
        ) {
            throw new ApiError(
                "Invalid notification recipient.",
                400
            );
        }

        const recipientId =
            typeof user_id === "string" && user_id.trim()
                ? user_id.trim()
                : access.userId;

        // ==========================================
        // VERIFY EMPLOYEE RECIPIENT
        // ==========================================

        if (recipientId !== access.userId) {
            const recipientResult = await serverTablesDB.listRows({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_EMPLOYEES_TABLE_ID,
                queries: [
                    Query.equal("user_id", recipientId),
                    Query.equal("role", "employee"),
                    Query.equal("is_active", true),
                    Query.limit(1),
                ],
            });

            if (recipientResult.rows.length === 0) {
                throw new ApiError(
                    "Selected employee was not found or is inactive.",
                    404
                );
            }
        }

        // ==========================================
        // CREATE NOTIFICATION
        // ==========================================

        const notificationData = {
            user_id: recipientId,
            title: title.trim(),
            message: message.trim(),
            type: notificationType,
            is_read: false,
            link: validatedLink,
            created_by: access.userId,
        };

        const createdNotification =
            await serverTablesDB.createRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_NOTIFICATIONS_TABLE_ID,
                rowId: ID.unique(),
                data: notificationData,
            });

        return NextResponse.json(
            {
                success: true,
                message: "Notification created successfully.",
                notification: createdNotification,
            },
            { status: 201 }
        );

    } catch (error) {
        return handleApiError(
            error,
            "Create Notification"
        );
    }
}

// ==========================================
// PATCH - UPDATE ADMIN READ STATUS
// ==========================================

export async function PATCH(request: NextRequest) {
    try {
        const access = await verifyAdmin(request);

        const body = await readRequestBody(request);

        const { id, is_read } = body;

        if (
            typeof id !== "string" ||
            !id.trim()
        ) {
            throw new ApiError(
                "Notification ID is required.",
                400
            );
        }

        if (typeof is_read !== "boolean") {
            throw new ApiError(
                "is_read must be true or false.",
                400
            );
        }

        // ==========================================
        // FETCH NOTIFICATION
        // ==========================================

        const existingNotification = await getNotification(
            id.trim()
        );

        if (!existingNotification) {
            throw new ApiError(
                "Notification not found.",
                404
            );
        }

        // ==========================================
        // OWNERSHIP CHECK
        // ==========================================

        // Admin can update only their own notification.
        // Sent employee notifications cannot be updated here.

        if (
            existingNotification.user_id !== access.userId
        ) {
            throw new ApiError(
                "You cannot update this notification.",
                403
            );
        }

        // ==========================================
        // UPDATE READ STATUS
        // ==========================================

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
        return handleApiError(
            error,
            "Update Notification"
        );
    }
}

// ==========================================
// DELETE - DELETE OWN OR SENT NOTIFICATION
// ==========================================

export async function DELETE(request: NextRequest) {
    try {
        const access = await verifyAdmin(request);

        const { searchParams } = new URL(request.url);

        const notificationId = searchParams.get("id");

        if (!notificationId?.trim()) {
            throw new ApiError(
                "Notification ID is required.",
                400
            );
        }

        // ==========================================
        // FETCH NOTIFICATION
        // ==========================================

        const existingNotification = await getNotification(
            notificationId.trim()
        );

        if (!existingNotification) {
            throw new ApiError(
                "Notification not found.",
                404
            );
        }

        // ==========================================
        // OWNERSHIP CHECK
        // ==========================================

        const isOwnNotification =
            existingNotification.user_id === access.userId;

        const isSentByThisAdmin =
            existingNotification.created_by === access.userId;

        // Admin can delete own notifications or
        // notifications created and sent by this Admin.

        if (
            !isOwnNotification &&
            !isSentByThisAdmin
        ) {
            throw new ApiError(
                "You cannot delete this notification.",
                403
            );
        }

        // ==========================================
        // DELETE NOTIFICATION
        // ==========================================

        await serverTablesDB.deleteRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_NOTIFICATIONS_TABLE_ID,
            rowId: notificationId.trim(),
        });

        return NextResponse.json({
            success: true,
            message: "Notification deleted successfully.",
        });

    } catch (error) {
        return handleApiError(
            error,
            "Delete Notification"
        );
    }
}