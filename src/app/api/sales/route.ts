import { NextRequest, NextResponse } from "next/server";
import { Client, Account, Query } from "node-appwrite";

import {
    serverTablesDB,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
    APPWRITE_SALES_TABLE_ID,
} from "@/lib/appwrite-server";

// ==========================================
// TABLE CONFIGURATION
// ==========================================

const CLIENTS_TABLE_ID = "clients";

// ==========================================
// TYPES
// ==========================================

type UserAccess = {
    userId: string;
    role: string;
    profile: Record<string, unknown>;
};

type DealStage =
    | "New Lead"
    | "Contacted"
    | "Qualified"
    | "Proposal"
    | "Negotiation"
    | "Won"
    | "Lost";

type AuthResult = {
    access: UserAccess | null;
    status: number;
};

const STAGE_ORDER: DealStage[] = [
    "New Lead",
    "Contacted",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
];

const VALID_STAGES: DealStage[] = [
    ...STAGE_ORDER,
    "Lost",
];

// ==========================================
// COMMON RESPONSE HELPER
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
// APPWRITE ERROR HELPER
// ==========================================

function getErrorCode(error: unknown): number | undefined {
    if (
        typeof error === "object" &&
        error !== null &&
        "code" in error
    ) {
        const code = Number(
            (error as { code: unknown }).code
        );

        return Number.isFinite(code) ? code : undefined;
    }

    return undefined;
}

// ==========================================
// VERIFY ADMIN
// ==========================================

async function verifyAdmin(
    request: NextRequest
): Promise<AuthResult> {
    const authorization =
        request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
        return {
            access: null,
            status: 401,
        };
    }

    const jwt = authorization.slice(7).trim();

    if (!jwt) {
        return {
            access: null,
            status: 401,
        };
    }

    const endpoint = process.env.APPWRITE_ENDPOINT;
    const projectId = process.env.APPWRITE_PROJECT_ID;

    if (!endpoint || !projectId) {
        console.error("Appwrite authentication configuration is missing.");

        return {
            access: null,
            status: 500,
        };
    }

    try {
        const authClient = new Client()
            .setEndpoint(endpoint)
            .setProject(projectId)
            .setJWT(jwt);

        const account = new Account(authClient);

        const authenticatedUser = await account.get();

        const profileResult =
            await serverTablesDB.listRows({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_EMPLOYEES_TABLE_ID,
                queries: [
                    Query.equal(
                        "user_id",
                        authenticatedUser.$id
                    ),
                    Query.limit(1),
                ],
            });

        const profile = profileResult.rows[0];

        if (!profile || profile.is_active !== true) {
            return {
                access: null,
                status: 403,
            };
        }

        if (profile.role !== "admin") {
            return {
                access: null,
                status: 403,
            };
        }

        return {
            access: {
                userId: authenticatedUser.$id,
                role: String(profile.role),
                profile: profile as Record<string, unknown>,
            },
            status: 200,
        };
    } catch (error) {
        const errorCode = getErrorCode(error);

        // Invalid or expired JWT
        if (errorCode === 401) {
            return {
                access: null,
                status: 401,
            };
        }

        console.error("Admin verification error:", error);

        return {
            access: null,
            status: 500,
        };
    }
}

// ==========================================
// VALIDATE DEAL STAGE TRANSITION
// ==========================================

function validateStageTransition(
    currentStage: string,
    nextStage: DealStage
): string | null {

    // Same stage is allowed.
    if (currentStage === nextStage) {
        return null;
    }

    // Won and Lost are terminal stages.
    if (
        currentStage === "Won" ||
        currentStage === "Lost"
    ) {
        return `A ${currentStage} deal cannot be moved to another stage.`;
    }

    // Current stage must exist in the progression.
    const currentIndex =
        STAGE_ORDER.indexOf(currentStage as DealStage);

    if (currentIndex === -1) {
        return "The current deal stage is invalid. Please review this deal.";
    }

    // Lost can be selected from any active stage.
    if (nextStage === "Lost") {
        return null;
    }

    const nextIndex =
        STAGE_ORDER.indexOf(nextStage);

    // Only the immediate next stage is allowed.
    if (nextIndex !== currentIndex + 1) {
        return `Invalid stage progression. The next stage must be ${STAGE_ORDER[currentIndex + 1]}.`;
    }

    return null;
}

// ==========================================
// GET CLIENTS
// ==========================================

async function getClients() {
    const result = await serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: CLIENTS_TABLE_ID,
        queries: [
            Query.limit(500),
        ],
    });

    return result.rows;
}

// ==========================================
// GET ACTIVE EMPLOYEES
// ==========================================

async function getEmployees() {
    const result = await serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: APPWRITE_EMPLOYEES_TABLE_ID,
        queries: [
            Query.equal("role", "employee"),
            Query.equal("is_active", true),
            Query.limit(500),
        ],
    });

    return result.rows;
}

// ==========================================
// FIND CLIENT
// ==========================================

async function findClient(
    clientId?: string,
    clientName?: string
) {
    const clients = await getClients();

    if (clientId) {
        return (
            clients.find(
                (client) => client.$id === clientId
            ) || null
        );
    }

    if (clientName) {
        const searchName = clientName
            .trim()
            .toLowerCase();

        return (
            clients.find((client) => {
                const name = String(
                    client.name || ""
                ).toLowerCase();

                const company = String(
                    client.company || ""
                ).toLowerCase();

                return (
                    name === searchName ||
                    company === searchName
                );
            }) || null
        );
    }

    return null;
}

// ==========================================
// FIND ACTIVE EMPLOYEE
// ==========================================

async function findEmployee(
    employeeId?: string,
    employeeName?: string
) {
    const employees = await getEmployees();

    if (employeeId) {
        return (
            employees.find(
                (employee) =>
                    employee.$id === employeeId
            ) || null
        );
    }

    if (employeeName) {
        const searchName = employeeName
            .trim()
            .toLowerCase();

        return (
            employees.find((employee) => {
                const name = String(
                    employee.name ||
                    employee.full_name ||
                    employee.employee_name ||
                    ""
                ).toLowerCase();

                return name === searchName;
            }) || null
        );
    }

    return null;
}

// ==========================================
// GET - ALL SALES DEALS (ADMIN)
// ==========================================

export async function GET(request: NextRequest) {
    try {
        const auth = await verifyAdmin(request);

        if (!auth.access) {
            return errorResponse(
                auth.status === 500
                    ? "Authentication service is temporarily unavailable."
                    : auth.status === 401
                        ? "Please log in to continue."
                        : "Admin access required.",
                auth.status
            );
        }

        const [salesResult, clients, employees] =
            await Promise.all([
                serverTablesDB.listRows({
                    databaseId: APPWRITE_DATABASE_ID,
                    tableId: APPWRITE_SALES_TABLE_ID,
                    queries: [
                        Query.limit(500),
                        Query.orderDesc("$createdAt"),
                    ],
                }),
                getClients(),
                getEmployees(),
            ]);

        const deals = salesResult.rows.map((deal) => {
            const client = clients.find(
                (item) => item.$id === deal.client_id
            );

            const employee = employees.find(
                (item) => item.$id === deal.created_by
            );

            const employeeName = employee
                ? String(
                    employee.name ||
                    employee.full_name ||
                    employee.employee_name ||
                    "Unknown Employee"
                )
                : "Unassigned";

            return {
                ...deal,

                id: deal.$id,

                client:
                    client?.company ||
                    client?.name ||
                    deal.title ||
                    "Unknown Client",

                contact:
                    client?.name || "",

                employee: employeeName,

                amount: Number(deal.amount || 0),

                date:
                    deal.expected_close_date ||
                    deal.$createdAt,

                won_at: deal.won_at || null,
            };
        });

        return NextResponse.json({
            success: true,
            count: deals.length,
            deals,
        });
    } catch (error) {
        console.error("GET Sales Error:", error);

        return errorResponse(
            "Failed to fetch sales deals.",
            500
        );
    }
}

// ==========================================
// POST - ADMIN CANNOT CREATE DEALS
// ==========================================

export async function POST(request: NextRequest) {
    try {
        const auth = await verifyAdmin(request);

        if (!auth.access) {
            return errorResponse(
                auth.status === 500
                    ? "Authentication service is temporarily unavailable."
                    : auth.status === 401
                        ? "Please log in to continue."
                        : "Admin access required.",
                auth.status
            );
        }

        return errorResponse(
            "Admins cannot create sales deals. Employees must create their own deals.",
            403
        );
    } catch (error) {
        console.error("POST Sales Error:", error);

        return errorResponse(
            "Failed to process the request.",
            500
        );
    }
}

// ==========================================
// PATCH - UPDATE SALES DEAL (ADMIN)
// ==========================================

export async function PATCH(request: NextRequest) {
    try {
        const auth = await verifyAdmin(request);

        if (!auth.access) {
            return errorResponse(
                auth.status === 500
                    ? "Authentication service is temporarily unavailable."
                    : auth.status === 401
                        ? "Please log in to continue."
                        : "Admin access required.",
                auth.status
            );
        }

        let body: Record<string, unknown>;

        try {
            body = await request.json();
        } catch {
            return errorResponse(
                "Invalid request body.",
                400
            );
        }

        const {
            id,
            client_id,
            client,
            employee_id,
            employee,
            title,
            amount,
            stage,
            description,
            expected_close_date,
            date,
            priority,
            status,
        } = body;

        const dealId = id || body.$id;

        if (
            typeof dealId !== "string" ||
            !dealId.trim()
        ) {
            return errorResponse(
                "Deal ID is required.",
                400
            );
        }

        // Find existing deal

        let existingDeal;

        try {
            existingDeal =
                await serverTablesDB.getRow({
                    databaseId: APPWRITE_DATABASE_ID,
                    tableId: APPWRITE_SALES_TABLE_ID,
                    rowId: dealId,
                });
        } catch (error) {
            if (getErrorCode(error) === 404) {
                return errorResponse(
                    "Sales deal not found.",
                    404
                );
            }

            throw error;
        }

        const updateData: Record<string, unknown> = {};

        // ======================================
        // CLIENT UPDATE
        // ======================================

        if (client_id !== undefined || client !== undefined) {
            const selectedClient = await findClient(
                typeof client_id === "string" ? client_id : undefined,
                typeof client === "string" ? client : undefined
            );

            if (!selectedClient) {
                return errorResponse(
                    "Selected client was not found.",
                    404
                );
            }

            updateData.client_id = selectedClient.$id;
        }

        // ======================================
        // EMPLOYEE UPDATE
        // ======================================

        if (
            employee_id !== undefined ||
            employee !== undefined
        ) {
            const selectedEmployee = await findEmployee(
                typeof employee_id === "string" ? employee_id : undefined,
                typeof employee === "string" ? employee : undefined
            );

            if (!selectedEmployee) {
                return errorResponse(
                    "Selected active employee was not found.",
                    404
                );
            }

            updateData.created_by = selectedEmployee.$id;
        }

        // ======================================
        // TITLE UPDATE
        // ======================================

        if (title !== undefined) {
            if (
                typeof title !== "string" ||
                !title.trim()
            ) {
                return errorResponse(
                    "Deal title cannot be empty.",
                    400
                );
            }

            updateData.title = title.trim();
        }

        // ======================================
        // AMOUNT UPDATE
        // ======================================

        if (amount !== undefined) {
            if (
                amount === "" ||
                !Number.isFinite(Number(amount)) ||
                Number(amount) < 0
            ) {
                return errorResponse(
                    "Invalid deal amount.",
                    400
                );
            }

            updateData.amount = Number(amount);
        }

        // ======================================
        // STAGE + WON DATE HANDLING
        // ======================================

        if (stage !== undefined) {
            if (
                typeof stage !== "string" ||
                !VALID_STAGES.includes(stage as DealStage)
            ) {
                return errorResponse(
                    "Invalid deal stage.",
                    400
                );
            }

            const nextStage = stage as DealStage;

            const transitionError =
                validateStageTransition(
                    String(existingDeal.stage || ""),
                    nextStage
                );

            if (transitionError) {
                return errorResponse(
                    transitionError,
                    400
                );
            }

            updateData.stage = nextStage;

            if (
                nextStage === "Won" &&
                existingDeal.stage !== "Won"
            ) {
                updateData.won_at =
                    new Date().toISOString();
            }

            if (nextStage === "Lost") {
                updateData.won_at = null;
            }
        }

        // ======================================
        // DESCRIPTION UPDATE
        // ======================================

        if (description !== undefined) {
            if (typeof description !== "string") {
                return errorResponse(
                    "Invalid deal description.",
                    400
                );
            }

            updateData.description =
                description.trim();
        }

        // ======================================
        // EXPECTED CLOSE DATE UPDATE
        // ======================================

        if (
            expected_close_date !== undefined ||
            date !== undefined
        ) {
            const newDate =
                expected_close_date ?? date;

            if (
                typeof newDate !== "string" ||
                !newDate.trim()
            ) {
                return errorResponse(
                    "Invalid deal date.",
                    400
                );
            }

            const parsedDate = new Date(newDate);

            if (Number.isNaN(parsedDate.getTime())) {
                return errorResponse(
                    "Invalid deal date.",
                    400
                );
            }

            updateData.expected_close_date =
                parsedDate.toISOString();
        }

        // ======================================
        // PRIORITY UPDATE
        // ======================================

        if (priority !== undefined) {
            if (typeof priority !== "string") {
                return errorResponse(
                    "Invalid deal priority.",
                    400
                );
            }

            updateData.priority = priority.trim();
        }

        // ======================================
        // STATUS UPDATE
        // ======================================

        if (status !== undefined) {
            if (typeof status !== "string") {
                return errorResponse(
                    "Invalid deal status.",
                    400
                );
            }

            updateData.status = status.trim();
        }

        // ======================================
        // CHECK UPDATE DATA
        // ======================================

        if (Object.keys(updateData).length === 0) {
            return errorResponse(
                "No update data provided.",
                400
            );
        }

        // ======================================
        // UPDATE DEAL
        // ======================================

        const updatedDeal =
            await serverTablesDB.updateRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_SALES_TABLE_ID,
                rowId: String(dealId),
                data: updateData,
            });

        return NextResponse.json({
            success: true,
            message: "Sales deal updated successfully.",
            deal: updatedDeal,
        });

    } catch (error) {
        console.error("PATCH Sales Error:", error);

        return errorResponse(
            "Failed to update sales deal.",
            500
        );
    }
}

// ==========================================
// DELETE - ADMIN CANNOT DELETE DEALS
// ==========================================

export async function DELETE(request: NextRequest) {
    try {
        const auth = await verifyAdmin(request);

        if (!auth.access) {
            return errorResponse(
                auth.status === 500
                    ? "Authentication service is temporarily unavailable."
                    : auth.status === 401
                        ? "Please log in to continue."
                        : "Admin access required.",
                auth.status
            );
        }

        return errorResponse(
            "Admins cannot delete sales deals. Deal management belongs to the assigned employee.",
            403
        );
    } catch (error) {
        console.error("DELETE Sales Error:", error);

        return errorResponse(
            "Failed to process the request.",
            500
        );
    }
}