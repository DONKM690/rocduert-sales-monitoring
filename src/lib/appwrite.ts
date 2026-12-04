
import {
  Client,
  Account,
  TablesDB,
  Storage,
} from "appwrite";

// ==========================================
// APPWRITE ENVIRONMENT VARIABLES
// ==========================================

const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;

// ==========================================
// ENVIRONMENT VALIDATION
// ==========================================

if (!endpoint || !projectId) {
  throw new Error("Appwrite environment variables are missing.");
}

// ==========================================
// APPWRITE CLIENT
// ==========================================

const client = new Client()
  .setEndpoint(endpoint)
  .setProject(projectId);

// ==========================================
// APPWRITE SERVICES
// ==========================================

export const account = new Account(client);

export const tablesDB = new TablesDB(client);

export const storage = new Storage(client);

// ==========================================
// EXPORT CLIENT
// ==========================================

export default client;
