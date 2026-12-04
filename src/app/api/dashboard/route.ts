import { NextRequest, NextResponse } from "next/server";
import { Client, Account, Query } from "node-appwrite";

import {
    serverTablesDB,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
    APPWRITE_SALES_TABLE_ID,
    APPWRITE_CLIENTS_TABLE_ID,
    APPWRITE_ACTIVITIES_TABLE_ID,
    APPWRITE_TASKS_TABLE_ID,
} from "@/lib/appwrite-server";

// ==========================================
// TYPES
// ==========================================

type UserAccess = {
    userId: string;
    role: string;
};

type DashboardRow = {
    $id: string;
    $createdAt?: string;
    $updatedAt?: string;

    user_id?: string;
    role?: string;
    is_active?: boolean;
    full_name?: string;

    // Client fields
    company?: string;
    name?: string;

    // Sales fields
    stage?: string;
    won_at?: string;
    amount?: unknown;
    status?: string;
    client_id?: string;
    created_by?: string;
    title?: string;
    expected_close_date?: string;

    // Activity fields
    activity_date?: string;
    description?: string;
    activity_type?: string;
};

const MONTHS = [
    "Jan", "Feb", "Mar", "Apr",
    "May", "Jun", "Jul", "Aug",
    "Sep", "Oct", "Nov", "Dec",
];

const INDIA_TIME_ZONE = "Asia/Kolkata";
const MAX_ROWS_PER_TABLE = 500;

// ==========================================
// RESPONSE HELPER
// ==========================================

function errorResponse(message: string, status: number) {
    return NextResponse.json(
        { success: false, message },
        { status }
    );
}

// ==========================================
// VERIFY ADMIN
// ==========================================

async function verifyAdmin(
    request: NextRequest
): Promise<UserAccess> {
    const authorization =
        request.headers.get("authorization");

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

        if (errorCode === 401 || errorCode === 403) {
            throw new Error("AUTHENTICATION_REQUIRED");
        }

        throw error;
    }

    const profileResult = await serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: APPWRITE_EMPLOYEES_TABLE_ID,
        queries: [
            Query.equal("user_id", authenticatedUser.$id),
            Query.limit(1),
        ],
    });

    const profile = profileResult.rows?.[0];

    if (!profile || profile.is_active !== true) {
        throw new Error("ACCOUNT_ACCESS_REQUIRED");
    }

    if (profile.user_id !== authenticatedUser.$id) {
        throw new Error("ACCOUNT_ACCESS_REQUIRED");
    }

    const role = String(profile.role || "").toLowerCase().trim();

    if (role !== "admin") {
        throw new Error("ACCOUNT_ACCESS_REQUIRED");
    }

    return {
        userId: authenticatedUser.$id,
        role,
    };
}

// ==========================================
// API ERROR HANDLER
// ==========================================

function handleDashboardError(error: unknown) {
    console.error("Dashboard API Error:", error);

    if (error instanceof Error) {
        if (
            error.message === "AUTHENTICATION_REQUIRED" ||
            error.message.includes("user_invalid_token") ||
            error.message.includes("user_unauthorized") ||
            error.message.includes("general_unauthorized_scope")
        ) {
            return errorResponse(
                "Authentication required. Please login again.",
                401
            );
        }

        if (error.message === "ACCOUNT_ACCESS_REQUIRED") {
            return errorResponse(
                "Admin access required.",
                403
            );
        }

        if (error.message === "APPWRITE_CONFIGURATION_ERROR") {
            return errorResponse(
                "Server configuration error.",
                500
            );
        }
    }

    return errorResponse(
        "Failed to fetch dashboard data.",
        500
    );
}

// ==========================================
// FETCH TABLE DATA
// ==========================================

async function getTableRows(tableId: string): Promise<DashboardRow[]> {
    const result = await serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId,
        queries: [
            Query.limit(MAX_ROWS_PER_TABLE),
            Query.orderDesc("$createdAt"),
        ],
    });

    return result.rows as unknown as DashboardRow[];
}

// ==========================================
// SAFE VALUE HELPERS
// ==========================================

function getSafeAmount(value: unknown): number {
    const amount = Number(value ?? 0);

    return Number.isFinite(amount) ? amount : 0;
}

function getValidDate(value: unknown): Date | null {
    if (
        typeof value !== "string" &&
        typeof value !== "number" &&
        !(value instanceof Date)
    ) {
        return null;
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return date;
}

function getTimestamp(value: unknown): number {
    const date = getValidDate(value);

    return date ? date.getTime() : 0;
}

// ==========================================
// INDIA DATE HELPERS
// ==========================================

function getIndiaDate(): string {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: INDIA_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date());

    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const day = parts.find((part) => part.type === "day")?.value;

    return `${year}-${month}-${day}`;
}

function getIndiaYear(): number {
    return Number(
        new Intl.DateTimeFormat("en-IN", {
            timeZone: INDIA_TIME_ZONE,
            year: "numeric",
        }).format(new Date())
    );
}

function getIndiaDateString(value: unknown): string | null {
    const date = getValidDate(value);

    if (!date) {
        return null;
    }

    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: INDIA_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(date);

    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const day = parts.find((part) => part.type === "day")?.value;

    return `${year}-${month}-${day}`;
}

// ==========================================
// REVENUE CHART
// ==========================================

function getRevenueByYear(
    sales: DashboardRow[],
    year: number
) {
    const monthlyRevenue = Array(12).fill(0);

    sales.forEach((deal) => {
        if (deal.stage !== "Won" || !deal.won_at) {
            return;
        }

        const indiaDate = getIndiaDateString(deal.won_at);

        if (!indiaDate) {
            return;
        }

        const [dealYear, dealMonth] = indiaDate
            .split("-")
            .map(Number);

        if (dealYear !== year || dealMonth < 1 || dealMonth > 12) {
            return;
        }

        monthlyRevenue[dealMonth - 1] += getSafeAmount(deal.amount);
    });

    return MONTHS.map((month, index) => ({
        month,
        revenue: monthlyRevenue[index],
    }));
}

// ==========================================
// GET DASHBOARD DATA
// ==========================================

export async function GET(request: NextRequest) {
    try {
        // ======================================
        // AUTHENTICATION
        // ======================================

        await verifyAdmin(request);

        // ======================================
        // FETCH ALL TABLES
        // ======================================

        const [
            employees,
            clients,
            sales,
            activities,
            tasks,
        ] = await Promise.all([
            getTableRows(APPWRITE_EMPLOYEES_TABLE_ID),
            getTableRows(APPWRITE_CLIENTS_TABLE_ID),
            getTableRows(APPWRITE_SALES_TABLE_ID),
            getTableRows(APPWRITE_ACTIVITIES_TABLE_ID),
            getTableRows(APPWRITE_TASKS_TABLE_ID),
        ]);

        // ======================================
        // EMPLOYEE METRICS
        // ======================================

        const employeeProfiles = employees.filter(
            (employee) =>
                String(employee.role || "").toLowerCase() === "employee"
        );

        const activeEmployees = employeeProfiles.filter(
            (employee) => employee.is_active === true
        );

        // ======================================
        // SALES METRICS
        // ======================================

        const wonDeals = sales.filter(
            (deal) => deal.stage === "Won"
        );

        const lostDeals = sales.filter(
            (deal) => deal.stage === "Lost"
        );

        const activeDeals = sales.filter((deal) => {
            const stage = String(deal.stage || "");
            const status = String(deal.status || "").toLowerCase();

            return (
                stage !== "Won" &&
                stage !== "Lost" &&
                status !== "inactive"
            );
        });

        const totalRevenue = wonDeals.reduce(
            (total, deal) =>
                total + getSafeAmount(deal.amount),
            0
        );

        // ======================================
        // PIPELINE METRICS
        // ======================================

        const pipelineStages = [
            { name: "New Leads", stage: "New Lead", color: "#3B82F6" },
            { name: "Contacted", stage: "Contacted", color: "#8B5CF6" },
            { name: "Qualified", stage: "Qualified", color: "#F59E0B" },
            { name: "Proposal", stage: "Proposal", color: "#06B6D4" },
            { name: "Won", stage: "Won", color: "#10B981" },
        ];

        const pipelineData = pipelineStages.map((item) => {
            const count = sales.filter(
                (deal) => deal.stage === item.stage
            ).length;

            return {
                name: item.name,
                count,
                color: item.color,
                value:
                    sales.length > 0
                        ? Number(
                            ((count / sales.length) * 100).toFixed(1)
                        )
                        : 0,
            };
        });

        // ======================================
        // LOOKUP MAPS
        // ======================================

        const clientMap = new Map(
            clients.map((client) => [
                client.$id,
                client,
            ])
        );

        const employeeMap = new Map(
            employees.map((employee) => [
                employee.$id,
                employee,
            ])
        );

        const employeeUserMap = new Map(
            employees
                .filter((employee) => employee.user_id)
                .map((employee) => [
                    employee.user_id as string,
                    employee,
                ])
        );

        // ======================================
        // RECENT SALES
        // ======================================

        const recentSales = [...sales]
            .sort(
                (a, b) =>
                    getTimestamp(b.$createdAt) -
                    getTimestamp(a.$createdAt)
            )
            .slice(0, 5)
            .map((deal) => {
                const client = clientMap.get(deal.client_id || "");
                const employee = employeeMap.get(deal.created_by || "");

                return {
                    id: deal.$id,

                    name:
                        client?.company ||
                        client?.name ||
                        deal.title ||
                        "Unknown Client",

                    employee:
                        employee?.full_name ||
                        "Unassigned",

                    amount: getSafeAmount(deal.amount),

                    status: String(deal.stage || "New Lead"),

                    date:
                        deal.won_at ||
                        deal.expected_close_date ||
                        deal.$createdAt,
                };
            });

        // ======================================
        // RECENT ACTIVITIES
        // ======================================

        const recentActivities = [...activities]
            .sort(
                (a, b) =>
                    getTimestamp(
                        b.activity_date || b.$createdAt
                    ) -
                    getTimestamp(
                        a.activity_date || a.$createdAt
                    )
            )
            .slice(0, 5)
            .map((activity) => {
                const employee = employeeUserMap.get(
                    activity.user_id || ""
                );

                return {
                    id: activity.$id,

                    name:
                        employee?.full_name ||
                        "Team Member",

                    title:
                        activity.title || "Activity",

                    action:
                        activity.description ||
                        activity.activity_type ||
                        "",

                    type:
                        activity.activity_type || "General",

                    status:
                        activity.status || "Pending",

                    date:
                        activity.activity_date ||
                        activity.$createdAt,
                };
            });

        // ======================================
        // TASK METRICS
        // ======================================

        const pendingTasks = tasks.filter((task) => {
            const status = String(
                task.status || ""
            ).toLowerCase();

            return ![
                "completed",
                "complete",
                "done",
                "cancelled",
                "canceled",
            ].includes(status);
        });

        // ======================================
        // MEETINGS TODAY
        // ======================================

        const today = getIndiaDate();

        const meetingsToday = activities.filter((activity) => {
            const type = String(
                activity.activity_type || ""
            ).toLowerCase();

            if (!type.includes("meeting")) {
                return false;
            }

            if (!activity.activity_date) {
                return false;
            }

            const meetingDate = getIndiaDateString(
                activity.activity_date
            );

            return meetingDate === today;
        });

        // ======================================
        // CONVERSION RATE
        // ======================================

        const conversionRate =
            sales.length > 0
                ? Number(
                    ((wonDeals.length / sales.length) * 100).toFixed(1)
                )
                : 0;

        // ======================================
        // REVENUE CHART
        // ======================================

        const currentYear = getIndiaYear();

        const revenueYears = new Set([
            2025,
            2026,
            currentYear - 1,
            currentYear,
        ]);

        const revenueData: Record<
            string,
            { month: string; revenue: number }[]
        > = {};

        revenueYears.forEach((year) => {
            revenueData[String(year)] = getRevenueByYear(
                sales,
                year
            );
        });

        // ======================================
        // FINAL RESPONSE
        // ======================================

        return NextResponse.json({
            success: true,

            metrics: {
                totalRevenue,
                totalEmployees: employeeProfiles.length,
                activeEmployees: activeEmployees.length,
                totalClients: clients.length,
                activeDeals: activeDeals.length,
                totalDeals: sales.length,
                wonDeals: wonDeals.length,
                lostDeals: lostDeals.length,
                pendingTasks: pendingTasks.length,
                meetingsToday: meetingsToday.length,
                conversionRate,
            },

            revenueData,

            currentYear,

            pipelineData,

            recentSales,

            recentActivities,
        });

    } catch (error) {
        return handleDashboardError(error);
    }
}