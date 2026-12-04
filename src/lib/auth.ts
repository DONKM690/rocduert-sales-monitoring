import { account } from "@/lib/appwrite";

export async function loginUser(email: string, password: string) {
  try {
    await account.createEmailPasswordSession(email, password);

    const user = await account.get();

    return {
      success: true,
      user,
    };
  } catch (error) {
    console.error("Login failed:", error);

    return {
      success: false,
      error: "Invalid email or password.",
    };
  }
}

export async function logoutUser() {
  try {
    await account.deleteSession("current");

    return {
      success: true,
    };
  } catch (error) {
    console.error("Logout failed:", error);

    return {
      success: false,
      error: "Logout failed.",
    };
  }
}

export async function getCurrentUser() {
  try {
    const user = await account.get();

    return user;
  } catch {
    return null;
  }
}