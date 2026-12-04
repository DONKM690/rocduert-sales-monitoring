import { NextRequest, NextResponse } from "next/server";
import { Client, Account, Query, ID } from "node-appwrite";

import {
    serverTablesDB,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
    APPWRITE_SALES_TABLE_ID,
    APPWRITE_TARGETS_TABLE_ID,
} from "@/lib/appwrite-server";

// ==========================================
// TYPES & CONFIGURATION
// ==========================================

type UserAccess = {
    userId: string;
};

class ApiError extends Error {
    status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }
}

const VALID_PERIODS = [
    "Daily",
    "Weekly",
    "Monthly",
];

const VALID_STATUSES = [
    "Active",
    "Completed",
];

const TARGETS_TABLE_ID = APPWRITE_TARGETS_TABLE_ID;

// ==========================================
// RESPONSE HELPERS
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
    console.error(`${action} Targets Error:`, error);

    if (error instanceof ApiError) {
        return errorResponse(error.message, error.status);
    }

    const appwriteError = error as {
        code?: number;
    };

    if (appwriteError.code === 404) {
        return errorResponse(
            "Target record was not found.",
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
        `Failed to ${action.toLowerCase()} targets. Please try again.`,
        500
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

        if (
            !profile ||
            profile.is_active !== true ||
            String(profile.role).toLowerCase() !== "admin"
        ) {
            throw new ApiError(
                "Active admin access required.",
                403
            );
        }

        return {
            userId: authenticatedUser.$id,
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

function parseValidDate(
    value: unknown
): Date | null {
    if (
        typeof value !== "string" &&
        typeof value !== "number" &&
        !(value instanceof Date)
    ) {
        return null;
    }

    if (
        typeof value === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        const [year, month, day] = value
            .split("-")
            .map(Number);

        const date = new Date(
            Date.UTC(year, month - 1, day)
        );

        if (
            date.getUTCFullYear() !== year ||
            date.getUTCMonth() !== month - 1 ||
            date.getUTCDate() !== day
        ) {
            return null;
        }

        return date;
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return date;
}

// ==========================================
// GET EMPLOYEES
// ==========================================

async function getEmployees() {
    const result = await serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: APPWRITE_EMPLOYEES_TABLE_ID,
        queries: [
            Query.limit(500),
        ],
    });

    return result.rows.filter(
        (employee) =>
            String(employee.role).toLowerCase() === "employee" &&
            employee.is_active === true
    );
}

// ==========================================
// GET WON SALES
// ==========================================

async function getWonSales() {
    const result = await serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: APPWRITE_SALES_TABLE_ID,
        queries: [
            Query.equal("stage", "Won"),
            Query.limit(500),
        ],
    });

    return result.rows;
}

// ==========================================
// CALCULATE EMPLOYEE PERFORMANCE
// ==========================================

function calculatePerformance(
    employeeProfileId: string,
    startDate: string,
    endDate: string,
    sales: Record<string, unknown>[]
) {
    const start = new Date(startDate).getTime();

    let end = new Date(endDate).getTime();

    // Treat midnight UTC end dates as inclusive calendar dates.
    // This supports targets created using YYYY-MM-DD values.
    const endDateObject = new Date(end);

    if (
        !Number.isNaN(end) &&
        endDateObject.getUTCHours() === 0 &&
        endDateObject.getUTCMinutes() === 0 &&
        endDateObject.getUTCSeconds() === 0 &&
        endDateObject.getUTCMilliseconds() === 0
    ) {
        end += 24 * 60 * 60 * 1000 - 1;
    }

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
// GET - ALL TARGETS (ADMIN)
// ==========================================

export async function GET(request: NextRequest) {
    try {
        await verifyAdmin(request);

        const [
            targetsResult,
            employees,
            sales,
        ] = await Promise.all([
            serverTablesDB.listRows({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: TARGETS_TABLE_ID,
                queries: [
                    Query.limit(500),
                    Query.orderDesc("$createdAt"),
                ],
            }),
            getEmployees(),
            getWonSales(),
        ]);

        const employeeMap = new Map(
            employees.map((employee) => [
                String(employee.user_id),
                employee,
            ])
        );

        const targets = targetsResult.rows.map(
            (target) => {
                const employee = employeeMap.get(
                    String(target.user_id)
                );

                const performance = employee
                    ? calculatePerformance(
                        String(employee.$id),
                        String(target.start_date),
                        String(target.end_date),
                        sales as Record<string, unknown>[]
                    )
                    : {
                        achieved: 0,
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

                return {
                    ...target,

                    id: target.$id,

                    employee_id:
                        employee?.$id || "",

                    employee_name:
                        employee?.full_name ||
                        "Unknown Employee",

                    employee_email:
                        employee?.email || "",

                    target_value: targetValue,

                    // Automatically calculated.
                    achieved_value:
                        performance.achieved,

                    deals: performance.deals,

                    percentage,

                    remaining:
                        Math.max(
                            0,
                            targetValue -
                            performance.achieved
                        ),

                    performance_status:
                        percentage >= 100
                            ? "Excellent"
                            : percentage >= 75
                                ? "Good"
                                : percentage >= 40
                                    ? "Average"
                                    : "Needs Improvement",
                };
            }
        );

        // Ranking based on achieved revenue.
        targets.sort(
            (a, b) =>
                Number(b.achieved_value) -
                Number(a.achieved_value)
        );

        return NextResponse.json({
            success: true,
            count: targets.length,
            targets,
        });

    } catch (error) {
        return handleApiError(error, "Fetch");
    }
}

// ==========================================
// POST - ASSIGN TARGET (ADMIN)
// ==========================================

export async function POST(request: NextRequest) {
    try {
        const access = await verifyAdmin(request);

        const body = await readRequestBody(request);

        const {
            employee_id,
            user_id,
            title,
            target_type,
            target_value,
            period,
            start_date,
            end_date,
        } = body;

        if (
            !employee_id &&
            !user_id
        ) {
            throw new ApiError(
                "Please select an employee.",
                400
            );
        }

        const amount = Number(target_value);

        if (
            target_value === undefined ||
            target_value === null ||
            target_value === "" ||
            !Number.isFinite(amount) ||
            amount <= 0
        ) {
            throw new ApiError(
                "Please enter a valid target amount.",
                400
            );
        }

        if (
            typeof period !== "string" ||
            !VALID_PERIODS.includes(period)
        ) {
            throw new ApiError(
                "Invalid target period.",
                400
            );
        }

        const start = parseValidDate(start_date);
        const end = parseValidDate(end_date);

        if (!start || !end) {
            throw new ApiError(
                "Valid start and end dates are required.",
                400
            );
        }

        if (start.getTime() > end.getTime()) {
            throw new ApiError(
                "End date must be after start date.",
                400
            );
        }

        const employees = await getEmployees();

        const selectedEmployee = employees.find(
            (employee) =>
                employee.$id === employee_id ||
                employee.user_id === (user_id || employee_id)
        );

        if (!selectedEmployee) {
            throw new ApiError(
                "Selected active employee was not found.",
                404
            );
        }

        const cleanTitle =
            typeof title === "string" && title.trim()
                ? title.trim()
                : `${period} Sales Target`;

        if (cleanTitle.length > 255) {
            throw new ApiError(
                "Target title cannot exceed 255 characters.",
                400
            );
        }

        const cleanTargetType =
            typeof target_type === "string" && target_type.trim()
                ? target_type.trim()
                : "Revenue";

        if (cleanTargetType.length > 100) {
            throw new ApiError(
                "Target type cannot exceed 100 characters.",
                400
            );
        }

        const targetData = {
            user_id: String(selectedEmployee.user_id),

            title: cleanTitle,

            target_type: cleanTargetType,

            target_value: amount,

            // Exact existing Appwrite column spelling.
            achived_value: 0,

            period,

            start_date: start.toISOString(),

            end_date: end.toISOString(),

            status: "Active",

            created_by: access.userId,
        };

        const createdTarget =
            await serverTablesDB.createRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: TARGETS_TABLE_ID,
                rowId: ID.unique(),
                data: targetData,
            });

        return NextResponse.json(
            {
                success: true,
                message: "Employee target assigned successfully.",
                target: createdTarget,
            },
            { status: 201 }
        );

    } catch (error) {
        return handleApiError(error, "Assign");
    }
}

// ==========================================
// PATCH - UPDATE TARGET (ADMIN)
// ==========================================

export async function PATCH(request: NextRequest) {
    try {
        await verifyAdmin(request);

        const body = await readRequestBody(request);

        const {
            id,
            title,
            target_value,
            period,
            start_date,
            end_date,
            status,
        } = body;

        const targetId =
            typeof id === "string"
                ? id.trim()
                : typeof body.$id === "string"
                    ? body.$id.trim()
                    : "";

        if (!targetId) {
            throw new ApiError(
                "Target ID is required.",
                400
            );
        }

        let existingTarget;

        try {
            existingTarget = await serverTablesDB.getRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: TARGETS_TABLE_ID,
                rowId: targetId,
            });
        } catch (error) {
            const appwriteError = error as {
                code?: number;
            };

            if (appwriteError.code === 404) {
                throw new ApiError(
                    "Target was not found.",
                    404
                );
            }

            throw error;
        }

        const updateData: Record<string, unknown> = {};

        if (title !== undefined) {
            if (
                typeof title !== "string" ||
                !title.trim() ||
                title.trim().length > 255
            ) {
                throw new ApiError(
                    "Please enter a valid target title (maximum 255 characters).",
                    400
                );
            }

            updateData.title = title.trim();
        }

        if (target_value !== undefined) {
            const amount = Number(target_value);

            if (
                target_value === null ||
                target_value === "" ||
                !Number.isFinite(amount) ||
                amount <= 0
            ) {
                throw new ApiError(
                    "Invalid target amount.",
                    400
                );
            }

            updateData.target_value = amount;
        }

        if (period !== undefined) {
            if (
                typeof period !== "string" ||
                !VALID_PERIODS.includes(period)
            ) {
                throw new ApiError(
                    "Invalid target period.",
                    400
                );
            }

            updateData.period = period;
        }

        if (
            start_date !== undefined ||
            end_date !== undefined
        ) {
            const newStart = parseValidDate(
                start_date !== undefined
                    ? start_date
                    : String(existingTarget.start_date)
            );

            const newEnd = parseValidDate(
                end_date !== undefined
                    ? end_date
                    : String(existingTarget.end_date)
            );

            if (
                !newStart ||
                !newEnd ||
                newStart.getTime() > newEnd.getTime()
            ) {
                throw new ApiError(
                    "Invalid target date range.",
                    400
                );
            }

            updateData.start_date =
                newStart.toISOString();

            updateData.end_date =
                newEnd.toISOString();
        }

        if (status !== undefined) {
            if (
                typeof status !== "string" ||
                !VALID_STATUSES.includes(status)
            ) {
                throw new ApiError(
                    "Invalid target status.",
                    400
                );
            }

            updateData.status = status;
        }

        if (Object.keys(updateData).length === 0) {
            throw new ApiError(
                "No update data provided.",
                400
            );
        }

        const updatedTarget =
            await serverTablesDB.updateRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: TARGETS_TABLE_ID,
                rowId: targetId,
                data: updateData,
            });

        return NextResponse.json({
            success: true,
            message: "Target updated successfully.",
            target: updatedTarget,
        });

    } catch (error) {
        return handleApiError(error, "Update");
    }
}

// ==========================================
// DELETE - DELETE TARGET (ADMIN)
// ==========================================

export async function DELETE(request: NextRequest) {
    try {
        await verifyAdmin(request);

        const { searchParams } =
            new URL(request.url);

        const targetId =
            searchParams.get("id")?.trim();

        if (!targetId) {
            throw new ApiError(
                "Target ID is required.",
                400
            );
        }

        try {
            await serverTablesDB.getRow({
                databaseId: APPWRITE_DATABASE_ID,
                tableId: TARGETS_TABLE_ID,
                rowId: targetId,
            });
        } catch (error) {
            const appwriteError = error as {
                code?: number;
            };

            if (appwriteError.code === 404) {
                throw new ApiError(
                    "Target was not found.",
                    404
                );
            }

            throw error;
        }

        await serverTablesDB.deleteRow({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: TARGETS_TABLE_ID,
            rowId: targetId,
        });

        return NextResponse.json({
            success: true,
            message: "Target deleted successfully.",
        });

    } catch (error) {
        return handleApiError(error, "Delete");
    }
}