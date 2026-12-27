"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";

export interface KnownTeacherInfo {
  id: string;
  teacherCode: string;
  fullName: string;
  mobileNumber: string;
}

export function StaffLoginForm({
  initialKnownTeacher = null,
  teacherRegistrationOpen = true,
  validInviteToken = null,
  inviteTeacherName = null,
  inviteExpired = false,
}: {
  initialKnownTeacher?: KnownTeacherInfo | null;
  teacherRegistrationOpen?: boolean;
  validInviteToken?: string | null;
  inviteTeacherName?: string | null;
  inviteExpired?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab =
    !validInviteToken && searchParams.get("tab") === "admin" ? "admin" : "teacher";

  const [mode, setMode] = useState<"teacher" | "admin">(initialTab);
  const [knownTeacher, setKnownTeacher] = useState<KnownTeacherInfo | null>(
    initialKnownTeacher
  );

  // Teacher flow states:
  // - If validInviteToken -> jump directly to "set_pin" (Admin personal invite link!)
  // - If knownTeacher exists in DB -> "known_pin" (asks ONLY for Personal PIN!)
  // - Otherwise -> "other_device_pin" (Mobile/ID + Personal PIN)
  const [teacherStep, setTeacherStep] = useState<
    "known_pin" | "first_password" | "set_pin" | "other_device_pin"
  >(
    validInviteToken
      ? "set_pin"
      : initialKnownTeacher
        ? "known_pin"
        : "other_device_pin"
  );

  const [schoolPassword, setSchoolPassword] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [identifierInput, setIdentifierInput] = useState("");

  // Admin fields
  const [email, setEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");

  const [showSecret, setShowSecret] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleTeacherSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    // 1. Returning teacher recognized by Database -> PIN only
    if (teacherStep === "known_pin" && knownTeacher) {
      if (pinInput.trim().length < 4) {
        setError("Please enter your Personal Teacher PIN.");
        return;
      }
      setLoading(true);
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "teacher",
            step: "pin_login",
            teacherId: knownTeacher.id,
            pin: pinInput.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Incorrect Personal Teacher PIN.");
          setLoading(false);
          return;
        }
        router.push(data.redirectTo);
      } catch {
        setError("Network error. Please try again.");
        setLoading(false);
      }
      return;
    }

    // 2. Returning teacher signing in on another phone -> Mobile/ID + Personal PIN
    if (teacherStep === "other_device_pin") {
      if (identifierInput.trim().length < 4) {
        setError("Please enter your registered 10-digit Mobile Number or Teacher ID.");
        return;
      }
      if (pinInput.trim().length < 4) {
        setError("Please enter your Personal Teacher PIN.");
        return;
      }
      setLoading(true);
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "teacher",
            step: "pin_login",
            identifier: identifierInput.trim(),
            pin: pinInput.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Invalid Mobile Number or Personal PIN.");
          setLoading(false);
          return;
        }
        router.push(data.redirectTo);
      } catch {
        setError("Network error. Please try again.");
        setLoading(false);
      }
      return;
    }

    // 3. First-Ever Time Teacher Step 1 -> Verify Main School Teacher Access Password
    if (teacherStep === "first_password") {
      if (schoolPassword.trim().length < 4) {
        setError("Please enter the School Teacher Access Password.");
        return;
      }
      setLoading(true);
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "teacher",
            step: "verify_password",
            password: schoolPassword.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(
            data.error ||
              "Invalid School Teacher Access Password. Only authorized EMPHSS faculty can proceed."
          );
          setLoading(false);
          return;
        }
        setLoading(false);
        setShowSecret(false);
        setTeacherStep("set_pin");
      } catch {
        setError("Network error. Please try again.");
        setLoading(false);
      }
      return;
    }

    // 4. First-Ever Time Teacher Step 2 -> Set Personal PIN + Confirm Personal PIN
    if (teacherStep === "set_pin") {
      if (newPin.trim().length < 4 || newPin.trim().length > 32) {
        setError("Personal Teacher PIN must be between 4 and 32 characters.");
        return;
      }
      if (newPin.trim() !== confirmPin.trim()) {
        setError(
          "Set PIN and Confirm PIN do not match. Please enter the exact same PIN in both boxes."
        );
        return;
      }
      setLoading(true);
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            validInviteToken
              ? {
                  mode: "teacher",
                  step: "invite_setup_pin",
                  inviteToken: validInviteToken,
                  newPin: newPin.trim(),
                  confirmPin: confirmPin.trim(),
                }
              : {
                  mode: "teacher",
                  step: "setup_pin",
                  password: schoolPassword.trim(),
                  newPin: newPin.trim(),
                  confirmPin: confirmPin.trim(),
                }
          ),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Unable to save your Personal PIN.");
          setLoading(false);
          return;
        }
        router.push(data.redirectTo);
      } catch {
        setError("Network error. Please try again.");
        setLoading(false);
      }
    }
  }

  async function handleAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "admin",
          email,
          password: adminPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid admin email or password.");
        setLoading(false);
        return;
      }
      router.push(data.redirectTo);
    } catch {
      setError("Network error. Please check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0F2942] to-[#173E63] px-5 py-4 text-center text-white sm:px-6 sm:py-5">
          <div className="mx-auto h-12 w-12 overflow-hidden rounded-full drop-shadow-md sm:h-14 sm:w-14">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/emphss-crest-v3.png?v=5"
              alt="EMPHSS Bawli Royal Crest"
              className="h-full w-full object-contain"
            />
          </div>
          <h1 className="font-heading mt-2 text-lg font-extrabold sm:text-xl">
            EMPHSS Staff &amp; Admin Portal
          </h1>
          <p className="mt-0.5 text-[11.5px] text-slate-300">
            Authorized school faculty and administration access only
          </p>
        </div>

        {/* Role Switcher Tabs */}
        <div className="grid grid-cols-2 gap-1.5 border-b border-slate-100 bg-slate-50/80 p-2.5">
          <button
            type="button"
            onClick={() => {
              setMode("teacher");
              setError("");
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold whitespace-nowrap transition-all sm:text-sm ${
              mode === "teacher"
                ? "bg-[#0F2942] text-white shadow-sm"
                : "text-slate-600 hover:bg-white hover:text-[#0F2942]"
            }`}
          >
            <Users className="h-4 w-4 shrink-0 text-amber-400" />
            <span>Teacher Login</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("admin");
              setError("");
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold whitespace-nowrap transition-all sm:text-sm ${
              mode === "admin"
                ? "bg-[#0F2942] text-white shadow-sm"
                : "text-slate-600 hover:bg-white hover:text-[#0F2942]"
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0 text-amber-400" />
            <span>Admin Login</span>
          </button>
        </div>

        {mode === "teacher" ? (
          <form onSubmit={handleTeacherSubmit} className="space-y-3.5 p-4 sm:p-5">
            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 sm:text-sm">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {/* VIEW 1: Returning Teacher Recognized in Database (After Sign Out) -> Ask ONLY for Personal PIN */}
            {teacherStep === "known_pin" && knownTeacher && (
              <>
                <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                    <UserCheck className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-extrabold tracking-wide text-emerald-800 uppercase">
                        Verified Teacher
                      </span>
                      <span className="rounded-md bg-[#0F2942] px-1.5 py-0.5 font-mono text-[10px] font-extrabold whitespace-nowrap text-amber-300">
                        {knownTeacher.teacherCode}
                      </span>
                    </div>
                    <p className="font-heading mt-0.5 truncate text-sm font-extrabold text-[#0F2942]">
                      {knownTeacher.fullName}
                    </p>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                    <KeyRound className="h-4 w-4 text-slate-400" />
                    Enter Your Personal Teacher PIN
                  </label>
                  <div className="relative">
                    <input
                      type={showSecret ? "text" : "password"}
                      required
                      autoFocus
                      minLength={4}
                      maxLength={32}
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="Enter your Personal Teacher PIN"
                      className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-11 pl-4 text-sm text-slate-900 outline-none focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/15"
                    />
                    <button
                      type="button"
                      aria-label={showSecret ? "Hide PIN" : "Show PIN"}
                      onClick={() => setShowSecret((p) => !p)}
                      className="absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-400 hover:text-slate-700"
                    >
                      {showSecret ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-3 text-sm font-bold text-white shadow-md transition-all hover:bg-[#163B5E] disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Signing In...
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4 text-amber-400" />
                      Sign In with Personal PIN
                    </>
                  )}
                </button>

                <div className="border-t border-slate-100 pt-3 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setKnownTeacher(null);
                      setPinInput("");
                      setError("");
                      setTeacherStep("other_device_pin");
                    }}
                    className="text-xs font-semibold text-slate-500 hover:text-[#0F2942] hover:underline"
                  >
                    Not {knownTeacher.fullName}? Switch Teacher Account
                  </button>
                </div>
              </>
            )}

            {/* VIEW 2: First-Ever Time Visiting Portal -> Ask for Main School Teacher Access Password */}
            {teacherStep === "first_password" && (
              <>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                    <KeyRound className="h-4 w-4 text-slate-400" />
                    Teacher Access Password
                  </label>
                  <div className="relative">
                    <input
                      type={showSecret ? "text" : "password"}
                      required
                      value={schoolPassword}
                      onChange={(e) => setSchoolPassword(e.target.value)}
                      placeholder="Enter school teacher access password"
                      className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-11 pl-4 text-sm text-slate-900 outline-none focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/15"
                    />
                    <button
                      type="button"
                      aria-label={showSecret ? "Hide password" : "Show password"}
                      onClick={() => setShowSecret((p) => !p)}
                      className="absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-400 hover:text-slate-700"
                    >
                      {showSecret ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    First-time faculty members: enter the official School Teacher
                    Password to set your Personal PIN &amp; create your Teacher ID.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-3 text-sm font-bold text-white shadow-md transition-all hover:bg-[#163B5E] disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Verifying Password...
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4 text-amber-400" />
                      Continue to Set Personal PIN
                    </>
                  )}
                </button>

                <div className="border-t border-slate-100 pt-3 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setPinInput("");
                      setTeacherStep("other_device_pin");
                    }}
                    className="text-xs font-bold text-[#0F2942] hover:underline"
                  >
                    Already created your Teacher ID? Sign in with PIN →
                  </button>
                </div>
              </>
            )}

            {/* VIEW 3: First-Ever Time Step 2 -> Set Personal PIN & Confirm Personal PIN */}
            {teacherStep === "set_pin" && (
              <>
                <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-bold">
                      {validInviteToken
                        ? `Personal Faculty Invite${inviteTeacherName ? ` — Welcome, ${inviteTeacherName}!` : " Verified!"}`
                        : "Teacher Password Verified! Now Create Your Personal PIN"}
                    </p>
                    <p className="mt-0.5 text-emerald-800">
                      Set your private PIN below to create your official EMPHSS
                      Teacher ID. From next time onwards, sign in normally using
                      only this Personal PIN.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700 uppercase">
                    Set Personal Teacher PIN * (4–32 characters)
                  </label>
                  <input
                    type={showSecret ? "text" : "password"}
                    required
                    autoFocus
                    minLength={4}
                    maxLength={32}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="Create your private PIN (e.g. 4–8 digits)"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/15"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700 uppercase">
                    Confirm Personal Teacher PIN *
                  </label>
                  <input
                    type={showSecret ? "text" : "password"}
                    required
                    minLength={4}
                    maxLength={32}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value)}
                    placeholder="Re-enter the exact same PIN to confirm"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/15"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-3 text-sm font-bold text-white shadow-md transition-all hover:bg-[#163B5E] disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving PIN...
                    </>
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4 text-amber-400" />
                      Save PIN &amp; Create Teacher ID
                    </>
                  )}
                </button>
              </>
            )}

            {/* VIEW 4: Existing Teacher on a New Phone -> Mobile/Teacher ID + Personal PIN */}
            {teacherStep === "other_device_pin" && (
              <>
                {inviteExpired && (
                  <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>
                      This teacher invite link has expired or was revoked. Please
                      ask the School Admin for a fresh Personal Invite Link.
                    </span>
                  </div>
                )}
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700 uppercase">
                    Registered Mobile Number or Teacher ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={identifierInput}
                    onChange={(e) => setIdentifierInput(e.target.value)}
                    placeholder="e.g., 9876543210 or EMPHSS-T01"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/15"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700 uppercase">
                    Your Personal Teacher PIN *
                  </label>
                  <div className="relative">
                    <input
                      type={showSecret ? "text" : "password"}
                      required
                      minLength={4}
                      maxLength={32}
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="Enter your Personal Teacher PIN"
                      className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-11 pl-4 text-sm text-slate-900 outline-none focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/15"
                    />
                    <button
                      type="button"
                      aria-label={showSecret ? "Hide PIN" : "Show PIN"}
                      onClick={() => setShowSecret((p) => !p)}
                      className="absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-400 hover:text-slate-700"
                    >
                      {showSecret ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-3 text-sm font-bold text-white shadow-md transition-all hover:bg-[#163B5E] disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Signing In...
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4 text-amber-400" />
                      Sign In with Personal PIN
                    </>
                  )}
                </button>

                <div className="border-t border-slate-100 pt-3 text-center">
                  {teacherRegistrationOpen ? (
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setTeacherStep("first_password");
                      }}
                      className="text-xs font-semibold text-slate-500 hover:text-[#0F2942] hover:underline"
                    >
                      ← First-time Teacher? Use Teacher Access Password
                    </button>
                  ) : (
                    <p className="text-[11px] font-semibold text-slate-500">
                      New Teacher Registration is closed by Admin. Registered
                      faculty members can sign in above with their Personal PIN.
                    </p>
                  )}
                </div>
              </>
            )}
          </form>
        ) : (
          /* ADMIN LOGIN FORM */
          <form onSubmit={handleAdminSubmit} className="space-y-4 p-6">
            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 sm:text-sm">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@emphss.edu.in"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/15"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                <KeyRound className="h-4 w-4 text-slate-400" />
                Admin Password
              </label>
              <div className="relative">
                <input
                  type={showSecret ? "text" : "password"}
                  required
                  minLength={4}
                  maxLength={128}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-11 pl-4 text-sm text-slate-900 outline-none focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/15"
                />
                <button
                  type="button"
                  aria-label={showSecret ? "Hide password" : "Show password"}
                  onClick={() => setShowSecret((p) => !p)}
                  className="absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-400 hover:text-slate-700"
                >
                  {showSecret ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-3.5 text-sm font-bold text-white shadow-md transition-all hover:bg-[#163B5E] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4 text-amber-400" />
                  Sign In to Admin Panel
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
