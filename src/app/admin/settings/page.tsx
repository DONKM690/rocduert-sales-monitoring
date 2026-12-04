"use client";

import { useEffect, useMemo, useState } from "react";
import type { ElementType, ReactNode } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { account } from "@/lib/appwrite";

import {
  Settings,
  Building2,
  UserRound,
  Bell,
  ShieldCheck,
  Save,
  RotateCcw,
  Mail,
  Phone,
  MapPin,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Globe,
  BriefcaseBusiness,
  X,
  Camera,
  Award,
} from "lucide-react";

// ==========================================
// TYPES
// ==========================================

type SettingsData = {
  company: {
    companyName: string;
    email: string;
    phone: string;
    website: string;
    address: string;
    description: string;
  };
  profile: {
    name: string;
    email: string;
    phone: string;
    role: string;
    avatar: string;
  };
  notifications: {
    emailNotifications: boolean;
    salesUpdates: boolean;
    employeeUpdates: boolean;
    targetAlerts: boolean;
    followUpAlerts: boolean;
    systemAlerts: boolean;
  };
  security: {
    twoFactor: boolean;
    loginAlerts: boolean;
    sessionTimeout: boolean;
  };
};

type TabType = "company" | "profile" | "notifications" | "security";

// ==========================================
// DEFAULT SETTINGS
// ==========================================

const defaultSettings: SettingsData = {
  company: {
    companyName: "Rocduert",
    email: "admin@rocduert.com",
    phone: "",
    website: "",
    address: "",
    description: "Sales Monitoring and Management System",
  },

  profile: {
    name: "Admin",
    email: "admin@rocduert.com",
    phone: "",
    role: "Administrator",
    avatar: "",
  },

  notifications: {
    emailNotifications: true,
    salesUpdates: true,
    employeeUpdates: true,
    targetAlerts: true,
    followUpAlerts: true,
    systemAlerts: true,
  },

  security: {
    twoFactor: false,
    loginAlerts: true,
    sessionTimeout: true,
  },
};

// ==========================================
// API HELPER
// ==========================================

async function apiRequest(
  method: "GET" | "PUT",
  body?: unknown
) {
  const jwtResponse = await account.createJWT();

  const response = await fetch("/api/settings", {
    method,
    headers: {
      Authorization: `Bearer ${jwtResponse.jwt}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Settings request failed.");
  }

  return data;
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function AdminSettingsPage() {
  const [settings, setSettings] =
    useState<SettingsData>(defaultSettings);

  const [activeTab, setActiveTab] =
    useState<TabType>("company");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);

  const [passwordSaving, setPasswordSaving] = useState(false);

  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  // ==========================================
  // LOAD SETTINGS
  // ==========================================

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const data = await apiRequest("GET");

        const parsed = data.settings || {};

        setSettings({
          company: {
            ...defaultSettings.company,
            ...(parsed.company || {}),
          },

          profile: {
            ...defaultSettings.profile,
            ...(parsed.profile || {}),
            avatar: "",
          },

          notifications: {
            ...defaultSettings.notifications,
            ...(parsed.notifications || {}),
          },

          security: {
            ...defaultSettings.security,
            ...(parsed.security || {}),
          },
        });
      } catch (error) {
        console.error("Failed to load settings:", error);

        alert(
          error instanceof Error
            ? error.message
            : "Unable to load settings."
        );
      } finally {
        setLoading(false);
      }
    };

    loadSettings();
  }, []);

  // ==========================================
  // PROFILE COMPLETION
  // ==========================================

  const profileFields = useMemo(
    () => [
      { label: "Full name", value: settings.profile.name },
      { label: "Email address", value: settings.profile.email },
      { label: "Phone number", value: settings.profile.phone },
      { label: "Role", value: settings.profile.role },
    ],
    [settings.profile]
  );

  const completedProfileFields = profileFields.filter(
    (field) => field.value.trim()
  ).length;

  const profileCompletion = Math.round(
    (completedProfileFields / profileFields.length) * 100
  );

  const missingProfileFields = profileFields.filter(
    (field) => !field.value.trim()
  );

  // ==========================================
  // UPDATE COMPANY
  // ==========================================

  const updateCompany = (
    field: keyof SettingsData["company"],
    value: string
  ) => {
    setSettings((prev) => ({
      ...prev,
      company: {
        ...prev.company,
        [field]: value,
      },
    }));

    setSaved(false);
  };

  // ==========================================
  // UPDATE PROFILE
  // ==========================================

  const updateProfile = (
    field: keyof SettingsData["profile"],
    value: string
  ) => {
    setSettings((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        [field]: value,
      },
    }));

    setSaved(false);
  };

  // ==========================================
  // UPDATE NOTIFICATIONS
  // ==========================================

  const updateNotification = (
    field: keyof SettingsData["notifications"],
    value: boolean
  ) => {
    setSettings((prev) => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        [field]: value,
      },
    }));

    setSaved(false);
  };

  // ==========================================
  // UPDATE SECURITY
  // ==========================================

  const updateSecurity = (
    field: keyof SettingsData["security"],
    value: boolean
  ) => {
    setSettings((prev) => ({
      ...prev,
      security: {
        ...prev.security,
        [field]: value,
      },
    }));

    setSaved(false);
  };

  // ==========================================
  // AVATAR UPLOAD PREVIEW
  // ==========================================

  const handleAvatarUpload = (file?: File) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image file.");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      alert("Please choose an image smaller than 2 MB.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      updateProfile("avatar", String(reader.result || ""));
    };

    reader.onerror = () => {
      alert("Unable to read this image. Please try again.");
    };

    reader.readAsDataURL(file);
  };

  // ==========================================
  // SAVE SETTINGS TO APPWRITE
  // ==========================================

  const handleSave = async () => {
    try {
      setSaving(true);
      setSaved(false);

      // Avatar data is not stored in settings table.
      // Appwrite Storage integration will be added separately.

      const settingsToSave = {
        company: settings.company,

        profile: {
          name: settings.profile.name,
          email: settings.profile.email,
          phone: settings.profile.phone,
          role: settings.profile.role,
        },

        notifications: settings.notifications,

        security: settings.security,
      };

      await apiRequest("PUT", {
        settings: settingsToSave,
      });

      setSaved(true);

      window.setTimeout(() => {
        setSaved(false);
      }, 3000);
    } catch (error) {
      console.error("Failed to save settings:", error);

      alert(
        error instanceof Error
          ? error.message
          : "Failed to save settings."
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // RESET SETTINGS
  // ==========================================

  const handleReset = async () => {
    try {
      setSaving(true);

      const resetSettings = {
        company: defaultSettings.company,

        profile: {
          name: defaultSettings.profile.name,
          email: defaultSettings.profile.email,
          phone: defaultSettings.profile.phone,
          role: defaultSettings.profile.role,
        },

        notifications: defaultSettings.notifications,

        security: defaultSettings.security,
      };

      await apiRequest("PUT", {
        settings: resetSettings,
      });

      setSettings(defaultSettings);

      setSaved(false);
      setShowResetModal(false);

      alert("Settings restored successfully!");
    } catch (error) {
      console.error("Reset settings error:", error);

      alert(
        error instanceof Error
          ? error.message
          : "Failed to reset settings."
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // CHANGE PASSWORD
  // ==========================================

  const handlePasswordChange = async () => {
    if (
      !passwordData.currentPassword ||
      !passwordData.newPassword ||
      !passwordData.confirmPassword
    ) {
      alert("Please fill in all password fields.");
      return;
    }

    if (passwordData.newPassword.length < 8) {
      alert("New password must contain at least 8 characters.");
      return;
    }

    if (
      passwordData.newPassword !== passwordData.confirmPassword
    ) {
      alert("New password and confirm password do not match.");
      return;
    }

    if (
      passwordData.currentPassword === passwordData.newPassword
    ) {
      alert("New password must be different from current password.");
      return;
    }

    try {
      setPasswordSaving(true);

      await account.updatePassword(
        passwordData.newPassword,
        passwordData.currentPassword
      );

      alert("Password changed successfully!");

      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });

    } catch (error) {
      console.error("Password change error:", error);

      alert(
        error instanceof Error
          ? error.message
          : "Unable to change password."
      );
    } finally {
      setPasswordSaving(false);
    }
  };

  // ==========================================
  // TABS
  // ==========================================

  const tabs: {
    id: TabType;
    label: string;
    icon: ElementType;
    description: string;
  }[] = [
    {
      id: "company",
      label: "Company",
      icon: Building2,
      description: "Company information",
    },
    {
      id: "profile",
      label: "Profile",
      icon: UserRound,
      description: "Your personal information",
    },
    {
      id: "notifications",
      label: "Notifications",
      icon: Bell,
      description: "Manage notification preferences",
    },
    {
      id: "security",
      label: "Security",
      icon: ShieldCheck,
      description: "Account security settings",
    },
  ];

  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex min-h-[400px] items-center justify-center">
          <div className="text-sm font-medium text-[#A56B45]">
            Loading settings...
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // ==========================================
  // PROFILE INITIALS
  // ==========================================

  const initials =
    settings.profile.name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "AD";

  // ==========================================
  // UI
  // ==========================================

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-[#F8F5EF] pb-10">
        <div className="mx-auto max-w-7xl space-y-6">

          {/* HEADER */}

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm text-[#9A8979]">
                <Settings size={15} />
                <span>Admin</span>
                <span>/</span>
                <span>Settings</span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-[#3E3027] sm:text-3xl">
                Settings
              </h1>

              <p className="mt-1 text-sm text-[#8C7B6B]">
                Manage your company, account and system preferences.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => setShowResetModal(true)}
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E5D8CA] bg-white px-4 py-2.5 text-sm font-semibold text-[#806B59] transition hover:bg-[#F5EEE6] disabled:opacity-50"
              >
                <RotateCcw size={16} />
                Reset
              </button>

              <button
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#A56B45] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#925D3B] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Save size={16} />
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>

          {/* SUCCESS MESSAGE */}

          {saved && (
            <div className="flex items-center gap-3 rounded-xl border border-[#C9DCC7] bg-[#EDF5EA] px-4 py-3 text-sm text-[#547A4D]">
              <CheckCircle2 size={18} />
              <span className="font-medium">
                Settings saved successfully!
              </span>
            </div>
          )}

          {/* MAIN GRID */}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[250px_1fr]">

            {/* SIDEBAR */}

            <div className="h-fit rounded-2xl border border-[#E9DFD4] bg-white p-3 shadow-sm">

              <div className="px-3 py-3">
                <h2 className="text-xs font-bold uppercase tracking-[1.5px] text-[#A08A75]">
                  Settings Menu
                </h2>
              </div>

              <div className="space-y-1">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;

                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition ${
                        active
                          ? "bg-[#F4E9DF] text-[#965F3D]"
                          : "text-[#78695A] hover:bg-[#FAF7F3]"
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          active ? "bg-white" : "bg-[#F7F3EE]"
                        }`}
                      >
                        <Icon size={17} />
                      </div>

                      <div className="min-w-0">
                        <p className="text-sm font-semibold">
                          {tab.label}
                        </p>

                        <p className="mt-0.5 text-[11px] opacity-70">
                          {tab.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* PROFILE COMPLETION */}

              <div className="mt-4 rounded-xl bg-[#FAF7F3] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#806B59]">
                    Profile completion
                  </span>

                  <span className="text-xs font-bold text-[#A56B45]">
                    {profileCompletion}%
                  </span>
                </div>

                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E9DED2]">
                  <div
                    className="h-full rounded-full bg-[#A56B45] transition-all"
                    style={{
                      width: `${profileCompletion}%`,
                    }}
                  />
                </div>

                <button
                  onClick={() => setActiveTab("profile")}
                  className="mt-3 text-xs font-semibold text-[#9A6240] hover:underline"
                >
                  Complete your profile
                </button>
              </div>
            </div>

            {/* CONTENT */}

            <div className="min-w-0 space-y-6">

              {/* ================================= */}
              {/* COMPANY TAB */}
              {/* ================================= */}

              {activeTab === "company" && (
                <div className="space-y-6">

                  <SettingsCard
                    title="Company Information"
                    description="Update your organization's basic information."
                    icon={Building2}
                  >
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

                      <InputField
                        label="Company Name"
                        icon={BriefcaseBusiness}
                        value={settings.company.companyName}
                        onChange={(value) =>
                          updateCompany("companyName", value)
                        }
                        placeholder="Enter company name"
                      />

                      <InputField
                        label="Company Email"
                        icon={Mail}
                        value={settings.company.email}
                        onChange={(value) =>
                          updateCompany("email", value)
                        }
                        placeholder="company@example.com"
                        type="email"
                      />

                      <InputField
                        label="Phone Number"
                        icon={Phone}
                        value={settings.company.phone}
                        onChange={(value) =>
                          updateCompany("phone", value)
                        }
                        placeholder="+91 XXXXX XXXXX"
                      />

                      <InputField
                        label="Website"
                        icon={Globe}
                        value={settings.company.website}
                        onChange={(value) =>
                          updateCompany("website", value)
                        }
                        placeholder="https://example.com"
                      />

                      <div className="md:col-span-2">
                        <InputField
                          label="Company Address"
                          icon={MapPin}
                          value={settings.company.address}
                          onChange={(value) =>
                            updateCompany("address", value)
                          }
                          placeholder="Enter company address"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <TextAreaField
                          label="Company Description"
                          value={settings.company.description}
                          onChange={(value) =>
                            updateCompany("description", value)
                          }
                          placeholder="Describe your company..."
                        />
                      </div>
                    </div>
                  </SettingsCard>

                  <SettingsCard
                    title="System Information"
                    description="Basic information about your platform."
                    icon={Settings}
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <InfoBox
                        label="Platform"
                        value="Rocduert Sales Monitoring"
                      />

                      <InfoBox
                        label="Environment"
                        value="Next.js Application"
                      />

                      <InfoBox
                        label="Storage"
                        value="Appwrite Database"
                      />

                      <InfoBox
                        label="Backend Status"
                        value="Connected"
                      />
                    </div>
                  </SettingsCard>
                </div>
              )}

              {/* ================================= */}
              {/* PROFILE TAB */}
              {/* ================================= */}

              {activeTab === "profile" && (
                <div className="space-y-6">

                  <SettingsCard
                    title="Admin Profile"
                    description="Manage your personal account information and profile completion."
                    icon={UserRound}
                  >

                    {/* PROFILE HEADER */}

                    <div className="rounded-2xl border border-[#EFE5DB] bg-[#FAF7F3] p-4 sm:p-5">

                      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">

                        <div className="relative h-20 w-20 shrink-0">
                          {settings.profile.avatar ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={settings.profile.avatar}
                              alt="Admin profile"
                              className="h-20 w-20 rounded-2xl object-cover"
                            />
                          ) : (
                            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#A56B45] text-2xl font-bold text-white">
                              {initials}
                            </div>
                          )}

                          <label
                            htmlFor="admin-avatar-upload"
                            className="absolute -bottom-2 -right-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#A56B45] text-white shadow-sm transition hover:bg-[#925D3B]"
                            title="Upload profile photo"
                          >
                            <Camera size={14} />
                          </label>

                          <input
                            id="admin-avatar-upload"
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(event) => {
                              handleAvatarUpload(
                                event.target.files?.[0]
                              );

                              event.target.value = "";
                            }}
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <h3 className="text-lg font-bold text-[#43352B]">
                            {settings.profile.name || "Admin"}
                          </h3>

                          <p className="mt-0.5 text-sm text-[#9A8775]">
                            {settings.profile.role || "Administrator"}
                          </p>

                          <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#64865A]">
                            <CheckCircle2 size={14} />
                            Active Account
                          </p>

                          <p className="mt-2 text-xs text-[#9A8775]">
                            Upload a profile photo (JPG, PNG; max 2 MB).
                            Photo storage will be connected separately.
                          </p>
                        </div>

                        <div className="sm:min-w-[150px] sm:text-right">
                          <p className="text-2xl font-bold text-[#A56B45]">
                            {profileCompletion}%
                          </p>

                          <p className="text-xs font-medium text-[#927E6B]">
                            Profile completed
                          </p>
                        </div>
                      </div>

                      <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-[#E8DDD1]">
                        <div
                          className="h-full rounded-full bg-[#A56B45] transition-all duration-300"
                          style={{
                            width: `${profileCompletion}%`,
                          }}
                        />
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-[#8F7B69]">
                          {completedProfileFields} of {profileFields.length} required profile details completed
                        </p>

                        {profileCompletion === 100 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF3E7] px-3 py-1 text-xs font-semibold text-[#5E8055]">
                            <Award size={13} />
                            Profile complete
                          </span>
                        ) : (
                          <span className="rounded-full bg-[#F7EBDD] px-3 py-1 text-xs font-semibold text-[#9A653F]">
                            Action required
                          </span>
                        )}
                      </div>
                    </div>

                    {/* PROFILE FIELDS */}

                    <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">

                      <InputField
                        label="Full Name"
                        icon={UserRound}
                        value={settings.profile.name}
                        onChange={(value) =>
                          updateProfile("name", value)
                        }
                        placeholder="Enter your name"
                      />

                      <InputField
                        label="Email Address"
                        icon={Mail}
                        value={settings.profile.email}
                        onChange={(value) =>
                          updateProfile("email", value)
                        }
                        placeholder="Enter email"
                        type="email"
                      />

                      <InputField
                        label="Phone Number"
                        icon={Phone}
                        value={settings.profile.phone}
                        onChange={(value) =>
                          updateProfile("phone", value)
                        }
                        placeholder="Enter phone number"
                      />

                      <InputField
                        label="Role"
                        icon={ShieldCheck}
                        value={settings.profile.role}
                        onChange={(value) =>
                          updateProfile("role", value)
                        }
                        placeholder="Administrator"
                      />
                    </div>

                    {/* MISSING FIELDS */}

                    {missingProfileFields.length > 0 && (
                      <div className="mt-5 rounded-xl border border-[#EEDCC8] bg-[#FFF9F1] p-4">
                        <div className="flex items-start gap-2">
                          <AlertCircle
                            size={17}
                            className="mt-0.5 shrink-0 text-[#B87943]"
                          />

                          <div>
                            <p className="text-sm font-semibold text-[#76563B]">
                              Complete the remaining profile details
                            </p>

                            <p className="mt-1 text-xs leading-5 text-[#987B60]">
                              Add the following information to reach 100% profile completion:
                            </p>

                            <div className="mt-2 flex flex-wrap gap-2">
                              {missingProfileFields.map((field) => (
                                <span
                                  key={field.label}
                                  className="rounded-full border border-[#EAD7C2] bg-white px-3 py-1 text-xs font-medium text-[#946B49]"
                                >
                                  {field.label}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </SettingsCard>

                  <SettingsCard
                    title="Account Overview"
                    description="Your account information."
                    icon={ShieldCheck}
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <InfoBox
                        label="Account Type"
                        value="Administrator"
                      />

                      <InfoBox
                        label="Account Status"
                        value="Active"
                      />

                      <InfoBox
                        label="Access Level"
                        value="Full Access"
                      />

                      <InfoBox
                        label="Authentication"
                        value="Appwrite Authentication"
                      />
                    </div>
                  </SettingsCard>
                </div>
              )}

              {/* ================================= */}
              {/* NOTIFICATIONS TAB */}
              {/* ================================= */}

              {activeTab === "notifications" && (
                <SettingsCard
                  title="Notification Preferences"
                  description="Choose what notifications you want to receive."
                  icon={Bell}
                >
                  <div className="space-y-1">

                    <ToggleRow
                      title="Enable Notifications"
                      description="Enable or disable all system notifications."
                      checked={settings.notifications.emailNotifications}
                      onChange={(value) =>
                        updateNotification("emailNotifications", value)
                      }
                    />

                    <Divider />

                    <ToggleRow
                      title="Sales Updates"
                      description="Receive updates when new sales are created or deals change."
                      checked={settings.notifications.salesUpdates}
                      onChange={(value) =>
                        updateNotification("salesUpdates", value)
                      }
                    />

                    <ToggleRow
                      title="Employee Updates"
                      description="Receive notifications about employee activity and changes."
                      checked={settings.notifications.employeeUpdates}
                      onChange={(value) =>
                        updateNotification("employeeUpdates", value)
                      }
                    />

                    <ToggleRow
                      title="Target Alerts"
                      description="Get notified about target achievements and target progress."
                      checked={settings.notifications.targetAlerts}
                      onChange={(value) =>
                        updateNotification("targetAlerts", value)
                      }
                    />

                    <ToggleRow
                      title="Follow-up Reminders"
                      description="Receive reminders about upcoming and overdue follow-ups."
                      checked={settings.notifications.followUpAlerts}
                      onChange={(value) =>
                        updateNotification("followUpAlerts", value)
                      }
                    />

                    <ToggleRow
                      title="System Alerts"
                      description="Receive important system and application alerts."
                      checked={settings.notifications.systemAlerts}
                      onChange={(value) =>
                        updateNotification("systemAlerts", value)
                      }
                    />
                  </div>
                </SettingsCard>
              )}

              {/* ================================= */}
              {/* SECURITY TAB */}
              {/* ================================= */}

              {activeTab === "security" && (
                <div className="space-y-6">

                  <SettingsCard
                    title="Security Preferences"
                    description="Manage your account security preferences."
                    icon={ShieldCheck}
                  >
                    <div className="space-y-1">

                      <ToggleRow
                        title="Two-Factor Authentication"
                        description="Two-factor authentication preference. Actual enforcement requires additional authentication setup."
                        checked={settings.security.twoFactor}
                        onChange={(value) =>
                          updateSecurity("twoFactor", value)
                        }
                      />

                      <Divider />

                      <ToggleRow
                        title="Login Alerts"
                        description="Login alert preference. Actual alerts require notification integration."
                        checked={settings.security.loginAlerts}
                        onChange={(value) =>
                          updateSecurity("loginAlerts", value)
                        }
                      />

                      <ToggleRow
                        title="Session Timeout"
                        description="Session timeout preference. Actual enforcement requires session management."
                        checked={settings.security.sessionTimeout}
                        onChange={(value) =>
                          updateSecurity("sessionTimeout", value)
                        }
                      />
                    </div>
                  </SettingsCard>

                  {/* CHANGE PASSWORD */}

                  <SettingsCard
                    title="Change Password"
                    description="Update your account password."
                    icon={Lock}
                  >
                    <div className="space-y-4">

                      <PasswordField
                        label="Current Password"
                        value={passwordData.currentPassword}
                        showPassword={showPassword}
                        onToggle={() =>
                          setShowPassword(!showPassword)
                        }
                        onChange={(value) =>
                          setPasswordData((prev) => ({
                            ...prev,
                            currentPassword: value,
                          }))
                        }
                      />

                      <PasswordField
                        label="New Password"
                        value={passwordData.newPassword}
                        showPassword={showPassword}
                        onToggle={() =>
                          setShowPassword(!showPassword)
                        }
                        onChange={(value) =>
                          setPasswordData((prev) => ({
                            ...prev,
                            newPassword: value,
                          }))
                        }
                      />

                      <PasswordField
                        label="Confirm New Password"
                        value={passwordData.confirmPassword}
                        showPassword={showPassword}
                        onToggle={() =>
                          setShowPassword(!showPassword)
                        }
                        onChange={(value) =>
                          setPasswordData((prev) => ({
                            ...prev,
                            confirmPassword: value,
                          }))
                        }
                      />

                      <button
                        onClick={handlePasswordChange}
                        disabled={passwordSaving}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#A56B45] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#925D3B] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Lock size={15} />
                        {passwordSaving
                          ? "Updating..."
                          : "Update Password"}
                      </button>

                      <div className="flex items-start gap-2 rounded-xl border border-[#E9DFD4] bg-[#FAF7F3] p-3 text-xs text-[#897765]">
                        <AlertCircle
                          size={15}
                          className="mt-0.5 shrink-0"
                        />

                        <p>
                          Password updates are connected to Appwrite
                          Authentication. Your current password is
                          required to confirm the change.
                        </p>
                      </div>
                    </div>
                  </SettingsCard>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ================================= */}
        {/* RESET MODAL */}
        {/* ================================= */}

        {showResetModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">

            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">

              <div className="mb-5 flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F5E9DE] text-[#A56B45]">
                  <RotateCcw size={21} />
                </div>

                <button
                  onClick={() => setShowResetModal(false)}
                  className="rounded-lg p-2 text-[#9A8775] transition hover:bg-[#F7F3EE]"
                  aria-label="Close reset dialog"
                >
                  <X size={18} />
                </button>
              </div>

              <h3 className="text-lg font-bold text-[#403228]">
                Reset Settings?
              </h3>

              <p className="mt-2 text-sm leading-6 text-[#8B7968]">
                This will restore all company, profile, notification and
                security settings to their default values. This action
                cannot be undone.
              </p>

              <div className="mt-6 flex justify-end gap-3">

                <button
                  onClick={() => setShowResetModal(false)}
                  disabled={saving}
                  className="rounded-xl border border-[#E7DCCE] px-4 py-2.5 text-sm font-semibold text-[#806B59] transition hover:bg-[#FAF7F3]"
                >
                  Cancel
                </button>

                <button
                  onClick={handleReset}
                  disabled={saving}
                  className="rounded-xl bg-[#A56B45] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#925D3B] disabled:opacity-60"
                >
                  {saving ? "Resetting..." : "Reset Settings"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

// ==========================================
// SETTINGS CARD
// ==========================================

function SettingsCard({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description: string;
  icon: ElementType;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E9DFD4] bg-white shadow-sm">

      <div className="flex items-start gap-3 border-b border-[#F0E7DE] px-5 py-5 sm:px-6">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F5E9DE] text-[#A56B45]">
          <Icon size={18} />
        </div>

        <div>
          <h2 className="text-base font-bold text-[#403228]">
            {title}
          </h2>

          <p className="mt-1 text-sm text-[#9A8775]">
            {description}
          </p>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        {children}
      </div>
    </div>
  );
}

// ==========================================
// INPUT FIELD
// ==========================================

function InputField({
  label,
  icon: Icon,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  icon: ElementType;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div className="space-y-2">

      <label className="block text-sm font-semibold text-[#5C4938]">
        {label}
      </label>

      <div className="relative">

        <Icon
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A58C76]"
        />

        <input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-[#E8DDD1] bg-[#FCFAF7] py-3 pl-10 pr-4 text-sm text-[#44362C] outline-none transition placeholder:text-[#B4A493] focus:border-[#A56B45] focus:ring-2 focus:ring-[#A56B45]/10"
        />
      </div>
    </div>
  );
}

// ==========================================
// TEXTAREA FIELD
// ==========================================

function TextAreaField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="space-y-2">

      <label className="block text-sm font-semibold text-[#5C4938]">
        {label}
      </label>

      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={4}
        className="w-full resize-none rounded-xl border border-[#E8DDD1] bg-[#FCFAF7] px-4 py-3 text-sm text-[#44362C] outline-none transition placeholder:text-[#B4A493] focus:border-[#A56B45] focus:ring-2 focus:ring-[#A56B45]/10"
      />
    </div>
  );
}

// ==========================================
// TOGGLE ROW
// ==========================================

function ToggleRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">

      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-[#4C3B2D]">
          {title}
        </h3>

        <p className="mt-1 text-xs leading-5 text-[#998675]">
          {description}
        </p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
          checked ? "bg-[#A56B45]" : "bg-[#D9CFC4]"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

// ==========================================
// INFO BOX
// ==========================================

function InfoBox({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-[#EFE5DB] bg-[#FAF7F3] p-4">

      <p className="text-xs font-medium text-[#A08A75]">
        {label}
      </p>

      <p className="mt-1.5 text-sm font-semibold text-[#4A392D]">
        {value}
      </p>
    </div>
  );
}

// ==========================================
// PASSWORD FIELD
// ==========================================

function PasswordField({
  label,
  value,
  showPassword,
  onToggle,
  onChange,
}: {
  label: string;
  value: string;
  showPassword: boolean;
  onToggle: () => void;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">

      <label className="block text-sm font-semibold text-[#5C4938]">
        {label}
      </label>

      <div className="relative">

        <Lock
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A58C76]"
        />

        <input
          type={showPassword ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={`Enter ${label.toLowerCase()}`}
          className="w-full rounded-xl border border-[#E8DDD1] bg-[#FCFAF7] py-3 pl-10 pr-12 text-sm text-[#44362C] outline-none transition placeholder:text-[#B4A493] focus:border-[#A56B45] focus:ring-2 focus:ring-[#A56B45]/10"
        />

        <button
          type="button"
          onClick={onToggle}
          aria-label={showPassword ? "Hide password" : "Show password"}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A58C76] transition hover:text-[#A56B45]"
        >
          {showPassword ? (
            <EyeOff size={17} />
          ) : (
            <Eye size={17} />
          )}
        </button>
      </div>
    </div>
  );
}

// ==========================================
// DIVIDER
// ==========================================

function Divider() {
  return (
    <div className="my-2 border-t border-[#EFE5DB]" />
  );
}