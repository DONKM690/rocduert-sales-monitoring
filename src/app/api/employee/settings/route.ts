
import { NextRequest, NextResponse } from "next/server";
import { Account, Client, Query, ID } from "node-appwrite";

import {
    serverTablesDB,
    serverStorage,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
    APPWRITE_SETTINGS_TABLE_ID,
    APPWRITE_EMPLOYEE_AVATARS_BUCKET_ID,
} from "@/lib/appwrite-server";

// ==========================================
// TYPES
// ==========================================

type SettingsRow = {
    $id: string;
    user_id: string;
    settings_key: string;
    settings_value: string;
    created_by?: string;
};

type EmployeeAccess = {
    user: {
        $id: string;
        email?: string;
    };
    employee: Record<string, unknown> & {
        $id: string;
        user_id: string;
        full_name?: string;
        email?: string;
        phone?: string;
        is_active: boolean;
        role: string;
    };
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
// ERROR RESPONSE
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
// VERIFY AUTHENTICATED EMPLOYEE
// ==========================================

async function verifyEmployee(
    request: NextRequest
): Promise<EmployeeAccess> {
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

        const account = new Account(jwtClient);
        const user = await account.get();

        const employeeResponse =
            await serverTablesDB.listRows({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_EMPLOYEES_TABLE_ID,
                queries: [
                    Query.equal("user_id", user.$id),
                    Query.limit(1),
                ],
            });

        const employee = employeeResponse.rows?.[0];

        if (!employee) {
            throw new ApiError(
                "Employee profile not found.",
                403
            );
        }

        if (employee.is_active !== true) {
            throw new ApiError(
                "Your account is inactive.",
                403
            );
        }

        if (
            String(employee.role || "").toLowerCase() !==
            "employee"
        ) {
            throw new ApiError(
                "Only employees can access these settings.",
                403
            );
        }

        return {
            user: {
                $id: user.$id,
                email: user.email,
            },
            employee: employee as unknown as EmployeeAccess["employee"],
        };
    } catch (error) {
        if (error instanceof ApiError) {
            throw error;
        }

        console.error(
            "Settings authentication error:",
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
            "Unable to verify employee access.",
            500
        );
    }
}

// ==========================================
// REQUEST BODY HELPER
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
// DEFAULT NOTIFICATION SETTINGS
// ==========================================

const DEFAULT_NOTIFICATIONS = {
    emailNotifications: true,
    followUpNotifications: true,
    taskNotifications: true,
    targetNotifications: true,
    announcementNotifications: true,
    performanceNotifications: true,
};

type NotificationKey =
    keyof typeof DEFAULT_NOTIFICATIONS;

// ==========================================
// VALIDATION HELPERS
// ==========================================

function validateProfile(
    profile: Record<string, unknown>
) {
    if (
        profile.fullName !== undefined &&
        typeof profile.fullName !== "string"
    ) {
        throw new ApiError(
            "Full name must be valid text.",
            400
        );
    }

    if (
        profile.phone !== undefined &&
        typeof profile.phone !== "string"
    ) {
        throw new ApiError(
            "Phone number must be valid text.",
            400
        );
    }

    if (
        profile.location !== undefined &&
        typeof profile.location !== "string"
    ) {
        throw new ApiError(
            "Location must be valid text.",
            400
        );
    }

    const fullName =
        String(profile.fullName || "").trim();

    const phone =
        String(profile.phone || "").trim();

    const location =
        String(profile.location || "").trim();

    if (!fullName) {
        throw new ApiError(
            "Full name is required.",
            400
        );
    }

    if (fullName.length > 100) {
        throw new ApiError(
            "Full name cannot exceed 100 characters.",
            400
        );
    }

    if (phone.length > 20) {
        throw new ApiError(
            "Phone number cannot exceed 20 characters.",
            400
        );
    }

    if (
        phone &&
        !/^[+\d\s()-]+$/.test(phone)
    ) {
        throw new ApiError(
            "Please enter a valid phone number.",
            400
        );
    }

    if (location.length > 150) {
        throw new ApiError(
            "Location cannot exceed 150 characters.",
            400
        );
    }

    return {
        fullName,
        phone,
        location,
    };
}

function validateNotifications(
    notifications: Record<string, unknown>
) {
    const allowedKeys =
        Object.keys(DEFAULT_NOTIFICATIONS) as NotificationKey[];

    for (const key of allowedKeys) {
        if (
            notifications[key] !== undefined &&
            typeof notifications[key] !== "boolean"
        ) {
            throw new ApiError(
                `Invalid value for ${key}.`,
                400
            );
        }
    }
}

// ==========================================
// GET AVATAR DATA URL
// ==========================================

async function getAvatarDataUrl(
    userId: string
): Promise<string> {
    try {
        const response = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_SETTINGS_TABLE_ID,
            queries: [
                Query.equal("user_id", userId),
                Query.equal(
                    "settings_key",
                    "profile_avatar_file_id"
                ),
                Query.limit(1),
            ],
        });

        const row = response.rows?.[0] as unknown as
            | SettingsRow
            | undefined;

        if (!row?.settings_value) {
            return "";
        }

        const fileId = row.settings_value;

        const file = await serverStorage.getFile({
            bucketId: APPWRITE_EMPLOYEE_AVATARS_BUCKET_ID,
            fileId,
        });

        const fileData = await serverStorage.getFileView({
            bucketId: APPWRITE_EMPLOYEE_AVATARS_BUCKET_ID,
            fileId,
        });

        const base64 =
            Buffer.from(fileData).toString("base64");

        const allowedMimeTypes = [
            "image/jpeg",
            "image/png",
            "image/webp",
        ];

        const mimeType =
            allowedMimeTypes.includes(file.mimeType || "")
                ? file.mimeType
                : "image/jpeg";

        return `data:${mimeType};base64,${base64}`;
    } catch (error) {
        console.error("Get avatar error:", error);
        return "";
    }
}

// ==========================================
// READ USER SETTINGS
// ==========================================

async function getUserSettings(userId: string) {
    const settingsResponse =
        await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_SETTINGS_TABLE_ID,
            queries: [
                Query.equal("user_id", userId),
                Query.limit(100),
            ],
        });

    const settings =
        settingsResponse.rows as unknown as SettingsRow[];

    const notificationSettings = {
        ...DEFAULT_NOTIFICATIONS,
    };

    let location = "";

    for (const setting of settings) {
        if (
            setting.settings_key in notificationSettings
        ) {
            const key =
                setting.settings_key as NotificationKey;

            notificationSettings[key] =
                setting.settings_value === "true";
        }

        if (setting.settings_key === "profile_location") {
            location = setting.settings_value || "";
        }
    }

    return {
        notificationSettings,
        location,
    };
}

// ==========================================
// SAVE OR UPDATE INDIVIDUAL SETTING
// ==========================================

async function saveSetting(
    userId: string,
    employeeId: string,
    key: string,
    value: string
) {
    const existingResponse =
        await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_SETTINGS_TABLE_ID,
            queries: [
                Query.equal("user_id", userId),
                Query.equal("settings_key", key),
                Query.limit(1),
            ],
        });

    const existing =
        existingResponse.rows?.[0] as unknown as
            | SettingsRow
            | undefined;

    if (existing) {
        return serverTablesDB.updateRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_SETTINGS_TABLE_ID,
            rowId: existing.$id,
            data: {
                settings_value: value,
                updated_by: employeeId,
            },
        });
    }

    return serverTablesDB.createRow({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: APPWRITE_SETTINGS_TABLE_ID,
        rowId: ID.unique(),
        data: {
            user_id: userId,
            settings_key: key,
            settings_value: value,
            created_by: employeeId,
            updated_by: employeeId,
        },
    });
}

// ==========================================
// GET - FETCH EMPLOYEE SETTINGS
// ==========================================

export async function GET(request: NextRequest) {
    try {
        const { user, employee } =
            await verifyEmployee(request);

        const {
            notificationSettings,
            location,
        } = await getUserSettings(user.$id);

        const avatar =
            await getAvatarDataUrl(user.$id);

        return NextResponse.json(
            {
                success: true,
                message: "Settings fetched successfully.",

                profile: {
                    fullName:
                        employee.full_name ||
                        employee.name ||
                        "",

                    email:
                        employee.email ||
                        user.email ||
                        "",

                    phone: employee.phone || "",

                    location,

                    avatar,
                },

                notifications: notificationSettings,

                // Real two-factor authentication is not implemented.
                security: {
                    twoFactorEnabled: false,
                },
            },
            { status: 200 }
        );
    } catch (error) {
        console.error(
            "GET employee settings error:",
            error
        );

        const status =
            error instanceof ApiError
                ? error.status
                : 500;

        const message =
            error instanceof ApiError
                ? error.message
                : "Failed to fetch settings.";

        return errorResponse(message, status);
    }
}

// ==========================================
// PATCH - UPDATE EMPLOYEE SETTINGS
// ==========================================

export async function PATCH(request: NextRequest) {
    try {
        const { user, employee } =
            await verifyEmployee(request);

        const body =
            await readRequestBody(request);

        const profile = body.profile;
        const notifications = body.notifications;

        if (
            profile !== undefined &&
            (
                !profile ||
                typeof profile !== "object" ||
                Array.isArray(profile)
            )
        ) {
            throw new ApiError(
                "Invalid profile information.",
                400
            );
        }

        if (
            notifications !== undefined &&
            (
                !notifications ||
                typeof notifications !== "object" ||
                Array.isArray(notifications)
            )
        ) {
            throw new ApiError(
                "Invalid notification preferences.",
                400
            );
        }

        // ==========================================
        // UPDATE PROFILE
        // ==========================================

        if (profile !== undefined) {
            const validatedProfile =
                validateProfile(
                    profile as Record<string, unknown>
                );

            await serverTablesDB.updateRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_EMPLOYEES_TABLE_ID,
                rowId: employee.$id,
                data: {
                    full_name: validatedProfile.fullName,
                    phone: validatedProfile.phone,
                },
            });

            await saveSetting(
                user.$id,
                employee.$id,
                "profile_location",
                validatedProfile.location
            );
        }

        // ==========================================
        // UPDATE NOTIFICATION PREFERENCES
        // ==========================================

        if (notifications !== undefined) {
            const notificationData =
                notifications as Record<string, unknown>;

            validateNotifications(notificationData);

            const allowedKeys =
                Object.keys(DEFAULT_NOTIFICATIONS) as NotificationKey[];

            for (const key of allowedKeys) {
                if (
                    typeof notificationData[key] === "boolean"
                ) {
                    await saveSetting(
                        user.$id,
                        employee.$id,
                        key,
                        String(notificationData[key])
                    );
                }
            }
        }

        // ==========================================
        // FETCH UPDATED SETTINGS
        // ==========================================

        const updatedEmployee =
            await serverTablesDB.getRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_EMPLOYEES_TABLE_ID,
                rowId: employee.$id,
            });

        const {
            notificationSettings,
            location,
        } = await getUserSettings(user.$id);

        const avatar =
            await getAvatarDataUrl(user.$id);

        return NextResponse.json(
            {
                success: true,
                message: "Settings updated successfully.",

                profile: {
                    fullName:
                        updatedEmployee.full_name || "",

                    email:
                        updatedEmployee.email ||
                        user.email ||
                        "",

                    phone:
                        updatedEmployee.phone || "",

                    location,

                    avatar,
                },

                notifications: notificationSettings,
            },
            { status: 200 }
        );
    } catch (error) {
        console.error(
            "PATCH employee settings error:",
            error
        );

        const status =
            error instanceof ApiError
                ? error.status
                : 500;

        const message =
            error instanceof ApiError
                ? error.message
                : "Failed to update settings.";

        return errorResponse(message, status);
    }
}
