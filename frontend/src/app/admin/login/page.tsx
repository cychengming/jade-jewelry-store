"use client";

import React, { Suspense, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Lock, ShieldCheck, KeyRound, AlertCircle } from "lucide-react";

function AdminLoginInner() {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [showTotpInput, setShowTotpInput] = useState(false);
  const [totpRequired, setTotpRequired] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const totpInputRef = useRef<HTMLInputElement | null>(null);

  const submitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: email.trim(),
          password,
          totpCode: totpCode.trim() || undefined,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        detail?: string;
        totpRequired?: boolean;
      };

      if (!res.ok) {
        if (data.totpRequired) {
          setTotpRequired(true);
          setShowTotpInput(true);
          window.setTimeout(() => totpInputRef.current?.focus(), 30);
        }
        setError(data.detail || data.error || "Invalid email or password.");
        setLoading(false);
        return;
      }

      const safeNext = nextPath.startsWith("/admin") ? nextPath : "/admin";
      window.location.assign(safeNext);
    } catch {
      setError("Network error while signing in.");
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f3f5f3] px-4 py-12">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="bg-jade-950 px-6 py-6 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-jade-800 text-gold-200 font-editorial text-xl font-semibold">
              玉
            </div>
            <div>
              <h1 className="text-base font-bold tracking-wider">
                YUEXI ATELIER · ADMIN
              </h1>
              <p className="text-xs text-alabaster/70">
                Restricted Staff Console · ROLE_ADMIN Required
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={submitCredentials} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {totpRequired && (
            <div className="flex items-start gap-2 rounded-xl border border-jade-900/20 bg-jade-50 px-3.5 py-2.5 text-xs font-medium text-jade-950">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-jade-800" />
              <span>
                Two-factor authentication is enabled on this account. Enter the
                6-digit code from your authenticator app.
              </span>
            </div>
          )}

          <div>
            <label
              htmlFor="admin-login-email"
              className="block text-xs font-semibold text-slate-700"
            >
              Admin Email
            </label>
            <input
              id="admin-login-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@yuexiatelier.com"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-jade-700 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-login-password"
              className="block text-xs font-semibold text-slate-700"
            >
              Password
            </label>
            <input
              id="admin-login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter staff password"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-jade-700 focus:outline-none"
            />
          </div>

          {showTotpInput ? (
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="admin-login-totp"
                  className="text-xs font-semibold text-slate-700"
                >
                  2FA Authenticator Code
                </label>
                {!totpRequired && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowTotpInput(false);
                      setTotpCode("");
                    }}
                    className="font-normal text-[11px] text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    Hide
                  </button>
                )}
              </div>
              <div className="relative mt-1">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="admin-login-totp"
                  ref={totpInputRef}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required={totpRequired}
                  value={totpCode}
                  onChange={(e) =>
                    setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="6-digit TOTP code"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3.5 font-mono text-sm tracking-widest focus:border-jade-700 focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowTotpInput(true);
                  window.setTimeout(() => totpInputRef.current?.focus(), 30);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-jade-800 hover:text-jade-950 cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Have a 2FA code?</span>
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-jade-900 py-3 text-sm font-semibold text-white shadow-xs hover:bg-jade-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Lock className="h-4 w-4" />
            <span>{loading ? "Verifying Session..." : "Sign In to Admin"}</span>
          </button>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-[11px] leading-relaxed text-slate-500">
            Protected by HMAC-SHA256{" "}
            <code className="font-mono text-slate-700">HttpOnly</code> session
            cookies, PostgreSQL BCrypt credentials, TOTP two-factor
            authentication, and login rate limiting.
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
          Loading admin console...
        </div>
      }
    >
      <AdminLoginInner />
    </Suspense>
  );
}
