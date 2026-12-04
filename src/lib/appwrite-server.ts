import "server-only";

import {
    Client,
    Users,
    TablesDB,
    Storage,
} from "node-appwrite";

// ==========================================
// APPWRITE SERVER ENVIRONMENT VARIABLES
// ==========================================

const endpoint = process.env.APPWRITE_ENDPOINT;
const projectId = process.env.APPWRITE_PROJECT_ID;
const apiKey = process.env.APPWRITE_API_KEY;

// ==========================================
// DATABASE CONFIGURATION
// ==========================================

const databaseId = process.env.APPWRITE_DATABASE_ID;

const employeesTableId =
    process.env.APPWRITE_EMPLOYEES_TABLE_ID;

const salesTableId =
    process.env.APPWRITE_SALES_TABLE_ID || "sales";

const clientsTableId =
    process.env.APPWRITE_CLIENTS_TABLE_ID || "clients";

const activitiesTableId =
    process.env.APPWRITE_ACTIVITIES_TABLE_ID || "activities";

const tasksTableId =
    process.env.APPWRITE_TASKS_TABLE_ID || "tasks";

const targetsTableId =
    process.env.APPWRITE_TARGETS_TABLE_ID || "targets";

const notificationsTableId =
    process.env.APPWRITE_NOTIFICATIONS_TABLE_ID || "notifications";

const settingsTableId =
    process.env.APPWRITE_SETTINGS_TABLE_ID || "settings";

// ==========================================
// STORAGE CONFIGURATION
// ==========================================

const employeeAvatarsBucketId =
    process.env.APPWRITE_EMPLOYEE_AVATARS_BUCKET_ID;

// ==========================================
// ENVIRONMENT VARIABLE VALIDATION
// ==========================================

if (!endpoint || !projectId || !apiKey) {
    throw new Error(
        "Appwrite server environment variables are missing."
    );
}

if (
    !databaseId ||
    !employeesTableId ||
    !salesTableId ||
    !clientsTableId ||
    !activitiesTableId ||
    !tasksTableId ||
    !targetsTableId ||
    !notificationsTableId ||
    !settingsTableId ||
    !employeeAvatarsBucketId
) {
    throw new Error(
        "Appwrite database or storage environment variables are missing."
    );
}

// ==========================================
// APPWRITE SERVER CLIENT
// ==========================================

const client = new Client()
    .setEndpoint(endpoint)
    .setProject(projectId)
    .setKey(apiKey);

// ==========================================
// APPWRITE SERVICES
// ==========================================

export const serverUsers = new Users(client);

export const serverTablesDB = new TablesDB(client);

export const serverStorage = new Storage(client);

// ==========================================
// DATABASE & TABLE IDs
// ==========================================

export const APPWRITE_DATABASE_ID = databaseId;

export const APPWRITE_EMPLOYEES_TABLE_ID =
    employeesTableId;

export const APPWRITE_SALES_TABLE_ID =
    salesTableId;

export const APPWRITE_CLIENTS_TABLE_ID =
    clientsTableId;

export const APPWRITE_ACTIVITIES_TABLE_ID =
    activitiesTableId;

export const APPWRITE_TASKS_TABLE_ID =
    tasksTableId;

export const APPWRITE_TARGETS_TABLE_ID =
    targetsTableId;

export const APPWRITE_NOTIFICATIONS_TABLE_ID =
    notificationsTableId;

export const APPWRITE_SETTINGS_TABLE_ID =
    settingsTableId;

// ==========================================
// STORAGE BUCKET ID
// ==========================================

export const APPWRITE_EMPLOYEE_AVATARS_BUCKET_ID =
    employeeAvatarsBucketId;