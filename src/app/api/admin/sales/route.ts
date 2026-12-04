import { NextRequest, NextResponse } from "next/server";
import { Client, Account, Query } from "node-appwrite";

import {
    serverTablesDB,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
    APPWRITE_SALES_TABLE_ID,
    APPWRITE_CLIENTS_TABLE_ID,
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
// CONSTANTS
// ==========================================

const DEAL_STAGES = [
    "New Lead",
    "Contacted",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
] as const;

const ACTIVE_DEAL_STAGES = [
    "New Lead",
    "Contacted",
    "Qualified",
    "Proposal",
    "Negotiation",
] as const;

const ALLOWED_PRIORITIES = ["Low", "Medium", "High"];

// ==========================================
// VERIFY ADMIN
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
        throw new ApiError("Server authentication configuration error.", 500);
    }

    try {
        const authClient = new Client()
            .setEndpoint(endpoint)
            .setProject(projectId)
            .setJWT(jwt);

        const authenticatedUser = await new Account(authClient).get();

        const adminResponse = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_EMPLOYEES_TABLE_ID,
            queries: [
                Query.equal("user_id", authenticatedUser.$id),
                Query.limit(1),
            ],
        });

        const admin = adminResponse.rows?.[0];

        if (
            !admin ||
            String(admin.role).toLowerCase() !== "admin" ||
            admin.is_active !== true
        ) {
            throw new ApiError("Admin access required.", 403);
        }

        return authenticatedUser;
    } catch (error) {
        if (error instanceof ApiError) {
            throw error;
        }

        const appwriteError = error as { code?: number };

        if (appwriteError.code === 401 || appwriteError.code === 403) {
            throw new ApiError("Invalid or expired authentication token.", 401);
        }

        throw error;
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

    const date = new Date(value);

    return !Number.isNaN(date.getTime());
}

function validateStageTransition(
    currentStage: string,
    nextStage: string
): boolean {
    // Same stage is allowed.
    if (currentStage === nextStage) {
        return true;
    }

    // Won and Lost are terminal stages.
    if (currentStage === "Won" || currentStage === "Lost") {
        return false;
    }

    // Lost can be selected from any active stage.
    if (nextStage === "Lost") {
        return ACTIVE_DEAL_STAGES.includes(
            currentStage as (typeof ACTIVE_DEAL_STAGES)[number]
        );
    }

    const currentIndex = ACTIVE_DEAL_STAGES.indexOf(
        currentStage as (typeof ACTIVE_DEAL_STAGES)[number]
    );

    const nextIndex = ACTIVE_DEAL_STAGES.indexOf(
        nextStage as (typeof ACTIVE_DEAL_STAGES)[number]
    );

    // Only the immediately following stage is allowed.
    return (
        currentIndex !== -1 &&
        nextIndex !== -1 &&
        nextIndex === currentIndex + 1
    );
}

// ==========================================
// COMMON ERROR RESPONSE
// ==========================================

function handleError(error: unknown, action: string) {
    console.error(`ADMIN SALES ${action} ERROR:`, error);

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
        message?: string;
    };

    if (appwriteError.code === 404) {
        return NextResponse.json(
            {
                success: false,
                message: "The requested sales deal or record was not found.",
            },
            { status: 404 }
        );
    }

    return NextResponse.json(
        {
            success: false,
            message: `Unable to ${action.toLowerCase()} sales deals.`,
        },
        { status: 500 }
    );
}

// ==========================================
// GET - ACTIVE / ARCHIVED SALES
// ==========================================

export async function GET(request: NextRequest) {
    try {
        await verifyAdmin(request);

        const archived =
            request.nextUrl.searchParams.get("archived") === "true";

        const salesResponse = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_SALES_TABLE_ID,
            queries: [
                Query.orderDesc("$createdAt"),
                Query.limit(500),
            ],
        });

        // Missing is_archived values are treated as active deals.
        const filteredSales = salesResponse.rows.filter((sale) => {
            const isArchived = sale.is_archived === true;
            return archived ? isArchived : !isArchived;
        });

        const employeesResponse = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_EMPLOYEES_TABLE_ID,
            queries: [
                Query.equal("role", "employee"),
                Query.limit(500),
            ],
        });

        const clientsResponse = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_CLIENTS_TABLE_ID,
            queries: [Query.limit(500)],
        });

        const employeeMap = new Map(
            employeesResponse.rows.map((employee) => [
                employee.$id,
                employee,
            ])
        );

        const clientMap = new Map(
            clientsResponse.rows.map((client) => [
                client.$id,
                client,
            ])
        );

        const sales = filteredSales.map((sale) => {
            const employee = employeeMap.get(String(sale.created_by));
            const client = clientMap.get(String(sale.client_id));

            return {
                id: sale.$id,
                title: sale.title || "",
                client_id: sale.client_id || "",
                client: client?.name || "Unknown Client",
                clientEmail: client?.email || "",
                clientPhone: client?.phone || "",
                employeeId: employee?.$id || "",
                employeeName: employee?.full_name || "Unknown Employee",
                employeeEmail: employee?.email || "",
                value: Number(sale.amount || 0),
                stage: sale.stage || "New Lead",
                status: sale.status || "Active",
                priority: sale.priority || "Medium",
                expectedClose: sale.expected_close_date || null,
                wonAt: sale.won_at || null,
                description: sale.description || "",
                createdAt: sale.$createdAt,
                updatedAt: sale.$updatedAt,
                isArchived: sale.is_archived === true,
                archivedAt: sale.archived_at || null,
            };
        });

        return NextResponse.json(
            {
                success: true,
                message: archived
                    ? "Archived deals fetched successfully."
                    : "Active sales pipeline fetched successfully.",
                sales,
                total: sales.length,
            },
            { status: 200 }
        );
    } catch (error) {
        return handleError(error, "FETCH");
    }
}

// ==========================================
// PATCH - ADMIN EDIT / ARCHIVE / RESTORE
// ==========================================

export async function PATCH(request: NextRequest) {
    try {
        await verifyAdmin(request);

        const body = await readRequestBody(request);

        const {
            saleId,
            title,
            client_id,
            amount,
            stage,
            description,
            expected_close_date,
            priority,
            status,
            action,
        } = body;

        if (
            typeof saleId !== "string" ||
            !saleId.trim()
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Valid sale ID is required.",
                },
                { status: 400 }
            );
        }

        const existingSale = await serverTablesDB.getRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_SALES_TABLE_ID,
            rowId: saleId,
        });

        // ======================================
        // ARCHIVE / RESTORE
        // ======================================

        if (action === "archive" || action === "restore") {
            const isArchiving = action === "archive";

            if (isArchiving && existingSale.is_archived === true) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Deal is already archived.",
                    },
                    { status: 400 }
                );
            }

            if (!isArchiving && existingSale.is_archived !== true) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Deal is not archived.",
                    },
                    { status: 400 }
                );
            }

            const updatedSale = await serverTablesDB.updateRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_SALES_TABLE_ID,
                rowId: saleId,
                data: {
                    is_archived: isArchiving,
                    archived_at: isArchiving
                        ? new Date().toISOString()
                        : null,
                },
            });

            return NextResponse.json(
                {
                    success: true,
                    message: isArchiving
                        ? "Deal archived successfully."
                        : "Deal restored successfully.",
                    sale: updatedSale,
                },
                { status: 200 }
            );
        }

        // ======================================
        // PREVENT EDITING ARCHIVED DEALS
        // ======================================

        if (existingSale.is_archived === true) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Restore this deal before editing.",
                },
                { status: 400 }
            );
        }

        const updateData: Record<string, unknown> = {};

        // ======================================
        // TITLE
        // ======================================

        if (title !== undefined) {
            if (
                typeof title !== "string" ||
                !title.trim() ||
                title.trim().length > 255
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Deal title is invalid.",
                    },
                    { status: 400 }
                );
            }

            updateData.title = title.trim();
        }

        // ======================================
        // CLIENT
        // ======================================

        if (client_id !== undefined) {
            if (
                typeof client_id !== "string" ||
                !client_id.trim()
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Valid client is required.",
                    },
                    { status: 400 }
                );
            }

            await serverTablesDB.getRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_CLIENTS_TABLE_ID,
                rowId: client_id,
            });

            updateData.client_id = client_id;
        }

        // ======================================
        // AMOUNT
        // ======================================

        if (amount !== undefined) {
            const numericAmount = Number(amount);

            if (
                amount === null ||
                amount === "" ||
                !Number.isFinite(numericAmount) ||
                numericAmount < 0
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Invalid deal amount.",
                    },
                    { status: 400 }
                );
            }

            updateData.amount = numericAmount;
        }

        // ======================================
        // STAGE - SEQUENTIAL PROGRESSION
        // ======================================

        if (stage !== undefined) {
            if (
                typeof stage !== "string" ||
                !DEAL_STAGES.includes(
                    stage as (typeof DEAL_STAGES)[number]
                )
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Invalid deal stage.",
                    },
                    { status: 400 }
                );
            }

            const currentStage = String(
                existingSale.stage || "New Lead"
            );

            if (
                !validateStageTransition(currentStage, stage)
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message:
                            currentStage === "Won" ||
                            currentStage === "Lost"
                                ? `A ${currentStage} deal cannot move to another stage.`
                                : "Deal stages must progress one step at a time. Complete the current stage before moving to the next stage.",
                    },
                    { status: 400 }
                );
            }

            updateData.stage = stage;

            if (stage === "Won" && currentStage !== "Won") {
                updateData.won_at = new Date().toISOString();
            } else if (stage === "Lost") {
                updateData.won_at = null;
            } else if (stage !== "Won") {
                updateData.won_at = null;
            }
        }

        // ======================================
        // DESCRIPTION
        // ======================================

        if (description !== undefined) {
            if (
                typeof description !== "string" ||
                description.length > 1000
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Invalid description.",
                    },
                    { status: 400 }
                );
            }

            updateData.description = description.trim();
        }

        // ======================================
        // EXPECTED CLOSE DATE
        // ======================================

        if (expected_close_date !== undefined) {
            if (
                expected_close_date === null ||
                expected_close_date === ""
            ) {
                updateData.expected_close_date = null;
            } else {
                if (!isValidDate(expected_close_date)) {
                    return NextResponse.json(
                        {
                            success: false,
                            message: "Invalid expected close date.",
                        },
                        { status: 400 }
                    );
                }

                updateData.expected_close_date = new Date(
                    expected_close_date
                ).toISOString();
            }
        }

        // ======================================
        // PRIORITY
        // ======================================

        if (priority !== undefined) {
            if (
                typeof priority !== "string" ||
                !ALLOWED_PRIORITIES.includes(priority)
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Invalid priority.",
                    },
                    { status: 400 }
                );
            }

            updateData.priority = priority;
        }

        // ======================================
        // STATUS
        // ======================================

        if (status !== undefined) {
            if (
                typeof status !== "string" ||
                !status.trim() ||
                status.trim().length > 50
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Invalid status.",
                    },
                    { status: 400 }
                );
            }

            updateData.status = status.trim();
        }

        // ======================================
        // CHECK EMPTY UPDATE
        // ======================================

        if (Object.keys(updateData).length === 0) {
            return NextResponse.json(
                {
                    success: false,
                    message: "No changes provided.",
                },
                { status: 400 }
            );
        }

        // ======================================
        // UPDATE DEAL
        // ======================================

        const updatedSale = await serverTablesDB.updateRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_SALES_TABLE_ID,
            rowId: saleId,
            data: updateData,
        });

        return NextResponse.json(
            {
                success: true,
                message: "Deal updated successfully.",
                sale: updatedSale,
            },
            { status: 200 }
        );
    } catch (error) {
        return handleError(error, "UPDATE");
    }
}