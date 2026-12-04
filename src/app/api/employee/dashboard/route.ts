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
  APPWRITE_TARGETS_TABLE_ID,
} from "@/lib/appwrite-server";

// ==========================================
// TYPES
// ==========================================

type Row = {
  $id: string;
  $createdAt?: string;
  $updatedAt?: string;

  user_id?: string;
  role?: string;
  is_active?: boolean;

  is_archived?: boolean;
  stage?: string;
  amount?: unknown;
  won_at?: string;

  start_date?: string;
  end_date?: string;
  target_value?: unknown;
  period?: string;

  activity_date?: string;
  due_date?: string;

  status?: string;
  title?: string;

  full_name?: string;
  email?: string;
  designation?: string;
  department?: string;

  [key: string]: unknown;
};

const LIMIT = 500;

// ==========================================
// AUTHENTICATION
// ==========================================

async function verifyEmployee(request: NextRequest) {
  const authHeader = request.headers.get("authorization");

  if (!authHeader?.startsWith("Bearer ")) {
    throw new Error("AUTHENTICATION_REQUIRED");
  }

  const jwt = authHeader.substring(7).trim();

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

  const client = new Client()
    .setEndpoint(endpoint)
    .setProject(projectId)
    .setJWT(jwt);

  const account = new Account(client);
  const user = await account.get();

  const employeeResult = await serverTablesDB.listRows({
    databaseId: APPWRITE_DATABASE_ID,
    tableId: APPWRITE_EMPLOYEES_TABLE_ID,
    queries: [
      Query.equal("user_id", user.$id),
      Query.limit(1),
    ],
  });

  const employee = employeeResult.rows[0] as unknown as Row | undefined;

  if (!employee) {
    throw new Error("EMPLOYEE_ACCESS_REQUIRED");
  }

  if (employee.role?.toLowerCase() !== "employee") {
    throw new Error("EMPLOYEE_ACCESS_REQUIRED");
  }

  if (employee.is_active !== true) {
    throw new Error("EMPLOYEE_ACCESS_REQUIRED");
  }

  return { user, employee };
}

// ==========================================
// DATE HELPERS
// ==========================================

function getMonthKey(date: Date) {
  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, "0")}`;
}

function isValidDate(value: unknown): boolean {
  if (!value) return false;

  if (
    typeof value !== "string" &&
    typeof value !== "number" &&
    !(value instanceof Date)
  ) {
    return false;
  }

  const date = new Date(value);

  return !Number.isNaN(date.getTime());
}

function isWithinDateRange(
  dateValue: string | undefined,
  startDate: string,
  endDate: string
) {
  if (
    !dateValue ||
    !isValidDate(dateValue) ||
    !isValidDate(startDate) ||
    !isValidDate(endDate)
  ) {
    return false;
  }

  const date = new Date(dateValue);
  const start = new Date(startDate);
  const end = new Date(endDate);

  // Include the complete end date.
  end.setHours(23, 59, 59, 999);

  return date >= start && date <= end;
}

function getSafeAmount(value: unknown): number {
  const amount = Number(value ?? 0);

  return Number.isFinite(amount) ? amount : 0;
}

function getSafeTimestamp(value: unknown): number {
  if (
    typeof value !== "string" &&
    typeof value !== "number" &&
    !(value instanceof Date)
  ) {
    return 0;
  }

  const timestamp = new Date(value).getTime();

  return Number.isFinite(timestamp) ? timestamp : 0;
}

// ==========================================
// GET EMPLOYEE DASHBOARD
// ==========================================

export async function GET(request: NextRequest) {
  try {
    const { user, employee } = await verifyEmployee(request);

    const employeeId = employee.$id;
    const userId = user.$id;

    // ======================================
    // FETCH EMPLOYEE DATA
    // ======================================

    const [
      salesResult,
      clientsByCreator,
      clientsByUser,
      activitiesResult,
      tasksResult,
      targetsResult,
    ] = await Promise.all([
      serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: APPWRITE_SALES_TABLE_ID,
        queries: [
          Query.equal("created_by", employeeId),
          Query.limit(LIMIT),
        ],
      }),

      serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: APPWRITE_CLIENTS_TABLE_ID,
        queries: [
          Query.equal("created_by", userId),
          Query.limit(LIMIT),
        ],
      }),

      serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: APPWRITE_CLIENTS_TABLE_ID,
        queries: [
          Query.equal("user_id", userId),
          Query.limit(LIMIT),
        ],
      }),

      serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: APPWRITE_ACTIVITIES_TABLE_ID,
        queries: [
          Query.equal("created_by", employeeId),
          Query.limit(LIMIT),
        ],
      }),

      serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: APPWRITE_TASKS_TABLE_ID,
        queries: [
          Query.equal("user_id", userId),
          Query.limit(LIMIT),
        ],
      }),

      serverTablesDB.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: APPWRITE_TARGETS_TABLE_ID,
        queries: [
          Query.equal("user_id", userId),
          Query.limit(LIMIT),
        ],
      }),
    ]);

    const sales = (salesResult.rows as unknown as Row[]).filter(
      (sale) => sale.is_archived !== true
    );

    // Merge owned clients and prevent duplicates.
    const clientsMap = new Map<string, Row>();

    for (const client of [
      ...(clientsByCreator.rows as unknown as Row[]),
      ...(clientsByUser.rows as unknown as Row[]),
    ]) {
      clientsMap.set(client.$id, client);
    }

    const clients = Array.from(clientsMap.values());

    const activities = activitiesResult.rows as unknown as Row[];
    const tasks = tasksResult.rows as unknown as Row[];
    const targets = targetsResult.rows as unknown as Row[];

    // ======================================
    // SALES CALCULATIONS
    // ======================================

    const wonSales = sales.filter(
      (sale) => sale.stage === "Won"
    );

    const lostSales = sales.filter(
      (sale) => sale.stage === "Lost"
    );

    const activeDeals = sales.filter(
      (sale) =>
        sale.stage !== "Won" &&
        sale.stage !== "Lost"
    );

    const totalRevenue = wonSales.reduce(
      (total, sale) => total + getSafeAmount(sale.amount),
      0
    );

    // ======================================
    // CURRENT TARGET
    // ======================================

    const now = new Date();

    const activeTargets = targets.filter(
      (target) => target.status === "Active"
    );

    const currentTarget = activeTargets.find(
      (target) =>
        isWithinDateRange(
          now.toISOString(),
          target.start_date || "",
          target.end_date || ""
        )
    );

    let targetValue = 0;
    let achievedValue = 0;
    let targetPercentage = 0;

    if (currentTarget) {
      targetValue = getSafeAmount(currentTarget.target_value);

      const targetWonSales = wonSales.filter((sale) =>
        isWithinDateRange(
          sale.won_at,
          currentTarget.start_date || "",
          currentTarget.end_date || ""
        )
      );

      achievedValue = targetWonSales.reduce(
        (total, sale) => total + getSafeAmount(sale.amount),
        0
      );

      targetPercentage =
        targetValue > 0
          ? Math.min(
              100,
              Math.round((achievedValue / targetValue) * 100)
            )
          : 0;
    }

    // ======================================
    // MONTHLY SALES - LAST 6 MONTHS
    // ======================================

    const monthlySales = [];

    for (let i = 5; i >= 0; i--) {
      const date = new Date(
        now.getFullYear(),
        now.getMonth() - i,
        1
      );

      const monthKey = getMonthKey(date);

      const monthWonSales = wonSales.filter((sale) => {
        if (!isValidDate(sale.won_at)) return false;

        return (
          getMonthKey(new Date(sale.won_at!)) === monthKey
        );
      });

      const revenue = monthWonSales.reduce(
        (total, sale) => total + getSafeAmount(sale.amount),
        0
      );

      monthlySales.push({
        month: date.toLocaleString("en-IN", {
          month: "short",
        }),
        sales: revenue,
        target:
          currentTarget?.period === "Monthly" &&
          monthKey === getMonthKey(now)
            ? targetValue
            : 0,
      });
    }

    // ======================================
    // RECENT ACTIVITIES
    // ======================================

    const recentActivities = [...activities]
      .sort(
        (a, b) =>
          getSafeTimestamp(b.activity_date || b.$createdAt) -
          getSafeTimestamp(a.activity_date || a.$createdAt)
      )
      .slice(0, 5);

    // ======================================
    // TASKS
    // ======================================

    const pendingTasks = tasks.filter(
      (task) =>
        task.status?.toLowerCase() !== "completed" &&
        task.status?.toLowerCase() !== "done"
    );

    const recentTasks = [...pendingTasks]
      .sort(
        (a, b) =>
          getSafeTimestamp(a.due_date || a.$createdAt) -
          getSafeTimestamp(b.due_date || b.$createdAt)
      )
      .slice(0, 5);

    // ======================================
    // RECENT DEALS
    // ======================================

    const recentDeals = [...activeDeals]
      .sort(
        (a, b) =>
          getSafeTimestamp(b.$createdAt) -
          getSafeTimestamp(a.$createdAt)
      )
      .slice(0, 5);

    // ======================================
    // WEEKLY PERFORMANCE
    // ======================================

    const weeklyPerformance = [];

    for (let week = 1; week <= 4; week++) {
      const startDay = (week - 1) * 7 + 1;

      const endDay =
        week === 4
          ? new Date(
              now.getFullYear(),
              now.getMonth() + 1,
              0
            ).getDate()
          : week * 7;

      const weekSales = wonSales.filter((sale) => {
        if (!isValidDate(sale.won_at)) return false;

        const date = new Date(sale.won_at!);

        return (
          date.getFullYear() === now.getFullYear() &&
          date.getMonth() === now.getMonth() &&
          date.getDate() >= startDay &&
          date.getDate() <= endDay
        );
      });

      weeklyPerformance.push({
        week: `Week ${week}`,
        sales: weekSales.reduce(
          (total, sale) => total + getSafeAmount(sale.amount),
          0
        ),
      });
    }

    // ======================================
    // RESPONSE
    // ======================================

    return NextResponse.json(
      {
        success: true,

        employee: {
          id: employee.$id,
          user_id: userId,
          name: employee.full_name,
          email: employee.email,
          designation: employee.designation,
          department: employee.department,
        },

        metrics: {
          myClients: clients.length,
          totalSales: totalRevenue,
          targetAchieved: targetPercentage,
          activeDeals: activeDeals.length,
          wonDeals: wonSales.length,
          lostDeals: lostSales.length,
          totalDeals: sales.length,
        },

        target: {
          title: currentTarget?.title || "No Active Target",
          achieved: achievedValue,
          target: targetValue,
          percentage: targetPercentage,
          period: currentTarget?.period || null,
        },

        monthlySales,
        weeklyPerformance,
        recentActivities,
        recentTasks,
        recentDeals,

        summary: {
          totalRevenue,
          totalClients: clients.length,
          pendingTasks: pendingTasks.length,
          totalActivities: activities.length,
        },
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    console.error("Employee Dashboard API Error:", error);

    const message =
      error instanceof Error ? error.message : "";

    let status = 500;
    let responseMessage = "Unable to load employee dashboard.";

    if (
      message === "AUTHENTICATION_REQUIRED" ||
      message.includes("user_unauthorized") ||
      message.includes("user_invalid_token") ||
      message.toLowerCase().includes("jwt") ||
      message.toLowerCase().includes("token")
    ) {
      status = 401;
      responseMessage = "Authentication required. Please login again.";
    } else if (message === "EMPLOYEE_ACCESS_REQUIRED") {
      status = 403;
      responseMessage = "Only active employees can access this dashboard.";
    } else if (message === "APPWRITE_CONFIGURATION_ERROR") {
      status = 500;
      responseMessage = "Server configuration error.";
    }

    return NextResponse.json(
      {
        success: false,
        message: responseMessage,
      },
      { status }
    );
  }
}