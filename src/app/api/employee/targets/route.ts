import { NextRequest, NextResponse } from "next/server";
import { Client, Account, Query } from "node-appwrite";

import {
    serverTablesDB,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
    APPWRITE_SALES_TABLE_ID,
    APPWRITE_TARGETS_TABLE_ID,
} from "@/lib/appwrite-server";

// ==========================================
// TYPES
// ==========================================

type EmployeeAccess = {
    userId: string;
    employeeProfileId: string;
};

type DataRow = Record<string, unknown>;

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
// RESPONSE HELPER
// ==========================================

function errorResponse(message: string, status: number) {
    return NextResponse.json(
        {
            success: false,
            message,
        },
        { status }
    );
}

// ==========================================
// ERROR HELPERS
// ==========================================

function isNotFoundError(error: unknown) {
    return (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        Number((error as { code?: unknown }).code) === 404
    );
}

function getErrorStatus(error: unknown) {
    if (error instanceof ApiError) {
        return error.status;
    }

    return 500;
}

function getErrorMessage(error: unknown) {
    if (error instanceof ApiError) {
        return error.message;
    }

    return "An unexpected server error occurred.";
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
            throw new ApiError(
                "Your employee account is inactive or unavailable.",
                403
            );
        }

        if (
            String(profile.role || "").toLowerCase() !==
            "employee"
        ) {
            throw new ApiError(
                "Employee access required.",
                403
            );
        }

        return {
            userId: authenticatedUser.$id,
            employeeProfileId: String(profile.$id),
        };
    } catch (error) {
        if (error instanceof ApiError) {
            throw error;
        }

        console.error(
            "Employee Targets Verification Error:",
            error
        );

        // Invalid or expired JWT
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
// REQUEST BODY HELPER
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
                "Invalid request data.",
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
// GET WON SALES
// ==========================================

// IMPORTANT:
// Fetch all Won deals first.
// Employee filtering happens inside
// calculateSalesAchievement().
// This preserves the original working logic.

async function getWonSales(): Promise<DataRow[]> {
    const result = await serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: APPWRITE_SALES_TABLE_ID,
        queries: [
            Query.equal("stage", "Won"),
            Query.limit(500),
        ],
    });

    return result.rows as DataRow[];
}

// ==========================================
// CALCULATE SALES ACHIEVEMENT
// ==========================================

function calculateSalesAchievement(
    employeeProfileId: string,
    startDate: string,
    endDate: string,
    sales: DataRow[]
) {
    const start = new Date(startDate).getTime();

    const endDateObject = new Date(endDate);

    // Include the complete end date.
    if (
        endDateObject.getUTCHours() === 0 &&
        endDateObject.getUTCMinutes() === 0 &&
        endDateObject.getUTCSeconds() === 0
    ) {
        endDateObject.setUTCHours(23, 59, 59, 999);
    }

    const end = endDateObject.getTime();

    const employeeSales = sales.filter((sale) => {
        if (
            sale.created_by !== employeeProfileId ||
            !sale.won_at
        ) {
            return false;
        }

        const wonDate = new Date(
            String(sale.won_at)
        ).getTime();

        return (
            !Number.isNaN(wonDate) &&
            wonDate >= start &&
            wonDate <= end
        );
    });

    const achieved = employeeSales.reduce(
        (total, sale) => {
            const amount = Number(sale.amount || 0);

            return total +
                (Number.isFinite(amount) ? amount : 0);
        },
        0
    );

    return {
        achieved,
        deals: employeeSales.length,
    };
}

// ==========================================
// TARGET TYPE HELPERS
// ==========================================

function isSalesTarget(targetType: string) {
    const type = targetType.toLowerCase();

    return [
        "revenue",
        "sales",
        "deal value",
    ].includes(type);
}

function getTargetDetails(targetType: string) {
    const type = targetType.toLowerCase();

    if (
        type.includes("revenue") ||
        type.includes("sales") ||
        type.includes("deal")
    ) {
        return {
            category: "Sales",
            unit: "₹",
            icon: "sales",
        };
    }

    if (type.includes("call")) {
        return {
            category: "Communication",
            unit: "calls",
            icon: "calls",
        };
    }

    if (type.includes("client")) {
        return {
            category: "Acquisition",
            unit: "clients",
            icon: "clients",
        };
    }

    if (type.includes("meeting")) {
        return {
            category: "Engagement",
            unit: "meetings",
            icon: "meetings",
        };
    }

    if (
        type.includes("follow") ||
        type.includes("task")
    ) {
        return {
            category: "Activity",
            unit: "follow-ups",
            icon: "followups",
        };
    }

    return {
        category: "Performance",
        unit: "count",
        icon: "target",
    };
}

// ==========================================
// GET - EMPLOYEE OWN TARGETS
// ==========================================

export async function GET(request: NextRequest) {
    try {
        const access = await verifyEmployee(request);

        const targetsResult =
            await serverTablesDB.listRows({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_TARGETS_TABLE_ID,
                queries: [
                    Query.equal(
                        "user_id",
                        access.userId
                    ),
                    Query.orderDesc("$createdAt"),
                    Query.limit(500),
                ],
            });

        const targets = targetsResult.rows as DataRow[];

        const hasSalesTargets = targets.some(
            (target) =>
                isSalesTarget(
                    String(target.target_type || "")
                )
        );

        const sales = hasSalesTargets
            ? await getWonSales()
            : [];

        const formattedTargets = targets.map((target) => {
            const targetType = String(
                target.target_type || ""
            );

            const salesTarget =
                isSalesTarget(targetType);

            const performance = salesTarget
                ? calculateSalesAchievement(
                    access.employeeProfileId,
                    String(target.start_date || ""),
                    String(target.end_date || ""),
                    sales
                )
                : {
                    achieved: Number(
                        target.achived_value || 0
                    ),
                    deals: 0,
                };

            const targetValue = Number(
                target.target_value || 0
            );

            const percentage =
                targetValue > 0
                    ? Math.round(
                        (performance.achieved /
                            targetValue) *
                        100
                    )
                    : 0;

            const details =
                getTargetDetails(targetType);

            return {
                ...target,

                id: String(target.$id),

                title: String(target.title || ""),

                targetType,

                category: details.category,

                target: targetValue,

                achieved: performance.achieved,

                unit: details.unit,

                icon: details.icon,

                period: String(
                    target.period || "Monthly"
                ).toLowerCase(),

                isAdminAssigned: true,

                isSalesTarget: salesTarget,

                deals: performance.deals,

                percentage,

                remaining: Math.max(
                    0,
                    targetValue - performance.achieved
                ),

                status: String(
                    target.status || "Active"
                ),

                startDate: String(
                    target.start_date || ""
                ),

                endDate: String(
                    target.end_date || ""
                ),
            };
        });

        return NextResponse.json({
            success: true,
            count: formattedTargets.length,
            targets: formattedTargets,
        });
    } catch (error) {
        console.error(
            "GET Employee Targets Error:",
            error
        );

        return errorResponse(
            getErrorMessage(error) ===
                "An unexpected server error occurred."
                ? "Failed to fetch employee targets."
                : getErrorMessage(error),
            getErrorStatus(error)
        );
    }
}

// ==========================================
// PATCH - UPDATE NON-SALES ACHIEVEMENT
// ==========================================

export async function PATCH(request: NextRequest) {
    try {
        const access = await verifyEmployee(request);

        const body = await readRequestBody(request);

        const targetId =
            body.targetId || body.id;

        if (
            typeof targetId !== "string" ||
            !targetId.trim()
        ) {
            return errorResponse(
                "A valid target ID is required.",
                400
            );
        }

        if (
            body.achieved === undefined ||
            body.achieved === null ||
            body.achieved === ""
        ) {
            return errorResponse(
                "Achievement value is required.",
                400
            );
        }

        const achieved = Number(body.achieved);

        if (
            !Number.isFinite(achieved) ||
            achieved < 0
        ) {
            return errorResponse(
                "Please enter a valid achievement value.",
                400
            );
        }

        let existingTarget: DataRow;

        try {
            existingTarget =
                await serverTablesDB.getRow({
                    databaseId: APPWRITE_DATABASE_ID,
                    tableId: APPWRITE_TARGETS_TABLE_ID,
                    rowId: targetId.trim(),
                }) as DataRow;
        } catch (error) {
            if (isNotFoundError(error)) {
                return errorResponse(
                    "Target not found.",
                    404
                );
            }

            throw error;
        }

        // Employee can update only own targets.
        if (
            existingTarget.user_id !== access.userId
        ) {
            return errorResponse(
                "You cannot update another employee's target.",
                403
            );
        }

        // Sales achievement is calculated automatically.
        if (
            isSalesTarget(
                String(existingTarget.target_type || "")
            )
        ) {
            return errorResponse(
                "Sales achievement is calculated automatically.",
                403
            );
        }

        const targetValue = Number(
            existingTarget.target_value || 0
        );

        if (achieved > targetValue) {
            return errorResponse(
                "Achievement cannot exceed the assigned target.",
                400
            );
        }

        const updatedTarget =
            await serverTablesDB.updateRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: APPWRITE_TARGETS_TABLE_ID,
                rowId: targetId.trim(),
                data: {
                    achived_value: achieved,
                },
            });

        return NextResponse.json({
            success: true,
            message: "Target achievement updated successfully.",
            target: updatedTarget,
        });
    } catch (error) {
        console.error(
            "PATCH Employee Targets Error:",
            error
        );

        return errorResponse(
            getErrorMessage(error) ===
                "An unexpected server error occurred."
                ? "Failed to update target achievement."
                : getErrorMessage(error),
            getErrorStatus(error)
        );
    }
}