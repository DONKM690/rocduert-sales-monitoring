"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, ElementType } from "react";
import EmployeeDashboardLayout from "@/components/layout/EmployeeDashboardLayout";
import { account } from "@/lib/appwrite";

import {
  UserRound,
  Bell,
  ShieldCheck,
  Save,
  RotateCcw,
  Mail,
  Phone,
  MapPin,
  Lock,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Camera,
  Upload,
  X,
  Sparkles,
} from "lucide-react";

const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

type SettingsData = {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  avatar: string;
  emailNotifications: boolean;
  followUpNotifications: boolean;
  taskNotifications: boolean;
  targetNotifications: boolean;
  announcementNotifications: boolean;
  performanceNotifications: boolean;
  twoFactorEnabled: boolean;
};

const defaultSettings: SettingsData = {
  fullName: "Employee",
  email: "employee@rocduert.com",
  phone: "",
  location: "",
  avatar: "",
  emailNotifications: true,
  followUpNotifications: true,
  taskNotifications: true,
  targetNotifications: true,
  announcementNotifications: true,
  performanceNotifications: true,
  twoFactorEnabled: false,
};

type Tab = "profile" | "notifications" | "security";

type InputFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  type?: string;
  icon: ElementType;
  readOnly?: boolean;
};

type ToggleProps = {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
};

function InputField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  icon: Icon,
  readOnly = false,
}: InputFieldProps) {
  return (
    <div className="space-y-2">
      <label className="text-sm font-semibold text-[#43516A]">{label}</label>
      <div className="relative">
        <Icon
          size={17}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C9AB0]"
        />
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          readOnly={readOnly}
          className={`h-11 w-full rounded-xl border border-[#E0E6F0] bg-[#FBFCFE] pl-10 pr-4 text-sm text-[#35445E] outline-none transition focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10 ${
            readOnly ? "cursor-not-allowed bg-[#F1F3F7] text-[#8995A8]" : ""
          }`}
        />
      </div>
    </div>
  );
}

function Toggle({
  label,
  description,
  checked,
  onChange,
}: ToggleProps) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[#EAEFF7] py-4 last:border-0">
      <div>
        <p className="text-sm font-semibold text-[#35445E]">{label}</p>
        <p className="mt-1 text-xs leading-relaxed text-[#8995A8]">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${
          checked ? "bg-[#5478C8]" : "bg-[#D5DCE8]"
        }`}
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-all ${
            checked ? "left-6" : "left-1"
          }`}
        />
      </button>
    </div>
  );
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "E";
  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export default function EmployeeSettingsPage() {
  const [settings, setSettings] = useState<SettingsData>(defaultSettings);
  const [activeTab, setActiveTab] = useState<Tab>("profile");
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [passwordUpdating, setPasswordUpdating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const loadSettings = async () => {
    const { jwt } = await account.createJWT();

    const response = await fetch("/api/employee/settings", {
      method: "GET",
      headers: { Authorization: `Bearer ${jwt}` },
      cache: "no-store",
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to load settings.");
    }

    setSettings({
      ...defaultSettings,
      ...result.profile,
      ...result.notifications,
      avatar: result.profile?.avatar || "",
      twoFactorEnabled: result.security?.twoFactorEnabled ?? false,
    });
  };

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      try {
        const { jwt } = await account.createJWT();
        const response = await fetch("/api/employee/settings", {
          method: "GET",
          headers: { Authorization: `Bearer ${jwt}` },
          cache: "no-store",
        });
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load settings.");
        }

        if (mounted) {
          setSettings({
            ...defaultSettings,
            ...result.profile,
            ...result.notifications,
            avatar: result.profile?.avatar || "",
            twoFactorEnabled: result.security?.twoFactorEnabled ?? false,
          });
        }
      } catch (error) {
        console.error("Load employee settings error:", error);
        if (mounted) {
          alert(
            error instanceof Error
              ? error.message
              : "Unable to load your settings. Please sign in again."
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const updateSetting = <K extends keyof SettingsData>(
    key: K,
    value: SettingsData[K]
  ) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const { jwt } = await account.createJWT();

      const response = await fetch("/api/employee/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwt}`,
        },
        body: JSON.stringify({
          profile: {
            fullName: settings.fullName,
            phone: settings.phone,
            location: settings.location,
          },
          notifications: {
            emailNotifications: settings.emailNotifications,
            followUpNotifications: settings.followUpNotifications,
            taskNotifications: settings.taskNotifications,
            targetNotifications: settings.targetNotifications,
            announcementNotifications: settings.announcementNotifications,
            performanceNotifications: settings.performanceNotifications,
          },
        }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save settings.");
      }

      setSettings((previous) => ({
        ...previous,
        ...result.profile,
        ...result.notifications,
        avatar: previous.avatar,
        twoFactorEnabled: false,
      }));

      setSaved(true);
      window.setTimeout(() => setSaved(false), 3000);
    } catch (error) {
      console.error("Save employee settings error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Unable to save settings. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    try {
      const { jwt } = await account.createJWT();

      const response = await fetch("/api/employee/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwt}`,
        },
        body: JSON.stringify({
          profile: {
            fullName: settings.fullName,
            phone: settings.phone,
            location: "",
          },
          notifications: {
            emailNotifications: defaultSettings.emailNotifications,
            followUpNotifications: defaultSettings.followUpNotifications,
            taskNotifications: defaultSettings.taskNotifications,
            targetNotifications: defaultSettings.targetNotifications,
            announcementNotifications: defaultSettings.announcementNotifications,
            performanceNotifications: defaultSettings.performanceNotifications,
          },
        }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to reset settings.");
      }

      setSettings((previous) => ({
        ...previous,
        ...result.profile,
        ...result.notifications,
        avatar: previous.avatar,
        twoFactorEnabled: false,
      }));

      setShowResetModal(false);
      setAvatarError("");
      setSaved(true);
      window.setTimeout(() => setSaved(false), 3000);
    } catch (error) {
      console.error("Reset employee settings error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Unable to reset settings. Please try again."
      );
    }
  };

  const handleAvatarChange = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setAvatarError("Please select a JPG, PNG or WEBP image.");
      event.target.value = "";
      return;
    }

    if (file.size === 0 || file.size > MAX_AVATAR_SIZE) {
      setAvatarError("Profile photo must be 2 MB or smaller.");
      event.target.value = "";
      return;
    }

    try {
      setAvatarUploading(true);
      setAvatarError("");

      const { jwt } = await account.createJWT();
      const formData = new FormData();
      formData.append("avatar", file);

      const response = await fetch("/api/employee/settings/avatar", {
        method: "POST",
        headers: { Authorization: `Bearer ${jwt}` },
        body: formData,
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to upload profile photo.");
      }

      await loadSettings();
      setAvatarError("");
      alert("Profile photo uploaded successfully!");
    } catch (error) {
      console.error("Avatar upload error:", error);
      setAvatarError(
        error instanceof Error
          ? error.message
          : "Unable to upload profile photo. Please try again."
      );
    } finally {
      setAvatarUploading(false);
      event.target.value = "";
    }
  };

  const handleRemoveAvatar = async () => {
    if (!settings.avatar || avatarUploading) return;

    const confirmed = window.confirm(
      "Are you sure you want to remove your profile photo?"
    );
    if (!confirmed) return;

    try {
      setAvatarUploading(true);
      setAvatarError("");

      const { jwt } = await account.createJWT();
      const response = await fetch("/api/employee/settings/avatar", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${jwt}` },
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to remove profile photo.");
      }

      setSettings((previous) => ({ ...previous, avatar: "" }));
      setAvatarError("");
      alert("Profile photo removed successfully!");
    } catch (error) {
      console.error("Remove avatar error:", error);
      setAvatarError(
        error instanceof Error
          ? error.message
          : "Unable to remove profile photo."
      );
    } finally {
      setAvatarUploading(false);
    }
  };

  const profileFields: {
    key: "fullName" | "email" | "phone" | "location";
    label: string;
  }[] = [
    { key: "fullName", label: "Full name" },
    { key: "email", label: "Email address" },
    { key: "phone", label: "Phone number" },
    { key: "location", label: "Location" },
  ];

  const completedFields = profileFields.filter(({ key }) =>
    settings[key].trim().length > 0
  ).length;
  const completion = Math.round(
    (completedFields / profileFields.length) * 100
  );
  const missingFields = profileFields
    .filter(({ key }) => !settings[key].trim())
    .map(({ label }) => label);

  const handlePasswordChange = async () => {
    if (passwordUpdating) return;

    if (
      !passwordData.currentPassword ||
      !passwordData.newPassword ||
      !passwordData.confirmPassword
    ) {
      alert("Please fill all password fields.");
      return;
    }

    if (passwordData.newPassword.length < 8) {
      alert("New password must contain at least 8 characters.");
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      alert("New password and confirm password do not match.");
      return;
    }

    if (passwordData.currentPassword === passwordData.newPassword) {
      alert("Your new password must be different from your current password.");
      return;
    }

    try {
      setPasswordUpdating(true);

      await account.updatePassword(
        passwordData.newPassword,
        passwordData.currentPassword
      );

      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setShowPassword(false);

      alert("Your password has been updated successfully.");
    } catch (error: unknown) {
      console.error("Change employee password error:", error);

      const message =
        error instanceof Error ? error.message : "Unable to update password.";

      if (
        message.toLowerCase().includes("password") &&
        (message.toLowerCase().includes("invalid") ||
          message.toLowerCase().includes("incorrect") ||
          message.toLowerCase().includes("wrong"))
      ) {
        alert("Current password is incorrect. Please check and try again.");
      } else {
        alert(message || "Unable to update password. Please try again.");
      }
    } finally {
      setPasswordUpdating(false);
    }
  };

  const tabs: {
    id: Tab;
    label: string;
    description: string;
    icon: ElementType;
  }[] = [
    {
      id: "profile",
      label: "My Profile",
      description: "Personal information",
      icon: UserRound,
    },
    {
      id: "notifications",
      label: "Notifications",
      description: "Manage alerts",
      icon: Bell,
    },
    {
      id: "security",
      label: "Security",
      description: "Account protection",
      icon: ShieldCheck,
    },
  ];

  if (loading) {
    return (
      <EmployeeDashboardLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-[#5478C8] border-t-transparent" />
        </div>
      </EmployeeDashboardLayout>
    );
  }

  return (
    <EmployeeDashboardLayout>
      <div className="min-h-screen bg-[#F7F5EF] p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="mb-2 flex items-center gap-2 text-[#5478C8]">
                <UserRound size={18} />
                <span className="text-xs font-bold uppercase tracking-[0.15em]">
                  Personal Workspace
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[#35445E] sm:text-3xl">
                Settings
              </h1>
              <p className="mt-1 text-sm text-[#8995A8]">
                Manage your profile, notifications and account security.
              </p>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowResetModal(true)}
                className="flex h-10 items-center justify-center gap-2 rounded-xl border border-[#DFE5EF] bg-white px-4 text-sm font-semibold text-[#71809A] transition hover:bg-[#F1F4F9]"
              >
                <RotateCcw size={15} />
                Reset
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="flex h-10 items-center justify-center gap-2 rounded-xl bg-[#5478C8] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4266B5] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Save size={16} />
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>

          {saved && (
            <div className="flex items-center gap-3 rounded-xl border border-[#D2E9D7] bg-[#EDF8EF] p-4 text-[#477B54]">
              <CheckCircle2 size={19} />
              <div>
                <p className="text-sm font-semibold">
                  Settings saved successfully!
                </p>
                <p className="mt-0.5 text-xs">
                  Your changes have been saved to your employee account.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[250px_1fr]">
            <aside className="h-fit rounded-2xl border border-[#E7EAF0] bg-white p-3 shadow-sm">
              <div className="mb-2 px-3 py-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#9AA5B6]">
                  Settings Menu
                </p>
              </div>
              <div className="space-y-1">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      type="button"
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${
                        active
                          ? "bg-[#EDF2FC] text-[#5478C8]"
                          : "text-[#7F8BA0] hover:bg-[#F7F8FB]"
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                          active ? "bg-white" : "bg-[#F3F5F9]"
                        }`}
                      >
                        <Icon size={18} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">{tab.label}</p>
                        <p className="mt-0.5 text-[11px] text-[#9AA5B6]">
                          {tab.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            <div className="space-y-6">
              {activeTab === "profile" && (
                <div className="overflow-hidden rounded-2xl border border-[#E7EAF0] bg-white shadow-sm">
                  <div className="border-b border-[#EAEFF7] p-5 sm:p-6">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDF2FC] text-[#5478C8]">
                        <UserRound size={20} />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold text-[#35445E]">
                          My Profile
                        </h2>
                        <p className="mt-1 text-xs text-[#8995A8]">
                          Update your personal information.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6 p-5 sm:p-6">
                    <div className="flex flex-col gap-5 rounded-xl bg-[#F7F8FB] p-4 sm:flex-row sm:items-center">
                      <div className="relative h-20 w-20 shrink-0">
                        {settings.avatar ? (
                          <Image
                            src={settings.avatar}
                            alt="Employee profile"
                            width={80}
                            height={80}
                            unoptimized
                            className="h-20 w-20 rounded-2xl border-2 border-white object-cover shadow-sm"
                          />
                        ) : (
                          <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#5478C8] text-2xl font-bold text-white shadow-sm">
                            {getInitials(settings.fullName)}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          aria-label="Upload profile photo"
                          disabled={avatarUploading}
                          className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#5478C8] text-white shadow-sm transition hover:bg-[#4266B5] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <Camera size={15} />
                        </button>
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className="font-bold text-[#35445E]">
                          {settings.fullName || "Employee"}
                        </h3>
                        <p className="mt-1 text-xs text-[#8995A8]">
                          Employee Account · Profile photo
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={avatarUploading}
                            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#DCE4F2] bg-white px-3 text-xs font-semibold text-[#5478C8] transition hover:bg-[#EDF2FC] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <Upload size={14} />
                            {avatarUploading ? "Uploading..." : "Upload photo"}
                          </button>

                          {settings.avatar && (
                            <button
                              type="button"
                              onClick={handleRemoveAvatar}
                              disabled={avatarUploading}
                              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#E7EAF0] bg-white px-3 text-xs font-semibold text-[#7F8BA0] transition hover:bg-[#F7F8FB] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              <X size={14} />
                              {avatarUploading ? "Please wait..." : "Remove"}
                            </button>
                          )}

                          <span className="text-[11px] text-[#9AA5B6]">
                            JPG, PNG or WEBP · Max 2 MB
                          </span>
                        </div>

                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleAvatarChange}
                          disabled={avatarUploading}
                          className="hidden"
                        />

                        {avatarError && (
                          <p className="mt-2 text-xs font-medium text-rose-600">
                            {avatarError}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#E3EAF7] bg-gradient-to-r from-[#F7F9FE] to-white p-5">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div>
                          <div className="flex items-center gap-2">
                            <Sparkles size={17} className="text-[#5478C8]" />
                            <h3 className="text-sm font-bold text-[#35445E]">
                              Profile Completion
                            </h3>
                          </div>
                          <p className="mt-1 text-xs text-[#8995A8]">
                            Complete your details to keep your employee profile up to date.
                          </p>
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="text-2xl font-bold text-[#5478C8]">
                            {completion}%
                          </p>
                          <p className="text-[11px] font-semibold text-[#8995A8]">
                            {completedFields} of {profileFields.length} details completed
                          </p>
                        </div>
                      </div>
                      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#E7ECF5]">
                        <div
                          className="h-full rounded-full bg-[#5478C8] transition-all duration-500"
                          style={{ width: `${completion}%` }}
                        />
                      </div>
                      {missingFields.length > 0 ? (
                        <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#F1E4C8] bg-[#FFFBF1] p-3">
                          <AlertCircle
                            size={16}
                            className="mt-0.5 shrink-0 text-[#C18A35]"
                          />
                          <p className="text-xs leading-relaxed text-[#8D713E]">
                            <span className="font-bold">Still missing: </span>
                            {missingFields.join(", ")}. Fill in these fields to reach 100%.
                          </p>
                        </div>
                      ) : (
                        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#D2E9D7] bg-[#EDF8EF] p-3 text-[#477B54]">
                          <CheckCircle2 size={16} />
                          <p className="text-xs font-semibold">
                            Great! Your profile is 100% complete.
                          </p>
                        </div>
                      )}
                    </div>

                    <InputField
                      label="Full Name"
                      value={settings.fullName}
                      onChange={(value) => updateSetting("fullName", value)}
                      placeholder="Enter your full name"
                      icon={UserRound}
                    />

                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                      <InputField
                        label="Email Address"
                        value={settings.email}
                        onChange={(value) => updateSetting("email", value)}
                        placeholder="employee@example.com"
                        type="email"
                        icon={Mail}
                        readOnly
                      />
                      <InputField
                        label="Phone Number"
                        value={settings.phone}
                        onChange={(value) => updateSetting("phone", value)}
                        placeholder="+91 XXXXX XXXXX"
                        icon={Phone}
                      />
                    </div>

                    <InputField
                      label="Location"
                      value={settings.location}
                      onChange={(value) => updateSetting("location", value)}
                      placeholder="Enter your location"
                      icon={MapPin}
                    />

                    <div className="rounded-xl border border-[#E6ECF7] bg-[#F7F9FD] p-4">
                      <p className="text-xs leading-relaxed text-[#7888A3]">
                        Your profile details, notification preferences and profile photo are connected to your employee account.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "notifications" && (
                <div className="overflow-hidden rounded-2xl border border-[#E7EAF0] bg-white shadow-sm">
                  <div className="border-b border-[#EAEFF7] p-5 sm:p-6">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDF2FC] text-[#5478C8]">
                        <Bell size={20} />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold text-[#35445E]">
                          Notification Preferences
                        </h2>
                        <p className="mt-1 text-xs text-[#8995A8]">
                          Choose the updates you want to receive.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-5 sm:p-6">
                    <div className="mb-4 rounded-xl bg-[#F7F8FB] p-4">
                      <h3 className="text-sm font-bold text-[#35445E]">
                        General Notifications
                      </h3>
                      <p className="mt-1 text-xs text-[#8995A8]">
                        Manage your general notification preferences.
                      </p>
                    </div>
                    <Toggle
                      label="Email Notifications"
                      description="Receive important updates through email."
                      checked={settings.emailNotifications}
                      onChange={(v) => updateSetting("emailNotifications", v)}
                    />

                    <div className="mb-4 mt-6 rounded-xl bg-[#F7F8FB] p-4">
                      <h3 className="text-sm font-bold text-[#35445E]">
                        Work Notifications
                      </h3>
                      <p className="mt-1 text-xs text-[#8995A8]">
                        Choose which work-related alerts you receive.
                      </p>
                    </div>
                    <Toggle
                      label="Follow-up Reminders"
                      description="Get reminders for upcoming client follow-ups."
                      checked={settings.followUpNotifications}
                      onChange={(v) => updateSetting("followUpNotifications", v)}
                    />
                    <Toggle
                      label="Task Notifications"
                      description="Receive reminders about assigned tasks and deadlines."
                      checked={settings.taskNotifications}
                      onChange={(v) => updateSetting("taskNotifications", v)}
                    />
                    <Toggle
                      label="Target Updates"
                      description="Get updates about your daily and weekly targets."
                      checked={settings.targetNotifications}
                      onChange={(v) => updateSetting("targetNotifications", v)}
                    />
                    <Toggle
                      label="Performance Updates"
                      description="Receive updates about your performance and achievements."
                      checked={settings.performanceNotifications}
                      onChange={(v) => updateSetting("performanceNotifications", v)}
                    />
                    <Toggle
                      label="Admin Announcements"
                      description="Receive important announcements from administrators."
                      checked={settings.announcementNotifications}
                      onChange={(v) => updateSetting("announcementNotifications", v)}
                    />
                  </div>
                </div>
              )}

              {activeTab === "security" && (
                <div className="space-y-6">
                  <div className="overflow-hidden rounded-2xl border border-[#E7EAF0] bg-white shadow-sm">
                    <div className="border-b border-[#EAEFF7] p-5 sm:p-6">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDF2FC] text-[#5478C8]">
                          <ShieldCheck size={20} />
                        </div>
                        <div>
                          <h2 className="text-lg font-bold text-[#35445E]">
                            Account Security
                          </h2>
                          <p className="mt-1 text-xs text-[#8995A8]">
                            Manage your account protection.
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-4 p-5 sm:p-6">
                      <Toggle
                        label="Two-Factor Authentication"
                        description="Add an additional layer of protection to your account."
                        checked={false}
                        onChange={() =>
                          alert("Two-factor authentication is not configured yet.")
                        }
                      />
                      <div className="flex items-start gap-3 rounded-xl border border-[#E6ECF7] bg-[#F7F9FD] p-4">
                        <ShieldCheck
                          size={19}
                          className="mt-0.5 shrink-0 text-[#5478C8]"
                        />
                        <div>
                          <p className="text-sm font-semibold text-[#35445E]">
                            Security Information
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#8995A8]">
                            These are currently demo security controls. Actual authentication and two-factor verification will be implemented during backend integration.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-2xl border border-[#E7EAF0] bg-white shadow-sm">
                    <div className="border-b border-[#EAEFF7] p-5 sm:p-6">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDF2FC] text-[#5478C8]">
                          <Lock size={20} />
                        </div>
                        <div>
                          <h2 className="text-lg font-bold text-[#35445E]">
                            Change Password
                          </h2>
                          <p className="mt-1 text-xs text-[#8995A8]">
                            Update your account password.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-5 p-5 sm:p-6">
                      <InputField
                        label="Current Password"
                        value={passwordData.currentPassword}
                        onChange={(v) =>
                          setPasswordData((prev) => ({
                            ...prev,
                            currentPassword: v,
                          }))
                        }
                        placeholder="Enter current password"
                        type="password"
                        icon={Lock}
                      />

                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-[#43516A]">
                          New Password
                        </label>
                        <div className="relative">
                          <input
                            type={showPassword ? "text" : "password"}
                            value={passwordData.newPassword}
                            onChange={(e) =>
                              setPasswordData((prev) => ({
                                ...prev,
                                newPassword: e.target.value,
                              }))
                            }
                            placeholder="Enter new password"
                            className="h-11 w-full rounded-xl border border-[#E0E6F0] bg-[#FBFCFE] px-4 pr-12 text-sm text-[#35445E] outline-none focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            aria-label={
                              showPassword ? "Hide new password" : "Show new password"
                            }
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C9AB0]"
                          >
                            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                          </button>
                        </div>
                      </div>

                      <InputField
                        label="Confirm New Password"
                        value={passwordData.confirmPassword}
                        onChange={(v) =>
                          setPasswordData((prev) => ({
                            ...prev,
                            confirmPassword: v,
                          }))
                        }
                        placeholder="Confirm new password"
                        type="password"
                        icon={Lock}
                      />

                      <button
                        type="button"
                        onClick={handlePasswordChange}
                        disabled={passwordUpdating}
                        className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#5478C8] px-5 text-sm font-semibold text-white transition hover:bg-[#4266B5] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <ShieldCheck size={16} />
                        {passwordUpdating ? "Updating..." : "Update Password"}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E7EAF0] bg-white p-5 shadow-sm sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-bold text-[#35445E]">
                Save your preferences
              </h3>
              <p className="mt-1 text-xs text-[#8995A8]">
                Save your changes before leaving this page.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#5478C8] px-6 text-sm font-semibold text-white transition hover:bg-[#4266B5] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save size={16} />
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </div>

        {showResetModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#EDF2FC] text-[#5478C8]">
                <AlertCircle size={22} />
              </div>
              <h3 className="text-lg font-bold text-[#35445E]">
                Reset Settings?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#8995A8]">
                Your saved location will be cleared and notification preferences will return to their default values. Your employee name, email, phone number and profile photo will remain unchanged.
              </p>
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowResetModal(false)}
                  className="h-11 flex-1 rounded-xl border border-[#DFE5EF] text-sm font-semibold text-[#71809A] transition hover:bg-[#F7F8FB]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="h-11 flex-1 rounded-xl bg-[#5478C8] text-sm font-semibold text-white transition hover:bg-[#4266B5]"
                >
                  Reset Settings
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </EmployeeDashboardLayout>
  );
}