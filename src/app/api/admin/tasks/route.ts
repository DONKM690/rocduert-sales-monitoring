import { NextRequest, NextResponse } from "next/server";
import { Account, Client, ID, Query } from "node-appwrite";

import {
    serverTablesDB,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
    APPWRITE_TASKS_TABLE_ID,
} from "@/lib/appwrite-server";

// ==========================================
// TABLE CONFIGURATION
// ==========================================

const CLIENTS_TABLE_ID = "clients";

// ==========================================
// TYPES
// ==========================================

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
    company?: string;
    name?: string;
};

type TaskRow = {
    $id: string;
    $createdAt: string;
    $updatedAt: string;
    user_id?: string;
    client_id?: string;
    title?: string;
    description?: string;
    due_date?: string;
    priority?: string;
    status?: string;
    created_by?: string;
};

// ==========================================
// CONSTANTS
// ==========================================

const ALLOWED_PRIORITIES = ["Low", "Medium", "High"];

const ALLOWED_STATUSES = [
    "Pending",
    "In Progress",
    "Completed",
];

// ==========================================
// CUSTOM API ERROR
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
// COMMON HELPERS
// ==========================================

async function readRequestBody(request: NextRequest) {
    try {
        const body: unknown = await request.json();

        if (
            !body ||
            typeof body !== "object" ||
            Array.isArray(body)
        ) {
            throw new ApiError("Invalid request body.", 400);
        }

        return body as Record<string, unknown>;
    } catch (error) {
        if (error instanceof ApiError) {
            throw error;
        }

        throw new ApiError("Invalid JSON request body.", 400);
    }
}

function isValidDate(value: unknown): value is string {
    if (typeof value !== "string" || !value.trim()) {
        return false;
    }

    const trimmedValue = value.trim();

    // Strict validation for YYYY-MM-DD dates.
    const dateOnlyMatch = trimmedValue.match(
        /^(\d{4})-(\d{2})-(\d{2})$/
    );

    if (dateOnlyMatch) {
        const year = Number(dateOnlyMatch[1]);
        const month = Number(dateOnlyMatch[2]);
        const day = Number(dateOnlyMatch[3]);

        const date = new Date(Date.UTC(year, month - 1, day));

        return (
            date.getUTCFullYear() === year &&
            date.getUTCMonth() === month - 1 &&
            date.getUTCDate() === day
        );
    }

    return !Number.isNaN(new Date(trimmedValue).getTime());
}

function getDateISO(value: string): string {
    return new Date(value).toISOString();
}

function getErrorStatus(error: unknown): number {
    if (error instanceof ApiError) {
        return error.status;
    }

    const appwriteError = error as { code?: number };

    if (appwriteError.code === 404) {
        return 404;
    }

    return 500;
}

function handleError(error: unknown, action: string) {
    console.error(`ADMIN TASK ${action} ERROR:`, error);

    if (error instanceof ApiError) {
        return NextResponse.json(
            {
                success: false,
                message: error.message,
            },
            { status: error.status }
        );
    }

    const status = getErrorStatus(error);

    if (status === 404) {
        return NextResponse.json(
            {
                success: false,
                message: "The requested task or record was not found.",
            },
            { status: 404 }
        );
    }

    return NextResponse.json(
        {
            success: false,
            message: `Failed to ${action.toLowerCase()} task.`,
        },
        { status: 500 }
    );
}

// ==========================================
// AUTHENTICATION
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
        throw new ApiError(
            "Server authentication configuration error.",
            500
        );
    }

    try {
        const jwtClient = new Client()
            .setEndpoint(endpoint)
            .setProject(projectId)
            .setJWT(jwt);

        const user = await new Account(jwtClient).get();

        const response = await serverTablesDB.listRows(
            APPWRITE_DATABASE_ID,
            APPWRITE_EMPLOYEES_TABLE_ID,
            [
                Query.equal("user_id", user.$id),
                Query.limit(1),
            ]
        );

        const profile = response.rows?.[0];

        if (!profile) {
            throw new ApiError("Admin profile not found.", 403);
        }

        if (profile.is_active !== true) {
            throw new ApiError("Your account is inactive.", 403);
        }

        if (String(profile.role).toLowerCase() !== "admin") {
            throw new ApiError(
                "Only admins can manage all tasks.",
                403
            );
        }

        return { user, profile };
    } catch (error) {
        if (error instanceof ApiError) {
            throw error;
        }

        const appwriteError = error as { code?: number };

        if (
            appwriteError.code === 401 ||
            appwriteError.code === 403
        ) {
            throw new ApiError(
                "Invalid or expired authentication token.",
                401
            );
        }

        throw error;
    }
}

// ==========================================
// VERIFY ACTIVE EMPLOYEE
// ==========================================

async function getActiveEmployee(userId: string) {
    if (!userId || typeof userId !== "string") {
        throw new ApiError("Please select an employee.", 400);
    }

    const employeeResponse = await serverTablesDB.listRows(
        APPWRITE_DATABASE_ID,
        APPWRITE_EMPLOYEES_TABLE_ID,
        [
            Query.equal("user_id", userId),
            Query.limit(1),
        ]
    );

    const employee = employeeResponse.rows?.[0];

    if (
        !employee ||
        employee.is_active !== true ||
        String(employee.role).toLowerCase() !== "employee"
    ) {
        throw new ApiError(
            "Selected employee is invalid or inactive.",
            400
        );
    }

    return employee;
}

// ==========================================
// VERIFY CLIENT
// ==========================================

async function verifyClient(clientId: string) {
    if (!clientId || typeof clientId !== "string") {
        throw new ApiError("Invalid client selection.", 400);
    }

    try {
        return await serverTablesDB.getRow(
            APPWRITE_DATABASE_ID,
            CLIENTS_TABLE_ID,
            clientId
        );
    } catch (error) {
        const appwriteError = error as { code?: number };

        if (appwriteError.code === 404) {
            throw new ApiError("Selected client was not found.", 404);
        }

        throw error;
    }
}

// ==========================================
// GET – ALL TASKS AND EMPLOYEES
// ==========================================

export async function GET(request: NextRequest) {
    try {
        await verifyAdmin(request);

        const [
            tasksResponse,
            employeesResponse,
            clientsResponse,
        ] = await Promise.all([
            serverTablesDB.listRows(
                APPWRITE_DATABASE_ID,
                APPWRITE_TASKS_TABLE_ID,
                [Query.limit(500)]
            ),

            serverTablesDB.listRows(
                APPWRITE_DATABASE_ID,
                APPWRITE_EMPLOYEES_TABLE_ID,
                [Query.limit(500)]
            ),

            serverTablesDB.listRows(
                APPWRITE_DATABASE_ID,
                CLIENTS_TABLE_ID,
                [Query.limit(500)]
            ),
        ]);

        const tasks = tasksResponse.rows as unknown as TaskRow[];
        const employees = employeesResponse.rows as unknown as EmployeeRow[];
        const clients = clientsResponse.rows as unknown as ClientRow[];

        // Maps improve lookup performance.
        const employeeByUserId = new Map(
            employees
                .filter((employee) => employee.user_id)
                .map((employee) => [
                    employee.user_id as string,
                    employee,
                ])
        );

        const employeeByCreatorId = new Map<string, EmployeeRow>();

        employees.forEach((employee) => {
            employeeByCreatorId.set(employee.$id, employee);

            if (employee.user_id) {
                employeeByCreatorId.set(
                    employee.user_id,
                    employee
                );
            }
        });

        const clientMap = new Map(
            clients.map((client) => [
                client.$id,
                client,
            ])
        );

        const formattedTasks = tasks.map((task) => {
            const employee = employeeByUserId.get(
                String(task.user_id || "")
            );

            const creator = employeeByCreatorId.get(
                String(task.created_by || "")
            );

            const client = clientMap.get(
                String(task.client_id || "")
            );

            return {
                id: task.$id,
                title: task.title || "",
                description: task.description || "",
                employee:
                    employee?.full_name ||
                    employee?.name ||
                    employee?.username ||
                    "Unknown Employee",
                employee_id: employee?.$id || "",
                user_id: task.user_id || "",
                client:
                    client?.company ||
                    client?.name ||
                    "No Client",
                client_id: task.client_id || "",
                dueDate: task.due_date || "",
                priority: task.priority || "Medium",
                status: task.status || "Pending",
                created_by: task.created_by || "",
                created_by_name:
                    creator?.full_name ||
                    creator?.name ||
                    creator?.username ||
                    "Unknown",
                created_at: task.$createdAt,
                updated_at: task.$updatedAt,
            };
        });

        formattedTasks.sort(
            (a, b) =>
                new Date(b.created_at).getTime() -
                new Date(a.created_at).getTime()
        );

        const activeEmployees = employees
            .filter(
                (employee) =>
                    employee.is_active === true &&
                    String(employee.role).toLowerCase() === "employee"
            )
            .map((employee) => ({
                id: employee.$id,
                user_id: employee.user_id || "",
                name:
                    employee.full_name ||
                    employee.name ||
                    employee.username ||
                    "Employee",
            }));

        return NextResponse.json(
            {
                success: true,
                tasks: formattedTasks,
                employees: activeEmployees,
                total: formattedTasks.length,
            },
            { status: 200 }
        );
    } catch (error) {
        return handleError(error, "FETCH");
    }
}

// ==========================================
// POST – ADMIN CREATE AND ASSIGN TASK
// ==========================================

export async function POST(request: NextRequest) {
    try {
        const auth = await verifyAdmin(request);

        const { profile } = auth;
        const body = await readRequestBody(request);

        const {
            user_id,
            client_id,
            title,
            description,
            due_date,
            priority,
            status,
        } = body;

        // ======================================
        // VALIDATE EMPLOYEE
        // ======================================

        if (typeof user_id !== "string" || !user_id.trim()) {
            throw new ApiError("Please select an employee.", 400);
        }

        const assignedUserId = user_id.trim();

        await getActiveEmployee(assignedUserId);

        // ======================================
        // VALIDATE TITLE
        // ======================================

        if (
            typeof title !== "string" ||
            !title.trim()
        ) {
            throw new ApiError("Task title is required.", 400);
        }

        if (title.trim().length > 255) {
            throw new ApiError("Task title is too long.", 400);
        }

        // ======================================
        // VALIDATE DESCRIPTION
        // ======================================

        if (
            description !== undefined &&
            description !== null &&
            typeof description !== "string"
        ) {
            throw new ApiError("Invalid task description.", 400);
        }

        if (
            typeof description === "string" &&
            description.length > 1000
        ) {
            throw new ApiError("Description is too long.", 400);
        }

        // ======================================
        // VALIDATE DUE DATE
        // ======================================

        if (!isValidDate(due_date)) {
            throw new ApiError("A valid due date is required.", 400);
        }

        // ======================================
        // VALIDATE PRIORITY
        // ======================================

        if (
            typeof priority !== "string" ||
            !ALLOWED_PRIORITIES.includes(priority)
        ) {
            throw new ApiError("Invalid task priority.", 400);
        }

        // ======================================
        // VALIDATE STATUS
        // ======================================

        if (
            typeof status !== "string" ||
            !ALLOWED_STATUSES.includes(status)
        ) {
            throw new ApiError("Invalid task status.", 400);
        }

        // ======================================
        // VERIFY OPTIONAL CLIENT
        // ======================================

        let verifiedClientId = "";

        if (client_id !== undefined && client_id !== null && client_id !== "") {
            if (typeof client_id !== "string") {
                throw new ApiError("Invalid client selection.", 400);
            }

            await verifyClient(client_id);
            verifiedClientId = client_id;
        }

        // ======================================
        // CREATE TASK
        // ======================================

        const task = await serverTablesDB.createRow(
            APPWRITE_DATABASE_ID,
            APPWRITE_TASKS_TABLE_ID,
            ID.unique(),
            {
                user_id: assignedUserId,
                client_id: verifiedClientId,
                title: title.trim(),
                description:
                    typeof description === "string"
                        ? description.trim()
                        : "",
                due_date: getDateISO(due_date),
                priority,
                status,
                // Keep Admin profile ID as creator.
                created_by: profile.$id,
            }
        );

        return NextResponse.json(
            {
                success: true,
                message: "Task assigned successfully.",
                task,
            },
            { status: 201 }
        );
    } catch (error) {
        return handleError(error, "CREATE");
    }
}

// ==========================================
// PATCH – ADMIN UPDATE TASK
// ==========================================

export async function PATCH(request: NextRequest) {
    try {
        await verifyAdmin(request);

        const body = await readRequestBody(request);

        const {
            id,
            user_id,
            client_id,
            title,
            description,
            due_date,
            priority,
            status,
        } = body;

        if (
            typeof id !== "string" ||
            !id.trim()
        ) {
            throw new ApiError("Task ID is required.", 400);
        }

        const taskId = id.trim();

        // Confirm that the task exists before updating.
        await serverTablesDB.getRow(
            APPWRITE_DATABASE_ID,
            APPWRITE_TASKS_TABLE_ID,
            taskId
        );

        const updates: Record<string, unknown> = {};

        // ======================================
        // TITLE
        // ======================================

        if (title !== undefined) {
            if (
                typeof title !== "string" ||
                !title.trim() ||
                title.trim().length > 255
            ) {
                throw new ApiError(
                    "Please enter a valid task title.",
                    400
                );
            }

            updates.title = title.trim();
        }

        // ======================================
        // DESCRIPTION
        // ======================================

        if (description !== undefined) {
            if (
                typeof description !== "string" ||
                description.length > 1000
            ) {
                throw new ApiError(
                    "Description is invalid or too long.",
                    400
                );
            }

            updates.description = description.trim();
        }

        // ======================================
        // DUE DATE
        // ======================================

        if (due_date !== undefined) {
            if (!isValidDate(due_date)) {
                throw new ApiError("Invalid due date.", 400);
            }

            updates.due_date = getDateISO(due_date);
        }

        // ======================================
        // PRIORITY
        // ======================================

        if (priority !== undefined) {
            if (
                typeof priority !== "string" ||
                !ALLOWED_PRIORITIES.includes(priority)
            ) {
                throw new ApiError("Invalid task priority.", 400);
            }

            updates.priority = priority;
        }

        // ======================================
        // STATUS
        // ======================================

        if (status !== undefined) {
            if (
                typeof status !== "string" ||
                !ALLOWED_STATUSES.includes(status)
            ) {
                throw new ApiError("Invalid task status.", 400);
            }

            updates.status = status;
        }

        // ======================================
        // EMPLOYEE ASSIGNMENT
        // ======================================

        if (user_id !== undefined) {
            if (
                typeof user_id !== "string" ||
                !user_id.trim()
            ) {
                throw new ApiError(
                    "Please select a valid employee.",
                    400
                );
            }

            const assignedUserId = user_id.trim();

            await getActiveEmployee(assignedUserId);

            updates.user_id = assignedUserId;
        }

        // ======================================
        // CLIENT
        // ======================================

        if (client_id !== undefined) {
            if (
                client_id !== null &&
                typeof client_id !== "string"
            ) {
                throw new ApiError("Invalid client selection.", 400);
            }

            if (typeof client_id === "string" && client_id.trim()) {
                await verifyClient(client_id.trim());
                updates.client_id = client_id.trim();
            } else {
                // Allow removing an optional client.
                updates.client_id = "";
            }
        }

        // ======================================
        // CHECK EMPTY UPDATE
        // ======================================

        if (Object.keys(updates).length === 0) {
            throw new ApiError("No changes were provided.", 400);
        }

        // ======================================
        // UPDATE TASK
        // ======================================

        const updatedTask = await serverTablesDB.updateRow(
            APPWRITE_DATABASE_ID,
            APPWRITE_TASKS_TABLE_ID,
            taskId,
            updates
        );

        return NextResponse.json(
            {
                success: true,
                message: "Task updated successfully.",
                task: updatedTask,
            },
            { status: 200 }
        );
    } catch (error) {
        return handleError(error, "UPDATE");
    }
}

// ==========================================
// DELETE – ADMIN DELETE TASK
// ==========================================

export async function DELETE(request: NextRequest) {
    try {
        await verifyAdmin(request);

        const id = request.nextUrl.searchParams.get("id");

        if (!id || !id.trim()) {
            throw new ApiError("Task ID is required.", 400);
        }

        const taskId = id.trim();

        // Confirm that the task exists before deleting.
        await serverTablesDB.getRow(
            APPWRITE_DATABASE_ID,
            APPWRITE_TASKS_TABLE_ID,
            taskId
        );

        await serverTablesDB.deleteRow(
            APPWRITE_DATABASE_ID,
            APPWRITE_TASKS_TABLE_ID,
            taskId
        );

        return NextResponse.json(
            {
                success: true,
                message: "Task deleted successfully.",
            },
            { status: 200 }
        );
    } catch (error) {
        return handleError(error, "DELETE");
    }
}