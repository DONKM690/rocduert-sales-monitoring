
import { NextRequest, NextResponse } from "next/server";

import {
    Account,
    Client,
    Query,
    ID,
    Permission,
    Role,
} from "node-appwrite";

import { InputFile } from "node-appwrite/file";

import {
    serverTablesDB,
    serverStorage,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
    APPWRITE_SETTINGS_TABLE_ID,
    APPWRITE_EMPLOYEE_AVATARS_BUCKET_ID,
} from "@/lib/appwrite-server";

// ==========================================
// CONSTANTS
// ==========================================

const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

const ALLOWED_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
];

const AVATAR_SETTING_KEY = "profile_avatar_file_id";

const ALLOWED_EXTENSIONS = [
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
];

// ==========================================
// TYPES
// ==========================================

type AvatarSettingRow = {
    $id: string;
    user_id: string;
    settings_key: string;
    settings_value: string;
};

type EmployeeAccess = {
    user: {
        $id: string;
        email?: string;
    };
    employee: {
        $id: string;
        user_id: string;
        role: string;
        is_active: boolean;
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
// VERIFY EMPLOYEE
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
                "Only employees can manage avatars.",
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
            "Avatar authentication error:",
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
// GET EXISTING AVATAR
// ==========================================

async function getExistingAvatar(
    userId: string
): Promise<AvatarSettingRow | undefined> {
    const response =
        await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_SETTINGS_TABLE_ID,
            queries: [
                Query.equal("user_id", userId),
                Query.equal(
                    "settings_key",
                    AVATAR_SETTING_KEY
                ),
                Query.limit(1),
            ],
        });

    return response.rows?.[0] as unknown as
        | AvatarSettingRow
        | undefined;
}

// ==========================================
// SAVE AVATAR FILE ID
// ==========================================

async function saveAvatarSetting(
    userId: string,
    employeeId: string,
    fileId: string
) {
    const existing =
        await getExistingAvatar(userId);

    if (existing) {
        return serverTablesDB.updateRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_SETTINGS_TABLE_ID,
            rowId: existing.$id,
            data: {
                settings_value: fileId,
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
            settings_key: AVATAR_SETTING_KEY,
            settings_value: fileId,
            created_by: employeeId,
            updated_by: employeeId,
        },
    });
}

// ==========================================
// VALIDATE IMAGE SIGNATURE
// ==========================================

function detectImageType(
    buffer: Buffer
): string | null {
    // JPEG signature
    if (
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff
    ) {
        return "image/jpeg";
    }

    // PNG signature
    if (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
    ) {
        return "image/png";
    }

    // WEBP signature
    if (
        buffer.length >= 12 &&
        buffer.toString("ascii", 0, 4) === "RIFF" &&
        buffer.toString("ascii", 8, 12) === "WEBP"
    ) {
        return "image/webp";
    }

    return null;
}

// ==========================================
// VALIDATE IMAGE FILE
// ==========================================

async function validateAvatarFile(
    file: File
): Promise<Buffer> {
    if (file.size === 0) {
        throw new ApiError(
            "Selected image is empty.",
            400
        );
    }

    if (file.size > MAX_AVATAR_SIZE) {
        throw new ApiError(
            "Image must be smaller than 2 MB.",
            400
        );
    }

    const mimeType =
        file.type.toLowerCase();

    if (!ALLOWED_TYPES.includes(mimeType)) {
        throw new ApiError(
            "Only JPG, PNG and WEBP images are allowed.",
            400
        );
    }

    const fileName =
        file.name.toLowerCase();

    if (
        !ALLOWED_EXTENSIONS.some(
            (extension) => fileName.endsWith(extension)
        )
    ) {
        throw new ApiError(
            "Invalid image file extension.",
            400
        );
    }

    const buffer = Buffer.from(
        await file.arrayBuffer()
    );

    const detectedType =
        detectImageType(buffer);

    if (!detectedType || detectedType !== mimeType) {
        throw new ApiError(
            "Image content does not match the selected file type.",
            400
        );
    }

    return buffer;
}

// ==========================================
// DELETE STORAGE FILE SAFELY
// ==========================================

async function deleteStorageFile(
    fileId: string
) {
    try {
        await serverStorage.deleteFile({
            bucketId: APPWRITE_EMPLOYEE_AVATARS_BUCKET_ID,
            fileId,
        });
    } catch (error) {
        // File may already have been removed.
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            Number((error as { code?: unknown }).code) === 404
        ) {
            return;
        }

        throw error;
    }
}

// ==========================================
// POST - UPLOAD / REPLACE AVATAR
// ==========================================

export async function POST(request: NextRequest) {
    let uploadedFileId: string | null = null;
    let settingsSaved = false;

    try {
        const { user, employee } =
            await verifyEmployee(request);

        // Validate bucket configuration.
        if (!APPWRITE_EMPLOYEE_AVATARS_BUCKET_ID) {
            throw new ApiError(
                "Avatar storage is not configured.",
                500
            );
        }

        let formData: FormData;

        try {
            formData = await request.formData();
        } catch {
            throw new ApiError(
                "Invalid upload request.",
                400
            );
        }

        const file = formData.get("avatar");

        if (!(file instanceof File)) {
            throw new ApiError(
                "Please select an image.",
                400
            );
        }

        const buffer =
            await validateAvatarFile(file);

        const previousAvatar =
            await getExistingAvatar(user.$id);

        // Upload new avatar.
        const uploadedFile =
            await serverStorage.createFile({
                bucketId: APPWRITE_EMPLOYEE_AVATARS_BUCKET_ID,
                fileId: ID.unique(),
                file: InputFile.fromBuffer(
                    buffer,
                    file.name
                ),
                permissions: [
                    Permission.read(Role.user(user.$id)),
                    Permission.update(Role.user(user.$id)),
                    Permission.delete(Role.user(user.$id)),
                ],
            });

        uploadedFileId = uploadedFile.$id;

        // Save new avatar reference.
        await saveAvatarSetting(
            user.$id,
            employee.$id,
            uploadedFile.$id
        );

        settingsSaved = true;

        // Delete old avatar only after the new reference is saved.
        if (
            previousAvatar?.settings_value &&
            previousAvatar.settings_value !== uploadedFile.$id
        ) {
            try {
                await deleteStorageFile(
                    previousAvatar.settings_value
                );
            } catch (error) {
                console.error(
                    "Previous avatar cleanup error:",
                    error
                );

                // New avatar is already saved.
                // Do not fail the successful upload.
            }
        }

        return NextResponse.json(
            {
                success: true,
                message: "Profile photo uploaded successfully.",
                avatarFileId: uploadedFile.$id,
            },
            { status: 200 }
        );
    } catch (error) {
        console.error(
            "Avatar upload error:",
            error
        );

        // Roll back uploaded file if settings were not saved.
        if (uploadedFileId && !settingsSaved) {
            try {
                await deleteStorageFile(uploadedFileId);
            } catch (cleanupError) {
                console.error(
                    "Avatar upload rollback error:",
                    cleanupError
                );
            }
        }

        const status =
            error instanceof ApiError
                ? error.status
                : 500;

        const message =
            error instanceof ApiError
                ? error.message
                : "Failed to upload profile photo.";

        return errorResponse(message, status);
    }
}

// ==========================================
// DELETE - REMOVE AVATAR
// ==========================================

export async function DELETE(request: NextRequest) {
    try {
        const { user } =
            await verifyEmployee(request);

        const existing =
            await getExistingAvatar(user.$id);

        if (!existing) {
            return NextResponse.json(
                {
                    success: true,
                    message: "No profile photo found.",
                },
                { status: 200 }
            );
        }

        // Remove the Settings reference first.
        // This prevents the profile from pointing to a deleted file.

        await serverTablesDB.deleteRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_SETTINGS_TABLE_ID,
            rowId: existing.$id,
        });

        // Then remove the actual Storage file.
        try {
            await deleteStorageFile(
                existing.settings_value
            );
        } catch (error) {
            console.error(
                "Avatar storage deletion error:",
                error
            );

            // The profile reference is already removed.
            // Storage cleanup failure does not restore the old reference.
        }

        return NextResponse.json(
            {
                success: true,
                message: "Profile photo removed successfully.",
            },
            { status: 200 }
        );
    } catch (error) {
        console.error(
            "Avatar deletion error:",
            error
        );

        const status =
            error instanceof ApiError
                ? error.status
                : 500;

        const message =
            error instanceof ApiError
                ? error.message
                : "Failed to remove profile photo.";

        return errorResponse(message, status);
    }
}
