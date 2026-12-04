import { NextRequest, NextResponse } from "next/server";
import { Account, Client, ID, Query } from "node-appwrite";

import {
    serverTablesDB,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
    APPWRITE_ACTIVITIES_TABLE_ID,
} from "@/lib/appwrite-server";

// ==========================================
// TABLE CONFIGURATION
// ==========================================

const CLIENTS_TABLE_ID = "clients";

// ==========================================
// TYPES
// ==========================================

type ActivityRow = {
    $id: string;
    $createdAt: string;
    $updatedAt: string;
    user_id?: string;
    client_id?: string;
    activity_type?: string;
    title?: string;
    description?: string;
    activity_date?: string;
    status?: string;
    created_by?: string;
};

type EmployeeRow = {
    $id: string;
    user_id?: string;
    full_name?: string;
    name?: string;
    username?: string;
    role?: string;
    is_active?: boolean;
};

type ClientRow = {
    $id: string;
    created_by?: string;
    user_id?: string;
    company?: string;
    name?: string;
};

type UserAccess = {
    user: {
        $id: string;
    };
    profile: {
        $id: string;
        user_id?: string;
        role?: string;
        is_active?: boolean;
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

function handleApiError(
    error: unknown,
    action: string
) {
    console.error(`${action} activities error:`, error);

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
            "Requested record was not found.",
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
        `Failed to ${action.toLowerCase()} activities. Please try again.`,
        500
    );
}

// ==========================================
// VERIFY AUTHENTICATED USER
// ==========================================

async function verifyUser(
    request: NextRequest
): Promise<UserAccess> {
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
            "Authentication required.",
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
        const jwtClient = new Client()
            .setEndpoint(endpoint)
            .setProject(projectId)
            .setJWT(jwt);

        const account = new Account(jwtClient);

        const user = await account.get();

        const employeeResponse =
            await serverTablesDB.listRows(
                APPWRITE_DATABASE_ID,
                APPWRITE_EMPLOYEES_TABLE_ID,
                [
                    Query.equal("user_id", user.$id),
                    Query.limit(1),
                ]
            );

        const profile = employeeResponse.rows?.[0];

        if (!profile) {
            throw new ApiError(
                "Employee profile not found.",
                403
            );
        }

        if (profile.is_active !== true) {
            throw new ApiError(
                "Your account is inactive.",
                403
            );
        }

        const role = String(profile.role || "").toLowerCase();

        if (
            role !== "admin" &&
            role !== "employee"
        ) {
            throw new ApiError(
                "You do not have permission to access this resource.",
                403
            );
        }

        return {
            user: {
                $id: user.$id,
            },
            profile: {
                $id: profile.$id,
                user_id: profile.user_id,
                role,
                is_active: profile.is_active,
            },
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
                "Invalid request body.",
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
// DATE VALIDATION
// ==========================================

function parseActivityDate(
    value: unknown
): Date | null {
    if (
        typeof value !== "string" ||
        !value.trim()
    ) {
        return null;
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return date;
}

// ==========================================
// DATE FORMAT - INDIA TIMEZONE
// ==========================================

function getIndiaDate(dateString?: string) {
    if (!dateString) return "";

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(date);

    const year = parts.find(
        (part) => part.type === "year"
    )?.value;

    const month = parts.find(
        (part) => part.type === "month"
    )?.value;

    const day = parts.find(
        (part) => part.type === "day"
    )?.value;

    return `${year}-${month}-${day}`;
}

function getIndiaTime(dateString?: string) {
    if (!dateString) return "";

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return date.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Kolkata",
    });
}

// ==========================================
// GET – ADMIN VIEW ALL EMPLOYEE ACTIVITIES
// ==========================================

export async function GET(request: NextRequest) {
    try {
        const auth = await verifyUser(request);

        const { profile } = auth;

        // Only Admin can view all activities.

        if (profile.role !== "admin") {
            throw new ApiError(
                "Only admins can view all activities.",
                403
            );
        }

        // Fetch activities, clients and employees.

        const [
            activitiesResponse,
            clientsResponse,
            employeesResponse,
        ] = await Promise.all([
            serverTablesDB.listRows(
                APPWRITE_DATABASE_ID,
                APPWRITE_ACTIVITIES_TABLE_ID,
                [
                    Query.limit(500),
                    Query.orderDesc("$createdAt"),
                ]
            ),

            serverTablesDB.listRows(
                APPWRITE_DATABASE_ID,
                CLIENTS_TABLE_ID,
                [
                    Query.limit(500),
                ]
            ),

            serverTablesDB.listRows(
                APPWRITE_DATABASE_ID,
                APPWRITE_EMPLOYEES_TABLE_ID,
                [
                    Query.limit(500),
                ]
            ),
        ]);

        const activities =
            activitiesResponse.rows as unknown as ActivityRow[];

        const clients =
            clientsResponse.rows as unknown as ClientRow[];

        const employees =
            employeesResponse.rows as unknown as EmployeeRow[];

        // ==========================================
        // CREATE LOOKUP MAPS
        // ==========================================

        const employeeMap = new Map<string, EmployeeRow>();

        employees.forEach((employee) => {
            employeeMap.set(employee.$id, employee);

            if (employee.user_id) {
                employeeMap.set(
                    employee.user_id,
                    employee
                );
            }
        });

        const clientMap = new Map<string, ClientRow>();

        clients.forEach((client) => {
            clientMap.set(client.$id, client);
        });

        // ==========================================
        // MAP ACTIVITIES WITH EMPLOYEE AND CLIENT
        // ==========================================

        const formattedActivities = activities.map(
            (activity) => {
                const employee =
                    (activity.created_by
                        ? employeeMap.get(activity.created_by)
                        : undefined) ||
                    (activity.user_id
                        ? employeeMap.get(activity.user_id)
                        : undefined);

                const client = activity.client_id
                    ? clientMap.get(activity.client_id)
                    : undefined;

                return {
                    id: activity.$id,

                    title: activity.title || "",

                    description:
                        activity.description || "",

                    type:
                        activity.activity_type || "Task",

                    employee:
                        employee?.full_name ||
                        employee?.name ||
                        employee?.username ||
                        "Unknown Employee",

                    employee_id:
                        employee?.$id || "",

                    user_id:
                        activity.user_id || "",

                    client:
                        client?.company ||
                        client?.name ||
                        "Unknown Client",

                    client_id:
                        activity.client_id || "",

                    date: getIndiaDate(
                        activity.activity_date
                    ),

                    time: getIndiaTime(
                        activity.activity_date
                    ),

                    status:
                        activity.status || "Pending",

                    created_by:
                        activity.created_by || "",

                    created_at:
                        activity.$createdAt,

                    updated_at:
                        activity.$updatedAt,
                };
            }
        );

        // Latest created activities first.

        formattedActivities.sort(
            (a, b) =>
                new Date(b.created_at).getTime() -
                new Date(a.created_at).getTime()
        );

        return NextResponse.json(
            {
                success: true,
                activities: formattedActivities,
                total: formattedActivities.length,
            },
            { status: 200 }
        );

    } catch (error) {
        return handleApiError(error, "Fetch");
    }
}

// ==========================================
// POST – EMPLOYEE CREATE ACTIVITY
// ==========================================

export async function POST(request: NextRequest) {
    try {
        const auth = await verifyUser(request);

        const { user, profile } = auth;

        // Only Employees can create activities.

        if (profile.role !== "employee") {
            throw new ApiError(
                "Only employees can create activities.",
                403
            );
        }

        const body = await readRequestBody(request);

        const {
            client_id,
            activity_type,
            type,
            title,
            description,
            activity_date,
            status,
        } = body;

        const finalType = activity_type || type;

        // ==========================================
        // VALIDATION
        // ==========================================

        const allowedTypes = [
            "Call",
            "Email",
            "Meeting",
            "Task",
            "Message",
            "Document",
        ];

        const allowedStatuses = [
            "Completed",
            "Pending",
            "Scheduled",
        ];

        if (
            typeof title !== "string" ||
            !title.trim()
        ) {
            throw new ApiError(
                "Activity title is required.",
                400
            );
        }

        const cleanTitle = title.trim();

        if (cleanTitle.length > 255) {
            throw new ApiError(
                "Activity title cannot exceed 255 characters.",
                400
            );
        }

        if (
            typeof finalType !== "string" ||
            !allowedTypes.includes(finalType)
        ) {
            throw new ApiError(
                "Invalid activity type.",
                400
            );
        }

        if (
            typeof status !== "string" ||
            !allowedStatuses.includes(status)
        ) {
            throw new ApiError(
                "Invalid activity status.",
                400
            );
        }

        if (
            description !== undefined &&
            description !== null &&
            typeof description !== "string"
        ) {
            throw new ApiError(
                "Invalid activity description.",
                400
            );
        }

        const cleanDescription =
            typeof description === "string"
                ? description.trim()
                : "";

        if (cleanDescription.length > 1000) {
            throw new ApiError(
                "Description cannot exceed 1000 characters.",
                400
            );
        }

        const activityDate =
            parseActivityDate(activity_date);

        if (!activityDate) {
            throw new ApiError(
                "Valid activity date is required.",
                400
            );
        }

        if (
            typeof client_id !== "string" ||
            !client_id.trim()
        ) {
            throw new ApiError(
                "Please select a client.",
                400
            );
        }

        // ==========================================
        // VERIFY CLIENT OWNERSHIP
        // ==========================================

        let clientRow: ClientRow;

        try {
            clientRow = await serverTablesDB.getRow(
                APPWRITE_DATABASE_ID,
                CLIENTS_TABLE_ID,
                client_id.trim()
            ) as unknown as ClientRow;

        } catch (error) {
            const appwriteError = error as {
                code?: number;
            };

            if (appwriteError.code === 404) {
                throw new ApiError(
                    "Client not found.",
                    404
                );
            }

            throw error;
        }

        // Client records currently use the Appwrite User ID
        // for created_by and user_id. The profile ID comparison
        // is retained for compatibility with older records.

        const isOwnClient =
            clientRow.created_by === profile.$id ||
            clientRow.created_by === user.$id ||
            clientRow.user_id === user.$id;

        if (!isOwnClient) {
            throw new ApiError(
                "You can only create activities for your own clients.",
                403
            );
        }

        // ==========================================
        // CREATE ACTIVITY
        // ==========================================

        const activity = await serverTablesDB.createRow(
            APPWRITE_DATABASE_ID,
            APPWRITE_ACTIVITIES_TABLE_ID,
            ID.unique(),
            {
                user_id: user.$id,

                client_id: clientRow.$id,

                activity_type: finalType,

                title: cleanTitle,

                description: cleanDescription,

                activity_date: activityDate.toISOString(),

                status,

                // Employee profile ID.
                created_by: profile.$id,
            }
        );

        return NextResponse.json(
            {
                success: true,

                message:
                    "Activity created successfully.",

                activity,
            },
            { status: 201 }
        );

    } catch (error) {
        return handleApiError(error, "Create");
    }
}