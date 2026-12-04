import { NextRequest, NextResponse } from "next/server";
import { Client, Account, Query, ID } from "node-appwrite";

import {
    serverTablesDB,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
    APPWRITE_SALES_TABLE_ID,
} from "@/lib/appwrite-server";

// ==========================================
// CONSTANTS
// ==========================================

const CLIENTS_TABLE_ID = "clients";

const ALLOWED_STATUSES = [
    "New",
    "Contacted",
    "Interested",
    "Not Interested",
    "Active",
    "Inactive",

    // Legacy values for existing records
    "Prospect",
    "Potential",
];

const ALLOWED_LEAD_SOURCES = [
    "Website",
    "Referral",
    "Social Media",
    "Other",
];

const MAX_CLIENTS_PER_REQUEST = 100;
const MAX_SALES_PER_REQUEST = 500;

// ==========================================
// TYPES
// ==========================================

type UserRole = "admin" | "employee";

interface AuthenticatedAccess {
    userId: string;
    role: UserRole;
    employeeName: string;
}

// ==========================================
// VERIFY USER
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

    let authenticatedUser;

    try {
        authenticatedUser = await new Account(authClient).get();
    } catch (error: unknown) {
        const errorCode =
            typeof error === "object" &&
            error !== null &&
            "code" in error
                ? Number((error as { code: unknown }).code)
                : null;

        if (
            errorCode === 401 ||
            errorCode === 403
        ) {
            throw new Error("AUTHENTICATION_REQUIRED");
        }

        throw error;
    }

    const profileResponse = await serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: APPWRITE_EMPLOYEES_TABLE_ID,
        queries: [
            Query.equal("user_id", authenticatedUser.$id),
            Query.limit(1),
        ],
    });

    const profile = profileResponse.rows?.[0];

    if (!profile || profile.is_active !== true) {
        throw new Error("ACCOUNT_ACCESS_REQUIRED");
    }

    const role = String(profile.role || "").toLowerCase().trim();

    if (role !== "admin" && role !== "employee") {
        throw new Error("ACCOUNT_ACCESS_REQUIRED");
    }

    if (profile.user_id !== authenticatedUser.$id) {
        throw new Error("ACCOUNT_ACCESS_REQUIRED");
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
        role,
        employeeName,
    };
}

// ==========================================
// ERROR RESPONSE
// ==========================================

function handleApiError(error: unknown, action: string) {
    console.error(`${action} ERROR:`, error);

    if (error instanceof Error) {
        if (
            error.message === "AUTHENTICATION_REQUIRED" ||
            error.message.includes("user_unauthorized") ||
            error.message.includes("general_unauthorized_scope") ||
            error.message.includes("user_invalid_token")
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Authentication required. Please login again.",
                },
                { status: 401 }
            );
        }

        if (
            error.message === "ACCOUNT_ACCESS_REQUIRED" ||
            error.message === "ADMIN_ACCESS_REQUIRED"
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "You do not have permission to perform this action.",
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

        if (error.message === "INVALID_REQUEST_BODY") {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid request body. Please send valid JSON.",
                },
                { status: 400 }
            );
        }
    }

    const errorCode =
        typeof error === "object" &&
        error !== null &&
        "code" in error
            ? Number((error as { code: unknown }).code)
            : null;

    if (errorCode === 401) {
        return NextResponse.json(
            {
                success: false,
                message: "Authentication required. Please login again.",
            },
            { status: 401 }
        );
    }

    if (errorCode === 403) {
        return NextResponse.json(
            {
                success: false,
                message: "You do not have permission to perform this action.",
            },
            { status: 403 }
        );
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
// REQUEST BODY HELPER
// ==========================================

async function readRequestBody(
    request: NextRequest
): Promise<Record<string, unknown>> {
    let body: unknown;

    try {
        body = await request.json();
    } catch {
        throw new Error("INVALID_REQUEST_BODY");
    }

    if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
    ) {
        throw new Error("INVALID_REQUEST_BODY");
    }

    return body as Record<string, unknown>;
}

// ==========================================
// VALIDATION HELPERS
// ==========================================

function normalizeString(value: unknown): string {
    return typeof value === "string" ? value.trim() : "";
}

function validateEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePhone(phone: string): boolean {
    return /^[+]?[\d\s\-().]{7,20}$/.test(phone);
}

function isValidStatus(status: string): boolean {
    return ALLOWED_STATUSES.includes(status);
}

function isValidLeadSource(source: string): boolean {
    return ALLOWED_LEAD_SOURCES.includes(source);
}

// ==========================================
// VALIDATE CLIENT FIELDS
// ==========================================

function validateClientFields(data: Record<string, unknown>) {
    const name = normalizeString(data.name);
    const company = normalizeString(data.company);
    const email = normalizeString(data.email).toLowerCase();
    const phone = normalizeString(data.phone);
    const location = normalizeString(data.location);
    const employee = normalizeString(data.employee);
    const industry = normalizeString(data.industry);
    const notes = normalizeString(data.notes);
    const status = normalizeString(data.status);
    const leadSource = normalizeString(data.lead_source);

    if (!name || !company || !email || !phone) {
        return {
            valid: false as const,
            message: "Contact name, company, email and phone are required.",
        };
    }

    if (!validateEmail(email)) {
        return {
            valid: false as const,
            message: "Please enter a valid email address.",
        };
    }

    if (!validatePhone(phone)) {
        return {
            valid: false as const,
            message: "Please enter a valid phone number.",
        };
    }

    if (
        name.length > 255 ||
        company.length > 255 ||
        email.length > 255 ||
        phone.length > 20 ||
        location.length > 500 ||
        employee.length > 255 ||
        industry.length > 255 ||
        notes.length > 1000 ||
        leadSource.length > 255
    ) {
        return {
            valid: false as const,
            message: "One or more fields exceed the allowed length.",
        };
    }

    if (!status || !isValidStatus(status)) {
        return {
            valid: false as const,
            message: "Please select a valid client status.",
        };
    }

    if (leadSource && !isValidLeadSource(leadSource)) {
        return {
            valid: false as const,
            message: "Please select a valid lead source.",
        };
    }

    return {
        valid: true as const,
        message: "",
        data: {
            name,
            company,
            email,
            phone,
            location,
            employee,
            industry,
            notes,
            status,
            lead_source: leadSource,
        },
    };
}

// ==========================================
// FIND CLIENT BY EMAIL
// ==========================================

async function findClientByEmail(email: string) {
    return await serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: CLIENTS_TABLE_ID,
        queries: [
            Query.equal("email", email),
            Query.limit(1),
        ],
    });
}

// ==========================================
// GET EXISTING CLIENT
// ==========================================

async function getExistingClient(clientId: string) {
    try {
        return await serverTablesDB.getRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: CLIENTS_TABLE_ID,
            rowId: clientId,
        });
    } catch (error: unknown) {
        const errorCode =
            typeof error === "object" &&
            error !== null &&
            "code" in error
                ? Number((error as { code: unknown }).code)
                : null;

        if (errorCode === 404) {
            return null;
        }

        throw error;
    }
}

// ==========================================
// CHECK CLIENT OWNERSHIP
// ==========================================

function isClientOwner(
    client: Record<string, unknown>,
    userId: string
): boolean {
    return (
        client.created_by === userId ||
        client.user_id === userId
    );
}

// ==========================================
// GET - FETCH CLIENTS WITH TOTAL DEAL VALUE
// ==========================================

export async function GET(request: NextRequest) {
    try {
        const access = await verifyUser(request);

        // Fetch clients
        const clientQueries = [
            Query.limit(MAX_CLIENTS_PER_REQUEST),
            Query.orderDesc("$createdAt"),
        ];

        // Employees can only fetch their own clients
        if (access.role === "employee") {
            clientQueries.unshift(
                Query.equal("created_by", access.userId)
            );
        }

        const clientsResponse = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: CLIENTS_TABLE_ID,
            queries: clientQueries,
        });

        // Fetch sales deals
        const salesQueries = [
            Query.limit(MAX_SALES_PER_REQUEST),
        ];

        // Employees can only calculate their own deals
        if (access.role === "employee") {
            salesQueries.unshift(
                Query.equal("user_id", access.userId)
            );
        }

        const salesResponse = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_SALES_TABLE_ID,
            queries: salesQueries,
        });

        // Calculate total deal value per client
        const dealValueMap = new Map<string, number>();

        salesResponse.rows.forEach((sale) => {
            // Archived deals should not be included
            if (sale.is_archived === true) {
                return;
            }

            const clientId = String(sale.client_id || "");

            if (!clientId) {
                return;
            }

            const amount = Number(sale.amount ?? 0);

            if (!Number.isFinite(amount)) {
                return;
            }

            const previousTotal =
                dealValueMap.get(clientId) || 0;

            dealValueMap.set(
                clientId,
                previousTotal + amount
            );
        });

        // Attach calculated total deal value to clients
        const clients = clientsResponse.rows.map((client) => ({
            ...client,

            // Calculated only from associated non-archived Sales Deals
            totalDealValue:
                dealValueMap.get(client.$id) || 0,
        }));

        return NextResponse.json(
            {
                success: true,
                message: "Clients fetched successfully.",
                clients,
                total: clientsResponse.total,
            },
            { status: 200 }
        );
    } catch (error) {
        return handleApiError(error, "Fetch Clients");
    }
}

// ==========================================
// POST - CREATE CLIENT
// ==========================================

export async function POST(request: NextRequest) {
    try {
        const access = await verifyUser(request);
        const body = await readRequestBody(request);

        const validation = validateClientFields(body);

        if (!validation.valid) {
            return NextResponse.json(
                {
                    success: false,
                    message: validation.message,
                },
                { status: 400 }
            );
        }

        const clientData = validation.data;

        // Check duplicate email
        const duplicateCheck = await findClientByEmail(
            clientData.email
        );

        if (duplicateCheck.rows?.length) {
            return NextResponse.json(
                {
                    success: false,
                    message: "A client with this email already exists.",
                },
                { status: 409 }
            );
        }

        // Employee identity comes from verified session
        const employeeName =
            access.role === "employee"
                ? access.employeeName
                : clientData.employee || access.employeeName;

        const newClient = await serverTablesDB.createRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: CLIENTS_TABLE_ID,
            rowId: ID.unique(),
            data: {
                user_id: access.userId,
                name: clientData.name,
                company: clientData.company,
                email: clientData.email,
                phone: clientData.phone,
                location: clientData.location,
                employee: employeeName,
                status: clientData.status,

                // Client-level Deal Value is intentionally not stored.
                // Deal amounts belong to Sales Deals only.

                industry: clientData.industry,
                notes: clientData.notes,
                lead_source: clientData.lead_source,
                created_by: access.userId,
            },
        });

        return NextResponse.json(
            {
                success: true,
                message: "Client created successfully.",
                client: {
                    ...newClient,
                    totalDealValue: 0,
                },
            },
            { status: 201 }
        );
    } catch (error) {
        return handleApiError(error, "Create Client");
    }
}

// ==========================================
// PATCH - UPDATE CLIENT
// ==========================================

export async function PATCH(request: NextRequest) {
    try {
        const access = await verifyUser(request);
        const body = await readRequestBody(request);

        const clientId = normalizeString(body.clientId);

        if (!clientId) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Client ID is required.",
                },
                { status: 400 }
            );
        }

        const existingClient = await getExistingClient(clientId);

        if (!existingClient) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Client not found.",
                },
                { status: 404 }
            );
        }

        // Employees can update only their own clients
        if (
            access.role === "employee" &&
            !isClientOwner(
                existingClient as unknown as Record<string, unknown>,
                access.userId
            )
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "You can only update your own clients.",
                },
                { status: 403 }
            );
        }

        const validation = validateClientFields(body);

        if (!validation.valid) {
            return NextResponse.json(
                {
                    success: false,
                    message: validation.message,
                },
                { status: 400 }
            );
        }

        const clientData = validation.data;

        // Check duplicate email excluding current client
        const duplicateCheck = await findClientByEmail(
            clientData.email
        );

        const duplicateClient = duplicateCheck.rows?.some(
            (row) => row.$id !== clientId
        );

        if (duplicateClient) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Another client already uses this email.",
                },
                { status: 409 }
            );
        }

        const updatedClient = await serverTablesDB.updateRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: CLIENTS_TABLE_ID,
            rowId: clientId,
            data: {
                name: clientData.name,
                company: clientData.company,
                email: clientData.email,
                phone: clientData.phone,
                location: clientData.location,
                status: clientData.status,
                industry: clientData.industry,
                notes: clientData.notes,
                lead_source: clientData.lead_source,

                // Preserve original owner
                employee: existingClient.employee,
                user_id: existingClient.user_id,
                created_by: existingClient.created_by,

                // Client-level Deal Value is not updated.
                // Existing legacy value remains untouched.
            },
        });

        return NextResponse.json(
            {
                success: true,
                message: "Client updated successfully.",
                client: updatedClient,
            },
            { status: 200 }
        );
    } catch (error) {
        return handleApiError(error, "Update Client");
    }
}

// ==========================================
// DELETE - ADMIN ONLY
// ==========================================

export async function DELETE(request: NextRequest) {
    try {
        const access = await verifyUser(request);

        if (access.role !== "admin") {
            return NextResponse.json(
                {
                    success: false,
                    message: "Only admins can delete clients.",
                },
                { status: 403 }
            );
        }

        const body = await readRequestBody(request);
        const clientId = normalizeString(body.clientId);

        if (!clientId) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Client ID is required.",
                },
                { status: 400 }
            );
        }

        const existingClient = await getExistingClient(clientId);

        if (!existingClient) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Client not found.",
                },
                { status: 404 }
            );
        }

        await serverTablesDB.deleteRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: CLIENTS_TABLE_ID,
            rowId: clientId,
        });

        return NextResponse.json(
            {
                success: true,
                message: "Client deleted successfully.",
            },
            { status: 200 }
        );
    } catch (error) {
        return handleApiError(error, "Delete Client");
    }
}