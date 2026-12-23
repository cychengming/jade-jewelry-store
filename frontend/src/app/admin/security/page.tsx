"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useStore } from "@/context/StoreContext";

interface AdminMeResponse {
  email: string;
  role: string;
  totpEnabled: boolean;
}

interface TotpSetupResponse {
  secret: string;
  otpauthUri: string;
  issuer: string;
  accountEmail: string;
}

export default function AdminSecurityPage() {
  const { auditLogs, refreshFromServer } = useStore();

  const [me, setMe] = useState<AdminMeResponse | null>(null);
  const [loadingMe, setLoadingMe] = useState(true);

  // TOTP enrollment state
  const [setupData, setSetupData] = useState<TotpSetupResponse | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [enableCode, setEnableCode] = useState("");
  const [totpBusy, setTotpBusy] = useState(false);
  const [totpMessage, setTotpMessage] = useState("");
  const [totpError, setTotpError] = useState("");

  // Disable 2FA state
  const [showDisableForm, setShowDisableForm] = useState(false);
  const [disablePassword, setDisablePassword] = useState("");
  const [disableCode, setDisableCode] = useState("");

  // Change password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMessage, setPwMessage] = useState("");
  const [pwError, setPwError] = useState("");

  const loadMe = async () => {
    setLoadingMe(true);
    try {
      const res = await fetch("/api/admin/auth/me", {
        credentials: "include",
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as AdminMeResponse;
        setMe(data);
      }
    } finally {
      setLoadingMe(false);
    }
  };

  useEffect(() => {
    void loadMe();
  }, []);

  const handleStartTotpSetup = async () => {
    setTotpError("");
    setTotpMessage("");
    setTotpBusy(true);
    try {
      const res = await fetch("/api/admin/auth/totp/setup", {
        method: "POST",
        credentials: "include",
      });
      const data = (await res.json()) as TotpSetupResponse & { error?: string };
      if (!res.ok) {
        setTotpError(data.error || "Unable to initiate 2FA setup.");
        return;
      }
      const dataUrl = await QRCode.toDataURL(data.otpauthUri, {
        width: 220,
        margin: 2,
      });
      setSetupData(data);
      setQrDataUrl(dataUrl);
      setEnableCode("");
    } catch {
      setTotpError("Network error while starting 2FA setup.");
    } finally {
      setTotpBusy(false);
    }
  };

  const handleEnableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setTotpError("");
    setTotpMessage("");
    setTotpBusy(true);
    try {
      const res = await fetch("/api/admin/auth/totp/enable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ totpCode: enableCode.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        detail?: string;
      };
      if (!res.ok) {
        setTotpError(data.detail || data.error || "Unable to enable 2FA.");
        return;
      }
      setSetupData(null);
      setQrDataUrl("");
      setEnableCode("");
      setTotpMessage(
        "Two-factor authentication is now enabled. Future logins will require your authenticator code."
      );
      await loadMe();
      await refreshFromServer();
    } catch {
      setTotpError("Network error while enabling 2FA.");
    } finally {
      setTotpBusy(false);
    }
  };

  const handleDisableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setTotpError("");
    setTotpMessage("");
    setTotpBusy(true);
    try {
      const res = await fetch("/api/admin/auth/totp/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          currentPassword: disablePassword,
          totpCode: disableCode.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        detail?: string;
      };
      if (!res.ok) {
        setTotpError(data.detail || data.error || "Unable to disable 2FA.");
        return;
      }
      setShowDisableForm(false);
      setDisablePassword("");
      setDisableCode("");
      setTotpMessage("Two-factor authentication has been disabled.");
      await loadMe();
      await refreshFromServer();
    } catch {
      setTotpError("Network error while disabling 2FA.");
    } finally {
      setTotpBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError("");
    setPwMessage("");

    if (newPassword.length < 12) {
      setPwError("New password must be at least 12 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("New password and confirmation do not match.");
      return;
    }

    setPwBusy(true);
    try {
      const res = await fetch("/api/admin/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        detail?: string;
      };
      if (!res.ok) {
        setPwError(data.detail || data.error || "Unable to update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwMessage("Password updated and hashed with BCrypt-12 in PostgreSQL.");
      await refreshFromServer();
    } catch {
      setPwError("Network error while changing password.");
    } finally {
      setPwBusy(false);
    }
  };

  const copySecret = () => {
    if (!setupData) return;
    void navigator.clipboard?.writeText(setupData.secret).catch(() => undefined);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 1800);
  };

  const authAuditLogs = auditLogs.filter((entry) =>
    entry.action.startsWith("ADMIN_")
  );

  return (
    <AdminShell>
      <div className="mx-auto max-w-4xl space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Admin Security & Two-Factor Authentication
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage authenticator 2FA (RFC 6238 TOTP), rotate your BCrypt-12
            password, and review recent admin authentication events.
          </p>
        </div>

        {/* Section 1: Two-Factor Authentication */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <KeyRound className="h-5 w-5 text-jade-800" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Two-Factor Authentication (TOTP 2FA)
                </h2>
                <p className="text-xs text-slate-500">
                  Signed in as{" "}
                  <span className="font-mono font-medium text-slate-700">
                    {me?.email || "..."}
                  </span>
                </p>
              </div>
            </div>

            {!loadingMe && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  me?.totpEnabled
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                {me?.totpEnabled ? (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>2FA Enabled</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>2FA Not Enabled</span>
                  </>
                )}
              </span>
            )}
          </div>

          {totpMessage && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-950">
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
              <span>{totpMessage}</span>
            </div>
          )}

          {totpError && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{totpError}</span>
            </div>
          )}

          {!loadingMe && !me?.totpEnabled && !setupData && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <p className="max-w-xl text-xs leading-relaxed text-slate-600">
                Protect catalog pricing, WeChat/WhatsApp settings, and Airwallex
                refund controls with Google Authenticator, 1Password, or Authy.
              </p>
              <button
                type="button"
                disabled={totpBusy}
                onClick={() => void handleStartTotpSetup()}
                className="inline-flex items-center gap-2 rounded-xl bg-jade-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-jade-800 disabled:opacity-60 cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>
                  {totpBusy ? "Preparing QR..." : "Set Up Authenticator App"}
                </span>
              </button>
            </div>
          )}

          {setupData && (
            <form
              onSubmit={handleEnableTotp}
              className="mt-5 grid grid-cols-1 gap-6 rounded-xl border border-slate-200 bg-slate-50/70 p-5 md:grid-cols-12"
            >
              <div className="flex flex-col items-center justify-center md:col-span-5">
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt="TOTP Authenticator QR Code"
                    className="h-48 w-48 rounded-xl border border-slate-200 bg-white p-2 shadow-xs"
                  />
                )}
                <p className="mt-2 text-center text-[11px] text-slate-500">
                  Scan with Google Authenticator, 1Password, or Authy
                </p>
              </div>

              <div className="space-y-4 md:col-span-7">
                <div>
                  <div className="text-xs font-semibold text-slate-700">
                    Manual Setup Key (Base32)
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <code className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 break-all">
                      {setupData.secret}
                    </code>
                    <button
                      type="button"
                      onClick={copySecret}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      {copiedSecret ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="totp-enable-code"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Enter 6-Digit Verification Code
                  </label>
                  <input
                    id="totp-enable-code"
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={6}
                    value={enableCode}
                    onChange={(e) =>
                      setEnableCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="000000"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-base tracking-[0.25em] focus:border-jade-700 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={totpBusy}
                    className="inline-flex items-center gap-2 rounded-xl bg-jade-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-jade-800 disabled:opacity-60 cursor-pointer"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>{totpBusy ? "Verifying..." : "Verify & Enable 2FA"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSetupData(null);
                      setQrDataUrl("");
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </form>
          )}

          {!loadingMe && me?.totpEnabled && (
            <div className="mt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-600">
                  Your admin sign-in requires both password verification and a
                  live 6-digit authenticator code (single-use per 30s window).
                </p>
                {!showDisableForm && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowDisableForm(true);
                      setTotpError("");
                    }}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    Disable 2FA
                  </button>
                )}
              </div>

              {showDisableForm && (
                <form
                  onSubmit={handleDisableTotp}
                  className="grid grid-cols-1 gap-4 rounded-xl border border-rose-200 bg-rose-50/40 p-4 sm:grid-cols-2"
                >
                  <div>
                    <label
                      htmlFor="totp-disable-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Current Password
                    </label>
                    <input
                      id="totp-disable-password"
                      type="password"
                      required
                      value={disablePassword}
                      onChange={(e) => setDisablePassword(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-jade-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="totp-disable-code"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Live 6-Digit 2FA Code
                    </label>
                    <input
                      id="totp-disable-code"
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={disableCode}
                      onChange={(e) =>
                        setDisableCode(
                          e.target.value.replace(/\D/g, "").slice(0, 6)
                        )
                      }
                      placeholder="000000"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm tracking-widest focus:border-jade-700 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 sm:col-span-2">
                    <button
                      type="submit"
                      disabled={totpBusy}
                      className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
                    >
                      {totpBusy ? "Disabling..." : "Confirm Disable 2FA"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDisableForm(false)}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </section>

        {/* Section 2: Change Password */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <Lock className="h-5 w-5 text-jade-800" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Change Admin Password
              </h2>
              <p className="text-xs text-slate-500">
                Minimum 12 characters; hashed server-side using BCrypt-12.
              </p>
            </div>
          </div>

          {pwMessage && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-950">
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
              <span>{pwMessage}</span>
            </div>
          )}

          {pwError && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{pwError}</span>
            </div>
          )}

          <form
            onSubmit={handleChangePassword}
            className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <div>
              <label
                htmlFor="admin-current-password"
                className="block text-xs font-semibold text-slate-700"
              >
                Current Password
              </label>
              <input
                id="admin-current-password"
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-jade-700 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="admin-new-password"
                className="block text-xs font-semibold text-slate-700"
              >
                New Password (min 12 chars)
              </label>
              <input
                id="admin-new-password"
                type="password"
                required
                minLength={12}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-jade-700 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="admin-confirm-password"
                className="block text-xs font-semibold text-slate-700"
              >
                Confirm New Password
              </label>
              <input
                id="admin-confirm-password"
                type="password"
                required
                minLength={12}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-jade-700 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={pwBusy}
                className="inline-flex items-center gap-2 rounded-xl bg-jade-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-jade-800 disabled:opacity-60 cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{pwBusy ? "Updating..." : "Update Password"}</span>
              </button>
            </div>
          </form>
        </section>

        {/* Section 3: Recent Authentication & Security Audit Log */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h2 className="text-base font-bold text-slate-900">
              Recent Authentication & Security Audit Log
            </h2>
            <span className="text-xs text-slate-400">
              {authAuditLogs.length} events
            </span>
          </div>

          {authAuditLogs.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              No authentication security events recorded yet.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {authAuditLogs.slice(0, 15).map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <span className="mr-2 inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                      {entry.action}
                    </span>
                    <span className="font-medium text-slate-700">
                      {entry.summary}
                    </span>
                    <span className="ml-2 text-slate-400">
                      ({entry.adminEmail})
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                    <Clock className="h-3 w-3" />
                    <span>
                      {entry.createdAt.slice(0, 19).replace("T", " ")} UTC
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
