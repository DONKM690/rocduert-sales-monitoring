import { NextRequest, NextResponse } from "next/server";

import {
    Client,
    Account,
    Query,
} from "node-appwrite";

import {
    serverTablesDB,
    APPWRITE_DATABASE_ID,
    APPWRITE_EMPLOYEES_TABLE_ID,
} from "@/lib/appwrite-server";

export async function GET(request: NextRequest) {
    try {
        // 1. Validate environment configuration
        const endpoint =
            process.env.APPWRITE_ENDPOINT ||
            process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;

        const projectId =
            process.env.APPWRITE_PROJECT_ID ||
            process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;

        if (!endpoint || !projectId) {
            console.error("Appwrite authentication configuration is missing.");

            return NextResponse.json(
                {
                    success: false,
                    message: "Server authentication configuration error.",
                },
                { status: 500 }
            );
        }

        // 2. Read JWT from Authorization header
        const authorization = request.headers.get("authorization");

        if (!authorization || !authorization.startsWith("Bearer ")) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Authentication token is missing.",
                },
                { status: 401 }
            );
        }

        const jwt = authorization.substring(7).trim();

        if (!jwt) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Authentication token is invalid.",
                },
                { status: 401 }
            );
        }

        // 3. Verify user using Appwrite JWT
        const client = new Client()
            .setEndpoint(endpoint)
            .setProject(projectId)
            .setJWT(jwt);

        const userAccount = new Account(client);

        let user;

        try {
            user = await userAccount.get();
        } catch (authError: unknown) {
            const errorCode =
                typeof authError === "object" &&
                authError !== null &&
                "code" in authError
                    ? Number((authError as { code: unknown }).code)
                    : null;

            if (errorCode === 401 || errorCode === 403) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Invalid or expired authentication token.",
                    },
                    { status: 401 }
                );
            }

            throw authError;
        }

        // 4. Find employee profile using authenticated Appwrite user ID
        const profileResponse = await serverTablesDB.listRows({
            databaseId: APPWRITE_DATABASE_ID,
            tableId: APPWRITE_EMPLOYEES_TABLE_ID,
            queries: [
                Query.equal("user_id", user.$id),
                Query.limit(1),
            ],
        });

        const profile = profileResponse.rows?.[0];

        // 5. Profile not found
        if (!profile) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Employee profile not found.",
                },
                { status: 404 }
            );
        }

        // 6. Verify profile ownership
        if (profile.user_id !== user.$id) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Profile verification failed.",
                },
                { status: 403 }
            );
        }

        // 7. Validate account status
        if (profile.is_active !== true) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Your account is inactive. Contact administrator.",
                },
                { status: 403 }
            );
        }

        // 8. Validate role (case-insensitive)
        const role = String(profile.role || "").toLowerCase().trim();

        if (role !== "admin" && role !== "employee") {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid user role.",
                },
                { status: 403 }
            );
        }

        // 9. Return verified profile with actual employee details
        return NextResponse.json(
            {
                success: true,
                profile: {
                    user_id: profile.user_id,
                    full_name: profile.full_name,
                    email: profile.email,
                    designation: profile.designation || "",
                    department: profile.department || "",
                    role,
                    is_active: profile.is_active,
                },
            },
            { status: 200 }
        );

    } catch (error: unknown) {
        console.error("Profile verification error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Unable to verify user profile.",
            },
            { status: 500 }
        );
    }
}