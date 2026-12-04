"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

import { account } from "@/lib/appwrite";
import "./login.css";

type EmployeeProfile = {
  user_id: string;
  full_name: string;
  email: string;
  role: "admin" | "employee";
  is_active: boolean;
};

type ProfileApiResponse = {
  success: boolean;
  message?: string;
  profile?: EmployeeProfile;
};

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [animationComplete, setAnimationComplete] = useState(false);

  // Login page animation
  useEffect(() => {
    const timer = setTimeout(() => {
      setAnimationComplete(true);
    }, 500);

    return () => clearTimeout(timer);
  }, []);

  // Login handler
  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");

    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);

    let sessionCreated = false;

    try {
      // 1. Remove any existing session
      try {
        await account.deleteSession("current");
      } catch {
        // No existing session - continue
      }

      // 2. Authenticate with Appwrite
      await account.createEmailPasswordSession(trimmedEmail, password);

      sessionCreated = true;

      // 3. Generate JWT
      const jwtResponse = await account.createJWT();

      // 4. Verify employee profile through backend
      const response = await fetch("/api/auth/profile", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${jwtResponse.jwt}`,
        },
        cache: "no-store",
      });

      // Safely parse API response
      const responseText = await response.text();

      let data: ProfileApiResponse;

      try {
        data = responseText
          ? (JSON.parse(responseText) as ProfileApiResponse)
          : { success: false, message: "Empty server response." };
      } catch {
        throw new Error("Invalid response received from server.");
      }

      // 5. Check API response
      if (!response.ok || !data.success || !data.profile) {
        try {
          await account.deleteSession("current");
        } catch {
          // Ignore cleanup errors
        }

        sessionCreated = false;

        setError(
          data.message || "Unable to verify your employee profile."
        );

        return;
      }

      const profile = data.profile;

      // 6. Check active status
      if (!profile.is_active) {
        try {
          await account.deleteSession("current");
        } catch {
          // Ignore cleanup errors
        }

        sessionCreated = false;

        setError(
          "Your account is inactive. Please contact the administrator."
        );

        return;
      }

      // 7. Role-based navigation
      if (profile.role === "admin") {
        router.replace("/admin");
        return;
      }

      if (profile.role === "employee") {
        router.replace("/employee");
        return;
      }

      // 8. Invalid role
      try {
        await account.deleteSession("current");
      } catch {
        // Ignore cleanup errors
      }

      sessionCreated = false;

      setError("Invalid account role. Please contact the administrator.");
    } catch (err) {
      console.error("Login error:", err);

      // Remove session if authentication/profile verification fails
      if (sessionCreated) {
        try {
          await account.deleteSession("current");
        } catch {
          // Ignore cleanup errors
        }
      }

      setError(
        err instanceof Error &&
          err.message === "Invalid response received from server."
          ? err.message
          : "Login failed. Please check your email and password."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="roc-login-page">
      {/* Animated Background */}
      <div className="login-background">
        <div className="login-bg-orb login-bg-orb-one" />
        <div className="login-bg-orb login-bg-orb-two" />
        <div className="login-bg-grid" />
      </div>

      {/* Main Container */}
      <div className="login-main-container">

        {/* LEFT SECTION */}
        <section className="login-visual-section">

          {/* Brand */}
          <div className="login-brand">
            <div className="brand-logo-mark">
              <span>R</span>
            </div>

            <div className="brand-name">
              <h1>
                ROC<span>DUERT</span>
              </h1>

              <p>SALES MONITORING</p>
            </div>
          </div>

          {/* Partnership Animation */}
          <div className="partnership-scene">
            <div className="scene-circle scene-circle-one" />
            <div className="scene-circle scene-circle-two" />
            <div className="scene-circle scene-circle-three" />

            {/* Left Person */}
            <div className="business-person person-left">
              <div className="person-head">
                <div className="person-hair" />
              </div>

              <div className="person-body">
                <div className="person-arm person-arm-left" />
                <div className="person-arm person-arm-right" />
              </div>
            </div>

            {/* Right Person */}
            <div className="business-person person-right">
              <div className="person-head">
                <div className="person-hair" />
              </div>

              <div className="person-body">
                <div className="person-arm person-arm-left" />
                <div className="person-arm person-arm-right" />
              </div>
            </div>

            {/* Handshake */}
            <div className="handshake-area">
              <div className="handshake-glow" />

              <div className="handshake-icon">
                <svg
                  viewBox="0 0 180 130"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  {/* Left arm */}
                  <path
                    d="M15 70 L55 38 L78 58 L56 82 L35 97 Z"
                    fill="#8FA9D8"
                  />

                  {/* Right arm */}
                  <path
                    d="M165 70 L125 38 L102 58 L124 82 L145 97 Z"
                    fill="#D3A783"
                  />

                  {/* Left sleeve */}
                  <path
                    d="M18 68 L40 48 L61 69 L40 90 Z"
                    fill="#4269A8"
                  />

                  {/* Right sleeve */}
                  <path
                    d="M162 68 L140 48 L119 69 L140 90 Z"
                    fill="#B68C66"
                  />

                  {/* Hands */}
                  <g className="handshake-hands">
                    <path
                      d="M42 66 L65 48 L83 55 L95 49 L119 68 L108 82 L94 72 L84 83 L74 76 L64 85 Z"
                      fill="#E2B68E"
                    />

                    <path
                      d="M65 48 L82 58 L93 49 L106 58 L119 68 L108 82 L94 72 L84 83 L74 76 L64 85 L49 72 Z"
                      fill="#D6A77E"
                    />

                    <path
                      d="M72 64 L88 76"
                      stroke="#B98960"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />

                    <path
                      d="M82 59 L100 72"
                      stroke="#B98960"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />

                    <path
                      d="M92 55 L111 69"
                      stroke="#B98960"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                  </g>
                </svg>
              </div>
            </div>

            {/* Partnership Light */}
            <div className="partnership-light" />

            {/* Ground */}
            <div className="scene-ground" />
          </div>

          {/* Partnership Text */}
          <div
            className={`partnership-content ${
              animationComplete ? "partnership-content-visible" : ""
            }`}
          >
            <div className="partnership-label">
              <span className="partnership-label-line" />
              BUSINESS PARTNERSHIP
              <span className="partnership-label-line" />
            </div>

            <h2>
              Together we build.
              <br />
              <span>Forward we grow.</span>
            </h2>

            <p>
              Strong relationships. Smarter decisions.
              <br />
              Better business outcomes.
            </p>
          </div>

          {/* Visual Footer */}
          <div className="visual-footer">
            <div className="visual-footer-icon">
              <ShieldCheck size={16} />
            </div>

            <span>Built on trust. Driven by growth.</span>
          </div>
        </section>

        {/* RIGHT SECTION */}
        <section
          className={`login-form-section ${
            animationComplete ? "login-form-visible" : ""
          }`}
        >
          <div className="login-form-wrapper">

            {/* Mobile Brand */}
            <div className="login-mobile-brand">
              <div className="brand-logo-mark">
                <span>R</span>
              </div>

              <div className="brand-name">
                <h1>
                  ROC<span>DUERT</span>
                </h1>

                <p>SALES MONITORING</p>
              </div>
            </div>

            {/* Top Label */}
            <div className="login-top-label">
              <span className="login-status-dot" />
              SECURE ACCESS PORTAL
            </div>

            {/* Heading */}
            <div className="login-heading">
              <h2>Welcome back</h2>

              <p>
                Sign in to your account and continue
                <br className="desktop-break" />
                managing your business.
              </p>
            </div>

            {/* Login Form */}
            <form className="roc-login-form" onSubmit={handleLogin}>

              {/* Email */}
              <div className="login-field">
                <label htmlFor="email">Email address</label>

                <div className="login-input-wrapper">
                  <Mail className="login-input-icon" size={18} />

                  <input
                    id="email"
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              {/* Password */}
              <div className="login-field">
                <div className="password-label-row">
                  <label htmlFor="password">Password</label>
                </div>

                <div className="login-input-wrapper">
                  <LockKeyhole className="login-input-icon" size={18} />

                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                    disabled={loading}
                  />

                  {/* Show / Hide Password */}
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    disabled={loading}
                  >
                    {showPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </div>

              {/* Error */}
              {error && (
                <div className="login-error" role="alert">
                  <span className="login-error-dot" />
                  {error}
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                className="login-submit-button"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="login-spinner" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in to your account
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>

            {/* Security Note */}
            <div className="login-security-note">
              <LockKeyhole size={14} />

              <span>
                Your account is protected with secure authentication.
              </span>
            </div>

            {/* Copyright */}
            <div className="login-copyright">
              © {new Date().getFullYear()} Rocduert. All rights reserved.
            </div>

          </div>
        </section>
      </div>
    </main>
  );
}