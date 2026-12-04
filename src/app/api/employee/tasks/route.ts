import { NextRequest, NextResponse } from "next/server";
import { Client, Account, Query, ID } from "node-appwrite";

import {
    serverTablesDB,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
    APPWRITE_TASKS_TABLE_ID,
    APPWRITE_CLIENTS_TABLE_ID,
} from "@/lib/appwrite-server";

// ==========================================
// TYPES
// ==========================================

type TaskPriority = "Low" | "Medium" | "High";
type TaskStatus = "Pending" | "In Progress" | "Completed";

type AppwriteRow = {
    $id: string;
    $createdAt?: string;
    $updatedAt?: string;
    [key: string]: unknown;
};

type RequestBody = Record<string, unknown>;

interface AuthenticatedAccess {
    userId: string;
    employeeName: string;
}

const ALLOWED_PRIORITIES: TaskPriority[] = [
    "Low",
    "Medium",
    "High",
];

const ALLOWED_STATUSES: TaskStatus[] = [
    "Pending",
    "In Progress",
    "Completed",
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

    const profile = profileResponse.rows[0] as unknown as
        | AppwriteRow
        | undefined;

    if (
        !profile ||
        profile.is_active !== true ||
        String(profile.role).toLowerCase() !== "employee"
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

function isValidDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
}

function convertToDateTime(date: string): string | null {
    if (!isValidDate(date)) {
        return null;
    }

    return new Date(`${date}T00:00:00+05:30`).toISOString();
}

function formatTask(
    row: AppwriteRow,
    clientName = ""
) {
    let formattedDate = "";

    if (row.due_date) {
        const date = new Date(String(row.due_date));

        if (!Number.isNaN(date.getTime())) {
            formattedDate = new Intl.DateTimeFormat("en-CA", {
                timeZone: "Asia/Kolkata",
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
            }).format(date);
        }
    }

    return {
        id: row.$id,
        title: row.title || "",
        description: row.description || "",
        client: clientName,
        clientId: row.client_id || "",
        dueDate: formattedDate,
        priority: row.priority || "Medium",
        status: row.status || "Pending",
        isAssignedByAdmin: row.created_by !== row.user_id,
    };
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

async function readRequestBody(
    request: NextRequest
): Promise<RequestBody | null> {
    try {
        const body: unknown = await request.json();

        if (
            typeof body !== "object" ||
            body === null ||
            Array.isArray(body)
        ) {
            return null;
        }

        return body as RequestBody;
    } catch {
        return null;
    }
}

function isNotFoundError(error: unknown): boolean {
    if (
        typeof error === "object" &&
        error !== null &&
        "code" in error
    ) {
        return Number(
            (error as { code: unknown }).code
        ) === 404;
    }

    return false;
}

async function getTask(
    taskId: string
): Promise<AppwriteRow | null> {
    try {
        const task = await serverTablesDB.getRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_TASKS_TABLE_ID,
            rowId: taskId,
        });

        return task as unknown as AppwriteRow;
    } catch (error) {
        if (isNotFoundError(error)) {
            return null;
        }

        throw error;
    }
}

// ==========================================
// CLIENT LOOKUP
// ==========================================

async function findEmployeeClient(
    clientName: string,
    userId: string
): Promise<AppwriteRow | null> {
    if (!clientName) {
        return null;
    }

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

    const clientRows = [
        ...createdByResponse.rows,
        ...userIdResponse.rows,
    ] as unknown as AppwriteRow[];

    const clients = [
        ...new Map(
            clientRows.map((client) => [
                client.$id,
                client,
            ])
        ).values(),
    ];

    const searchName = clientName.toLowerCase();

    return (
        clients.find((client) => {
            const name = normalizeString(client.name).toLowerCase();
            const company = normalizeString(client.company).toLowerCase();

            return name === searchName || company === searchName;
        }) || null
    );
}

// ==========================================
// GET - FETCH EMPLOYEE TASKS
// ==========================================

export async function GET(request: NextRequest) {
    try {
        const access = await verifyUser(request);

        const response = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_TASKS_TABLE_ID,
            queries: [
                Query.equal("user_id", access.userId),
                Query.orderDesc("$createdAt"),
                Query.limit(100),
            ],
        });

        const taskRows = response.rows as unknown as AppwriteRow[];

        const tasks = await Promise.all(
            taskRows.map(async (row) => {
                let clientName = "";

                if (row.client_id) {
                    try {
                        const client = await serverTablesDB.getRow({
                            databaseId: APPWRITE_DATABASE_ID,
                            tableId: APPWRITE_CLIENTS_TABLE_ID,
                            rowId: String(row.client_id),
                        }) as unknown as AppwriteRow;

                        clientName =
                            normalizeString(client.name) ||
                            normalizeString(client.company);
                    } catch {
                        clientName = "";
                    }
                }

                return formatTask(row, clientName);
            })
        );

        return NextResponse.json(
            {
                success: true,
                message: "Tasks fetched successfully.",
                tasks,
                total: response.total,
            },
            { status: 200 }
        );
    } catch (error) {
        return handleApiError(error, "Fetch Tasks");
    }
}

// ==========================================
// POST - CREATE EMPLOYEE TASK
// ==========================================

export async function POST(request: NextRequest) {
    try {
        const access = await verifyUser(request);

        const body = await readRequestBody(request);

        if (!body) {
            return errorResponse("Invalid request body.", 400);
        }

        const title = normalizeString(body.title);
        const description = normalizeString(body.description);
        const clientName = normalizeString(body.client);
        const dueDate = normalizeString(body.dueDate);
        const priority = normalizeString(body.priority) as TaskPriority;
        const status = normalizeString(body.status) as TaskStatus;

        if (!title || !dueDate || !priority || !status) {
            return errorResponse(
                "Title, due date, priority and status are required.",
                400
            );
        }

        if (
            !ALLOWED_PRIORITIES.includes(priority) ||
            !ALLOWED_STATUSES.includes(status)
        ) {
            return errorResponse(
                "Invalid task priority or status.",
                400
            );
        }

        if (title.length > 255 || description.length > 1000) {
            return errorResponse(
                "One or more fields exceed the allowed length.",
                400
            );
        }

        const taskDate = convertToDateTime(dueDate);

        if (!taskDate) {
            return errorResponse(
                "Please enter a valid due date.",
                400
            );
        }

        const client = await findEmployeeClient(
            clientName,
            access.userId
        );

        if (clientName && !client) {
            return errorResponse(
                "Client not found in your client list.",
                400
            );
        }

        const newTask = await serverTablesDB.createRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_TASKS_TABLE_ID,
            rowId: ID.unique(),
            data: {
                user_id: access.userId,
                client_id: client ? client.$id : "",
                title,
                description,
                due_date: taskDate,
                priority,
                status,

                // Employee-created task.
                created_by: access.userId,
            },
        });

        return NextResponse.json(
            {
                success: true,
                message: "Task created successfully.",
                task: formatTask(
                    newTask as unknown as AppwriteRow,
                    clientName
                ),
            },
            { status: 201 }
        );
    } catch (error) {
        return handleApiError(error, "Create Task");
    }
}

// ==========================================
// PATCH - UPDATE EMPLOYEE / ADMIN ASSIGNED TASK
// ==========================================

export async function PATCH(request: NextRequest) {
    try {
        const access = await verifyUser(request);

        const body = await readRequestBody(request);

        if (!body) {
            return errorResponse("Invalid request body.", 400);
        }

        const taskId = normalizeString(body.taskId);

        if (!taskId) {
            return errorResponse(
                "Task ID is required.",
                400
            );
        }

        const existingTask = await getTask(taskId);

        if (!existingTask) {
            return errorResponse(
                "Task not found.",
                404
            );
        }

        // Employee can update only tasks assigned to them.
        if (existingTask.user_id !== access.userId) {
            return errorResponse(
                "You can only update tasks assigned to you.",
                403
            );
        }

        // Build update data using only allowed fields.
        // user_id and created_by are never accepted from the request.
        const updateData: Record<string, unknown> = {};

        // TITLE
        if (body.title !== undefined) {
            const title = normalizeString(body.title);

            if (!title || title.length > 255) {
                return errorResponse(
                    "Please enter a valid task title.",
                    400
                );
            }

            updateData.title = title;
        }

        // DESCRIPTION
        if (body.description !== undefined) {
            const description = normalizeString(body.description);

            if (description.length > 1000) {
                return errorResponse(
                    "Description is too long.",
                    400
                );
            }

            updateData.description = description;
        }

        // STATUS
        if (body.status !== undefined) {
            const status = normalizeString(body.status) as TaskStatus;

            if (!ALLOWED_STATUSES.includes(status)) {
                return errorResponse(
                    "Invalid task status.",
                    400
                );
            }

            updateData.status = status;
        }

        // PRIORITY
        if (body.priority !== undefined) {
            const priority = normalizeString(body.priority) as TaskPriority;

            if (!ALLOWED_PRIORITIES.includes(priority)) {
                return errorResponse(
                    "Invalid task priority.",
                    400
                );
            }

            updateData.priority = priority;
        }

        // DUE DATE
        if (body.dueDate !== undefined) {
            const dueDate = normalizeString(body.dueDate);
            const taskDate = convertToDateTime(dueDate);

            if (!taskDate) {
                return errorResponse(
                    "Please enter a valid due date.",
                    400
                );
            }

            updateData.due_date = taskDate;
        }

        // CLIENT
        if (body.client !== undefined) {
            const clientName = normalizeString(body.client);

            const client = await findEmployeeClient(
                clientName,
                access.userId
            );

            if (clientName && !client) {
                return errorResponse(
                    "Client not found in your client list.",
                    400
                );
            }

            updateData.client_id = client ? client.$id : "";
        }

        if (Object.keys(updateData).length === 0) {
            return errorResponse(
                "No changes provided.",
                400
            );
        }

        const updatedTask = await serverTablesDB.updateRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_TASKS_TABLE_ID,
            rowId: taskId,
            data: updateData,
        });

        const updatedTaskRow = updatedTask as unknown as AppwriteRow;

        let clientName = "";

        const finalClientId =
            updatedTaskRow.client_id ?? existingTask.client_id;

        if (finalClientId) {
            try {
                const client = await serverTablesDB.getRow({
                    databaseId: APPWRITE_DATABASE_ID,
                    tableId: APPWRITE_CLIENTS_TABLE_ID,
                    rowId: String(finalClientId),
                }) as unknown as AppwriteRow;

                clientName =
                    normalizeString(client.name) ||
                    normalizeString(client.company);
            } catch {
                clientName = "";
            }
        }

        return NextResponse.json(
            {
                success: true,
                message: "Task updated successfully.",
                task: formatTask(updatedTaskRow, clientName),
            },
            { status: 200 }
        );
    } catch (error) {
        return handleApiError(error, "Update Task");
    }
}

// ==========================================
// DELETE - DELETE EMPLOYEE-CREATED TASKS ONLY
// ==========================================

export async function DELETE(request: NextRequest) {
    try {
        const access = await verifyUser(request);

        const body = await readRequestBody(request);

        if (!body) {
            return errorResponse("Invalid request body.", 400);
        }

        const taskId = normalizeString(body.taskId);

        if (!taskId) {
            return errorResponse(
                "Task ID is required.",
                400
            );
        }

        const existingTask = await getTask(taskId);

        if (!existingTask) {
            return errorResponse(
                "Task not found.",
                404
            );
        }

        if (existingTask.user_id !== access.userId) {
            return errorResponse(
                "You can only delete tasks assigned to you.",
                403
            );
        }

        // Admin-assigned tasks cannot be deleted by employees.
        if (existingTask.created_by !== access.userId) {
            return errorResponse(
                "Admin-assigned tasks cannot be deleted.",
                403
            );
        }

        await serverTablesDB.deleteRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_TASKS_TABLE_ID,
            rowId: taskId,
        });

        return NextResponse.json(
            {
                success: true,
                message: "Task deleted successfully.",
            },
            { status: 200 }
        );
    } catch (error) {
        return handleApiError(error, "Delete Task");
    }
}