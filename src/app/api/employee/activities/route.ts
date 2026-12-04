import { NextRequest, NextResponse } from "next/server";
import { Client, Account, Query, ID } from "node-appwrite";

import {
    serverTablesDB,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
    APPWRITE_ACTIVITIES_TABLE_ID,
    APPWRITE_CLIENTS_TABLE_ID,
} from "@/lib/appwrite-server";

// ==========================================
// TYPES
// ==========================================

type Row = {
    $id: string;
    $createdAt?: string;
    $updatedAt?: string;
    [key: string]: unknown;
};

type ActivityType =
    | "Call"
    | "Email"
    | "Meeting"
    | "Message"
    | "Task"
    | "Document";

type ActivityStatus = "Completed" | "Pending" | "Scheduled";

interface AuthenticatedAccess {
    userId: string;
    employeeName: string;
}

const LIMIT = 100;

const ALLOWED_TYPES: ActivityType[] = [
    "Call",
    "Email",
    "Meeting",
    "Message",
    "Task",
    "Document",
];

const ALLOWED_STATUSES: ActivityStatus[] = [
    "Completed",
    "Pending",
    "Scheduled",
];

// ==========================================
// AUTHENTICATION
// ==========================================

async function verifyUser(
    request: NextRequest
): Promise<AuthenticatedAccess> {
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

    const profile = profileResponse.rows?.[0] as Row | undefined;

    if (
        !profile ||
        profile.is_active !== true ||
        String(profile.role || "").toLowerCase() !== "employee"
    ) {
        throw new Error("EMPLOYEE_ACCESS_REQUIRED");
    }

    const employeeName =
        (typeof profile.name === "string" && profile.name.trim()) ||
        (typeof profile.full_name === "string" && profile.full_name.trim()) ||
        (typeof profile.employee_name === "string" &&
            profile.employee_name.trim()) ||
        authenticatedUser.name ||
        "Employee";

    return {
        userId: authenticatedUser.$id,
        employeeName,
    };
}

// ==========================================
// ERROR HANDLER
// ==========================================

function handleApiError(error: unknown, action: string) {
    console.error(`${action} ERROR:`, error);

    if (error instanceof Error) {
        const message = error.message.toLowerCase();

        if (
            error.message === "AUTHENTICATION_REQUIRED" ||
            message.includes("user_unauthorized") ||
            message.includes("general_unauthorized_scope") ||
            message.includes("user_invalid_token") ||
            message.includes("jwt") ||
            message.includes("token")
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
            message: `Unable to ${action.toLowerCase()}. Please try again.`,
        },
        { status: 500 }
    );
}

// ==========================================
// HELPERS
// ==========================================

function normalizeString(value: unknown): string {
    return typeof value === "string" ? value.trim() : "";
}

async function readRequestBody(
    request: NextRequest
): Promise<Record<string, unknown> | null> {
    try {
        const body: unknown = await request.json();

        if (
            !body ||
            typeof body !== "object" ||
            Array.isArray(body)
        ) {
            return null;
        }

        return body as Record<string, unknown>;
    } catch {
        return null;
    }
}

// Strict calendar date validation.
function isValidDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const [year, month, day] = value.split("-").map(Number);

    const date = new Date(Date.UTC(year, month - 1, day));

    return (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
    );
}

// ==========================================
// DATE CONVERSION
// ==========================================

function convertToDateTime(
    date: string,
    time: string
): string | null {
    if (!isValidDate(date)) return null;

    const timeMatch = time.match(
        /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i
    );

    if (!timeMatch) return null;

    let hours = Number(timeMatch[1]);
    const minutes = Number(timeMatch[2]);
    const meridiem = timeMatch[3].toUpperCase();

    if (
        hours < 1 ||
        hours > 12 ||
        minutes < 0 ||
        minutes > 59
    ) {
        return null;
    }

    if (meridiem === "PM" && hours !== 12) {
        hours += 12;
    }

    if (meridiem === "AM" && hours === 12) {
        hours = 0;
    }

    const hourString = String(hours).padStart(2, "0");
    const minuteString = String(minutes).padStart(2, "0");

    // India Standard Time
    const dateTime = new Date(
        `${date}T${hourString}:${minuteString}:00+05:30`
    );

    if (Number.isNaN(dateTime.getTime())) {
        return null;
    }

    return dateTime.toISOString();
}

// ==========================================
// ACTIVITY FORMATTING
// ==========================================

function formatActivity(row: Row) {
    const activityDate = normalizeString(row.activity_date);
    const dateTime = new Date(activityDate);

    const validDate =
        activityDate !== "" &&
        !Number.isNaN(dateTime.getTime());

    return {
        id: row.$id,
        title: normalizeString(row.title),
        description: normalizeString(row.description),
        type: row.activity_type,
        client: normalizeString(row.client_name),

        date: validDate
            ? new Intl.DateTimeFormat("en-CA", {
                timeZone: "Asia/Kolkata",
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
            }).format(dateTime)
            : "",

        time: validDate
            ? new Intl.DateTimeFormat("en-US", {
                timeZone: "Asia/Kolkata",
                hour: "2-digit",
                minute: "2-digit",
                hour12: true,
            }).format(dateTime)
            : "",

        status: row.status,
    };
}

// ==========================================
// CLIENT LOOKUP
// ==========================================

async function findEmployeeClient(
    clientName: string,
    userId: string
): Promise<Row | null> {
    if (!clientName) return null;

    const [createdByResponse, userIdResponse] = await Promise.all([
        serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_CLIENTS_TABLE_ID,
            queries: [
                Query.equal("created_by", userId),
                Query.limit(500),
            ],
        }),

        serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_CLIENTS_TABLE_ID,
            queries: [
                Query.equal("user_id", userId),
                Query.limit(500),
            ],
        }),
    ]);

    const clientsMap = new Map<string, Row>();

    for (const client of [
        ...(createdByResponse.rows as unknown as Row[]),
        ...(userIdResponse.rows as unknown as Row[]),
    ]) {
        clientsMap.set(client.$id, client);
    }

    const searchName = clientName.toLowerCase();

    return (
        Array.from(clientsMap.values()).find((client) => {
            const name = normalizeString(client.name).toLowerCase();
            const company = normalizeString(client.company).toLowerCase();

            return name === searchName || company === searchName;
        }) || null
    );
}

// ==========================================
// GET - FETCH EMPLOYEE ACTIVITIES
// ==========================================

export async function GET(request: NextRequest) {
    try {
        const access = await verifyUser(request);

        const response = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_ACTIVITIES_TABLE_ID,
            queries: [
                Query.equal("user_id", access.userId),
                Query.orderDesc("$createdAt"),
                Query.limit(LIMIT),
            ],
        });

        const activities = await Promise.all(
            response.rows.map(async (row) => {
                const activityRow = row as unknown as Row;

                let clientName = "";

                const clientId = normalizeString(activityRow.client_id);

                if (clientId) {
                    try {
                        const client = await serverTablesDB.getRow({
                            databaseId: APPWRITE_DATABASE_ID,
                            tableId: APPWRITE_CLIENTS_TABLE_ID,
                            rowId: clientId,
                        });

                        const clientRow = client as unknown as Row;

                        clientName =
                            normalizeString(clientRow.name) ||
                            normalizeString(clientRow.company);
                    } catch {
                        clientName = "";
                    }
                }

                return formatActivity({
                    ...activityRow,
                    client_name: clientName,
                });
            })
        );

        return NextResponse.json(
            {
                success: true,
                message: "Activities fetched successfully.",
                activities,
                total: response.total,
            },
            { status: 200 }
        );
    } catch (error) {
        return handleApiError(error, "Fetch Activities");
    }
}

// ==========================================
// POST - CREATE ACTIVITY
// ==========================================

export async function POST(request: NextRequest) {
    try {
        const access = await verifyUser(request);

        const body = await readRequestBody(request);

        if (!body) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid request body.",
                },
                { status: 400 }
            );
        }

        const title = normalizeString(body.title);
        const description = normalizeString(body.description);
        const type = normalizeString(body.type) as ActivityType;
        const clientName = normalizeString(body.client);
        const date = normalizeString(body.date);
        const time = normalizeString(body.time);
        const status = normalizeString(body.status) as ActivityStatus;

        if (!title || !type || !date || !time || !status) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Title, type, date, time and status are required.",
                },
                { status: 400 }
            );
        }

        if (!ALLOWED_TYPES.includes(type)) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid activity type.",
                },
                { status: 400 }
            );
        }

        if (!ALLOWED_STATUSES.includes(status)) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid activity status.",
                },
                { status: 400 }
            );
        }

        if (
            title.length > 255 ||
            description.length > 1000 ||
            clientName.length > 255
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "One or more fields exceed the allowed length.",
                },
                { status: 400 }
            );
        }

        const activityDate = convertToDateTime(date, time);

        if (!activityDate) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Please enter a valid activity date and time.",
                },
                { status: 400 }
            );
        }

        const client = await findEmployeeClient(
            clientName,
            access.userId
        );

        if (clientName && !client) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Client not found in your client list.",
                },
                { status: 400 }
            );
        }

        const newActivity = await serverTablesDB.createRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_ACTIVITIES_TABLE_ID,
            rowId: ID.unique(),
            data: {
                user_id: access.userId,
                client_id: client ? client.$id : "",
                activity_type: type,
                title,
                description,
                activity_date: activityDate,
                status,
                created_by: access.userId,
            },
        });

        return NextResponse.json(
            {
                success: true,
                message: "Activity created successfully.",
                activity: formatActivity({
                    ...(newActivity as unknown as Row),
                    client_name: clientName,
                }),
            },
            { status: 201 }
        );
    } catch (error) {
        return handleApiError(error, "Create Activity");
    }
}

// ==========================================
// PATCH - UPDATE ACTIVITY
// ==========================================

export async function PATCH(request: NextRequest) {
    try {
        const access = await verifyUser(request);

        const body = await readRequestBody(request);

        if (!body) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid request body.",
                },
                { status: 400 }
            );
        }

        const activityId = normalizeString(body.activityId);

        if (!activityId) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Activity ID is required.",
                },
                { status: 400 }
            );
        }

        let existingActivity: Row;

        try {
            existingActivity = await serverTablesDB.getRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_ACTIVITIES_TABLE_ID,
                rowId: activityId,
            }) as unknown as Row;
        } catch {
            return NextResponse.json(
                {
                    success: false,
                    message: "Activity not found.",
                },
                { status: 404 }
            );
        }

        if (existingActivity.user_id !== access.userId) {
            return NextResponse.json(
                {
                    success: false,
                    message: "You can only update your own activities.",
                },
                { status: 403 }
            );
        }

        const title = normalizeString(body.title);
        const description = normalizeString(body.description);
        const type = normalizeString(body.type) as ActivityType;
        const clientName = normalizeString(body.client);
        const date = normalizeString(body.date);
        const time = normalizeString(body.time);
        const status = normalizeString(body.status) as ActivityStatus;

        if (!title || !type || !date || !time || !status) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Title, type, date, time and status are required.",
                },
                { status: 400 }
            );
        }

        if (
            !ALLOWED_TYPES.includes(type) ||
            !ALLOWED_STATUSES.includes(status)
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid activity type or status.",
                },
                { status: 400 }
            );
        }

        if (
            title.length > 255 ||
            description.length > 1000 ||
            clientName.length > 255
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "One or more fields exceed the allowed length.",
                },
                { status: 400 }
            );
        }

        const activityDate = convertToDateTime(date, time);

        if (!activityDate) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Please enter a valid activity date and time.",
                },
                { status: 400 }
            );
        }

        const client = await findEmployeeClient(
            clientName,
            access.userId
        );

        if (clientName && !client) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Client not found in your client list.",
                },
                { status: 400 }
            );
        }

        const updatedActivity = await serverTablesDB.updateRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_ACTIVITIES_TABLE_ID,
            rowId: activityId,
            data: {
                client_id: client ? client.$id : "",
                activity_type: type,
                title,
                description,
                activity_date: activityDate,
                status,
            },
        });

        return NextResponse.json(
            {
                success: true,
                message: "Activity updated successfully.",
                activity: formatActivity({
                    ...(updatedActivity as unknown as Row),
                    client_name: clientName,
                }),
            },
            { status: 200 }
        );
    } catch (error) {
        return handleApiError(error, "Update Activity");
    }
}

// ==========================================
// DELETE - DELETE ACTIVITY
// ==========================================

export async function DELETE(request: NextRequest) {
    try {
        const access = await verifyUser(request);

        const body = await readRequestBody(request);

        if (!body) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid request body.",
                },
                { status: 400 }
            );
        }

        const activityId = normalizeString(body.activityId);

        if (!activityId) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Activity ID is required.",
                },
                { status: 400 }
            );
        }

        let existingActivity: Row;

        try {
            existingActivity = await serverTablesDB.getRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_ACTIVITIES_TABLE_ID,
                rowId: activityId,
            }) as unknown as Row;
        } catch {
            return NextResponse.json(
                {
                    success: false,
                    message: "Activity not found.",
                },
                { status: 404 }
            );
        }

        if (existingActivity.user_id !== access.userId) {
            return NextResponse.json(
                {
                    success: false,
                    message: "You can only delete your own activities.",
                },
                { status: 403 }
            );
        }

        await serverTablesDB.deleteRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_ACTIVITIES_TABLE_ID,
            rowId: activityId,
        });

        return NextResponse.json(
            {
                success: true,
                message: "Activity deleted successfully.",
            },
            { status: 200 }
        );
    } catch (error) {
        return handleApiError(error, "Delete Activity");
    }
}