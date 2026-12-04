import { NextRequest, NextResponse } from "next/server";
import { Client, Account, Query, ID } from "node-appwrite";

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

type AppwriteRow = {
    $id: string;
    $createdAt?: string;
    $updatedAt?: string;
    [key: string]: unknown;
};

type RequestBody = Record<string, unknown>;

function isRecord(value: unknown): value is RequestBody {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

// ==========================================
// CONSTANTS
// ==========================================

const ALLOWED_STAGES = [
    "New Lead",
    "Contacted",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
];

const PROGRESSION_STAGES = [
    "New Lead",
    "Contacted",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
];

const ALLOWED_PRIORITIES = ["Low", "Medium", "High"];

const MAX_DEAL_VALUE = 999999999999;

// ==========================================
// STAGE TRANSITION VALIDATION
// ==========================================

function isValidStageTransition(
    currentStage: string,
    newStage: string
): boolean {
    if (!ALLOWED_STAGES.includes(currentStage)) {
        return false;
    }

    if (!ALLOWED_STAGES.includes(newStage)) {
        return false;
    }

    // Same stage is allowed.
    if (currentStage === newStage) {
        return true;
    }

    // Won and Lost are terminal stages.
    if (currentStage === "Won" || currentStage === "Lost") {
        return false;
    }

    // Lost can be selected from any active stage.
    if (newStage === "Lost") {
        return true;
    }

    const currentIndex = PROGRESSION_STAGES.indexOf(currentStage);
    const newIndex = PROGRESSION_STAGES.indexOf(newStage);

    // Only the immediately next stage is allowed.
    return newIndex === currentIndex + 1;
}

// ==========================================
// VERIFY EMPLOYEE
// ==========================================

async function verifyEmployee(request: NextRequest) {
    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
        throw new Error("AUTHENTICATION_REQUIRED");
    }

    const jwt = authorization.substring(7).trim();

    if (!jwt) {
        throw new Error("AUTHENTICATION_REQUIRED");
    }

    const endpoint = process.env.APPWRITE_ENDPOINT;
    const projectId = process.env.APPWRITE_PROJECT_ID;

    if (!endpoint || !projectId) {
        throw new Error("APPWRITE_CONFIGURATION_ERROR");
    }

    const authClient = new Client()
        .setEndpoint(endpoint)
        .setProject(projectId)
        .setJWT(jwt);

    const authenticatedUser = await new Account(authClient).get();

    const employeeResponse = await serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: APPWRITE_EMPLOYEES_TABLE_ID,
        queries: [
            Query.equal("user_id", authenticatedUser.$id),
            Query.limit(1),
        ],
    });

    const employee = employeeResponse.rows[0] as unknown as
        | AppwriteRow
        | undefined;

    if (
        !employee ||
        typeof employee.role !== "string" ||
        employee.role.toLowerCase() !== "employee" ||
        employee.is_active !== true
    ) {
        throw new Error("EMPLOYEE_ACCESS_REQUIRED");
    }

    return {
        user: authenticatedUser,
        employee,
    };
}

// ==========================================
// STAGE PROBABILITY
// ==========================================

function getProbability(stage: string): number {
    const probabilities: Record<string, number> = {
        "New Lead": 10,
        Contacted: 20,
        Qualified: 40,
        Proposal: 60,
        Negotiation: 80,
        Won: 100,
        Lost: 0,
    };

    return probabilities[stage] ?? 0;
}

// ==========================================
// GET EMPLOYEE CLIENTS
// ==========================================

async function getEmployeeClients(
    userId: string
): Promise<Map<string, AppwriteRow>> {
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

    // Merge both results and avoid duplicate clients.
    const clientsMap = new Map<string, AppwriteRow>();

    const clients = [
        ...createdByResponse.rows,
        ...userIdResponse.rows,
    ] as unknown as AppwriteRow[];

    for (const client of clients) {
        clientsMap.set(client.$id, client);
    }

    return clientsMap;
}

// ==========================================
// COMMON ERROR RESPONSE
// ==========================================

function handleError(error: unknown, action: string) {
    console.error(`EMPLOYEE SALES ${action} ERROR:`, error);

    if (error instanceof Error) {
        if (
            error.message === "AUTHENTICATION_REQUIRED" ||
            error.message.includes("user_unauthorized") ||
            error.message.includes("user_invalid_token") ||
            error.message.includes("JWT")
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
                    message: "Only active employees can perform this action.",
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
            message: `Unable to ${action.toLowerCase()} sales deals.`,
        },
        { status: 500 }
    );
}

// ==========================================
// GET - EMPLOYEE SALES
// ==========================================

export async function GET(request: NextRequest) {
    try {
        const { user, employee } = await verifyEmployee(request);

        const [salesResponse, clientsMap] = await Promise.all([
            serverTablesDB.listRows({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_SALES_TABLE_ID,
                queries: [
                    Query.equal("created_by", employee.$id),
                    Query.orderDesc("$createdAt"),
                    Query.limit(500),
                ],
            }),

            getEmployeeClients(user.$id),
        ]);

        // Employees should not see archived deals.
        const activeSales = (
            salesResponse.rows as unknown as AppwriteRow[]
        ).filter((sale) => sale.is_archived !== true);

        const sales = activeSales.map((sale) => {
            const clientId = String(sale.client_id ?? "");
            const client = clientsMap.get(clientId);

            const stage = String(sale.stage || "New Lead");

            return {
                id: sale.$id,
                title: sale.title ?? "Untitled Deal",
                productService: sale.product_service || "",
                client: String(
                    client?.name || client?.company || "Unknown Client"
                ),
                contact: String(client?.name || "Not available"),
                value: Number(sale.amount ?? 0),
                stage,
                probability: getProbability(stage),
                expectedClose: sale.expected_close_date
                    ? String(sale.expected_close_date).split("T")[0]
                    : "",
                location: String(client?.location || "Not available"),
                description: sale.description || "",
                client_id: sale.client_id,
                status: sale.status || "Active",
                priority: sale.priority || "Medium",
                createdAt: sale.$createdAt,
            };
        });

        return NextResponse.json(
            {
                success: true,
                message: "Employee sales fetched successfully.",
                count: sales.length,
                sales,
            },
            { status: 200 }
        );
    } catch (error) {
        return handleError(error, "FETCH");
    }
}

// ==========================================
// POST - CREATE NEW DEAL
// ==========================================

export async function POST(request: NextRequest) {
    try {
        const { user, employee } = await verifyEmployee(request);

        let body: RequestBody;

        try {
            const parsedBody: unknown = await request.json();

            if (!isRecord(parsedBody)) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Invalid request data.",
                    },
                    { status: 400 }
                );
            }

            body = parsedBody;
        } catch {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid request data.",
                },
                { status: 400 }
            );
        }

        const clientId = String(
            body.client_id || body.clientId || ""
        ).trim();

        const title = String(
            body.title || body.dealName || ""
        ).trim();

        const productService = String(
            body.product_service || body.productService || ""
        ).trim();

        const description = String(body.description || "").trim();

        const amount = Number(
            body.amount ?? body.dealValue
        );

        const stage = String(body.stage || "New Lead").trim();

        const priority = String(body.priority || "Medium").trim();

        const expectedCloseDate =
            body.expected_close_date || body.expectedClose || "";

        // REQUIRED FIELD VALIDATION

        if (!clientId) {
            return NextResponse.json(
                { success: false, message: "Please select a client." },
                { status: 400 }
            );
        }

        if (!title || title.length > 255) {
            return NextResponse.json(
                { success: false, message: "Please enter a valid deal name." },
                { status: 400 }
            );
        }

        if (!productService || productService.length > 255) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Please enter a valid product or service.",
                },
                { status: 400 }
            );
        }

        if (
            !Number.isFinite(amount) ||
            amount <= 0 ||
            amount > MAX_DEAL_VALUE
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Please enter a valid deal value greater than zero.",
                },
                { status: 400 }
            );
        }

        // Every new deal must start at New Lead.
        if (stage !== "New Lead") {
            return NextResponse.json(
                {
                    success: false,
                    message: "Every new deal must start at New Lead.",
                },
                { status: 400 }
            );
        }

        if (!ALLOWED_PRIORITIES.includes(priority)) {
            return NextResponse.json(
                { success: false, message: "Invalid deal priority." },
                { status: 400 }
            );
        }

        if (description.length > 1000) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Description cannot exceed 1000 characters.",
                },
                { status: 400 }
            );
        }

        // VERIFY CLIENT EXISTS

        let selectedClient: AppwriteRow;

        try {
            selectedClient = await serverTablesDB.getRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_CLIENTS_TABLE_ID,
                rowId: clientId,
            }) as unknown as AppwriteRow;
        } catch {
            return NextResponse.json(
                { success: false, message: "Selected client not found." },
                { status: 404 }
            );
        }

        // VERIFY CLIENT OWNERSHIP

        if (
            selectedClient.created_by !== user.$id &&
            selectedClient.user_id !== user.$id
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "You can only create deals for your own clients.",
                },
                { status: 403 }
            );
        }

        // VALIDATE EXPECTED CLOSE DATE

        let expectedClose: string | null = null;

        if (expectedCloseDate) {
            const parsedDate = new Date(String(expectedCloseDate));

            if (Number.isNaN(parsedDate.getTime())) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Please select a valid expected closing date.",
                    },
                    { status: 400 }
                );
            }

            expectedClose = parsedDate.toISOString();
        }

        // CREATE DEAL

        const newSale = await serverTablesDB.createRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_SALES_TABLE_ID,
            rowId: ID.unique(),
            data: {
                created_by: employee.$id,
                user_id: user.$id,
                client_id: clientId,
                title,
                product_service: productService,
                amount,
                stage: "New Lead",
                description,
                expected_close_date: expectedClose,
                priority,
                status: "Active",
                is_archived: false,
                archived_at: null,
                won_at: null,
            },
        });

        return NextResponse.json(
            {
                success: true,
                message: "Deal created successfully.",
                sale: {
                    id: newSale.$id,
                    title: newSale.title,
                    productService: newSale.product_service,
                    client: selectedClient.name || selectedClient.company,
                    client_id: newSale.client_id,
                    value: Number(newSale.amount),
                    stage: newSale.stage,
                    probability: getProbability(String(newSale.stage)),
                    expectedClose: newSale.expected_close_date
                        ? String(newSale.expected_close_date).split("T")[0]
                        : "",
                    description: newSale.description || "",
                    priority: newSale.priority,
                },
            },
            { status: 201 }
        );
    } catch (error) {
        return handleError(error, "CREATE");
    }
}

// ==========================================
// PATCH - UPDATE EMPLOYEE DEAL
// ==========================================

export async function PATCH(request: NextRequest) {
    try {
        const { user, employee } = await verifyEmployee(request);

        let body: RequestBody;

        try {
            const parsedBody: unknown = await request.json();

            if (!isRecord(parsedBody)) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Invalid request data.",
                    },
                    { status: 400 }
                );
            }

            body = parsedBody;
        } catch {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid request data.",
                },
                { status: 400 }
            );
        }

        const saleId = String(
            body.saleId || body.dealId || body.id || ""
        ).trim();

        if (!saleId) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Deal ID is required.",
                },
                { status: 400 }
            );
        }

        // FETCH EXISTING DEAL

        let existingSale: AppwriteRow;

        try {
            existingSale = await serverTablesDB.getRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_SALES_TABLE_ID,
                rowId: saleId,
            }) as unknown as AppwriteRow;
        } catch {
            return NextResponse.json(
                {
                    success: false,
                    message: "Deal not found.",
                },
                { status: 404 }
            );
        }

        // VERIFY OWNERSHIP

        if (existingSale.created_by !== employee.$id) {
            return NextResponse.json(
                {
                    success: false,
                    message: "You are not allowed to update this deal.",
                },
                { status: 403 }
            );
        }

        // EMPLOYEE CANNOT EDIT ARCHIVED DEALS

        if (existingSale.is_archived === true) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Archived deals cannot be updated.",
                },
                { status: 400 }
            );
        }

        const updateData: Record<string, unknown> = {};

        // ======================================
        // DEAL NAME
        // ======================================

        if (body.title !== undefined || body.dealName !== undefined) {
            const title = String(
                body.title ?? body.dealName ?? ""
            ).trim();

            if (!title || title.length > 255) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Please enter a valid deal name.",
                    },
                    { status: 400 }
                );
            }

            updateData.title = title;
        }

        // ======================================
        // PRODUCT / SERVICE
        // ======================================

        if (
            body.productService !== undefined ||
            body.product_service !== undefined
        ) {
            const productService = String(
                body.productService ?? body.product_service ?? ""
            ).trim();

            if (!productService || productService.length > 255) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Please enter a valid product or service.",
                    },
                    { status: 400 }
                );
            }

            updateData.product_service = productService;
        }

        // ======================================
        // DEAL VALUE
        // ======================================

        if (
            body.amount !== undefined ||
            body.dealValue !== undefined
        ) {
            const amount = Number(
                body.amount ?? body.dealValue
            );

            if (
                !Number.isFinite(amount) ||
                amount <= 0 ||
                amount > MAX_DEAL_VALUE
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Please enter a valid deal value greater than zero.",
                    },
                    { status: 400 }
                );
            }

            updateData.amount = amount;
        }

        // ======================================
        // CLIENT
        // ======================================

        if (
            body.clientId !== undefined ||
            body.client_id !== undefined
        ) {
            const clientId = String(
                body.clientId ?? body.client_id ?? ""
            ).trim();

            if (!clientId) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Please select a client.",
                    },
                    { status: 400 }
                );
            }

            let selectedClient: AppwriteRow;

            try {
                selectedClient = await serverTablesDB.getRow({
                    databaseId: APPWRITE_DATABASE_ID,
                    tableId: APPWRITE_CLIENTS_TABLE_ID,
                    rowId: clientId,
                }) as unknown as AppwriteRow;
            } catch {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Selected client not found.",
                    },
                    { status: 404 }
                );
            }

            // EMPLOYEE CAN ONLY USE THEIR OWN CLIENTS

            if (
                selectedClient.created_by !== user.$id &&
                selectedClient.user_id !== user.$id
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "You can only select your own clients.",
                    },
                    { status: 403 }
                );
            }

            updateData.client_id = clientId;
        }

        // ======================================
        // EXPECTED CLOSING DATE
        // ======================================

        if (
            body.expectedClose !== undefined ||
            body.expected_close_date !== undefined
        ) {
            const expectedCloseDate =
                body.expectedClose ?? body.expected_close_date;

            if (!expectedCloseDate) {
                updateData.expected_close_date = null;
            } else {
                const parsedDate = new Date(String(expectedCloseDate));

                if (Number.isNaN(parsedDate.getTime())) {
                    return NextResponse.json(
                        {
                            success: false,
                            message: "Please select a valid expected closing date.",
                        },
                        { status: 400 }
                    );
                }

                updateData.expected_close_date =
                    parsedDate.toISOString();
            }
        }

        // ======================================
        // DESCRIPTION
        // ======================================

        if (body.description !== undefined) {
            const description = String(
                body.description || ""
            ).trim();

            if (description.length > 1000) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Description cannot exceed 1000 characters.",
                    },
                    { status: 400 }
                );
            }

            updateData.description = description;
        }

        // ======================================
        // PRIORITY
        // ======================================

        if (body.priority !== undefined) {
            const priority = String(body.priority || "").trim();

            if (!ALLOWED_PRIORITIES.includes(priority)) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Invalid deal priority.",
                    },
                    { status: 400 }
                );
            }

            updateData.priority = priority;
        }

        // ======================================
        // DEAL STAGE
        // ======================================

        if (body.stage !== undefined) {
            const stage = String(body.stage || "").trim();

            const currentStage = String(
                existingSale.stage || "New Lead"
            );

            if (!ALLOWED_STAGES.includes(stage)) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Invalid deal stage.",
                    },
                    { status: 400 }
                );
            }

            if (!isValidStageTransition(currentStage, stage)) {
                return NextResponse.json(
                    {
                        success: false,
                        message:
                            currentStage === "Won" || currentStage === "Lost"
                                ? "Won and Lost deals cannot move to another stage."
                                : "Deal stages must progress sequentially. You can only move to the next stage.",
                    },
                    { status: 400 }
                );
            }

            updateData.stage = stage;

            if (stage === "Won" && currentStage !== "Won") {
                updateData.won_at = new Date().toISOString();
            } else if (stage === "Lost") {
                updateData.won_at = null;
            }
        }

        // ======================================
        // CHECK UPDATE DATA
        // ======================================

        if (Object.keys(updateData).length === 0) {
            return NextResponse.json(
                {
                    success: false,
                    message: "No valid changes provided.",
                },
                { status: 400 }
            );
        }

        // ======================================
        // UPDATE APPWRITE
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
                sale: {
                    id: updatedSale.$id,
                    title: updatedSale.title,
                    productService: updatedSale.product_service,
                    client_id: updatedSale.client_id,
                    value: Number(updatedSale.amount),
                    stage: updatedSale.stage,
                    probability: getProbability(String(updatedSale.stage)),
                    expectedClose: updatedSale.expected_close_date
                        ? String(updatedSale.expected_close_date).split("T")[0]
                        : "",
                    description: updatedSale.description || "",
                    priority: updatedSale.priority,
                },
            },
            { status: 200 }
        );
    } catch (error) {
        return handleError(error, "UPDATE");
    }
}