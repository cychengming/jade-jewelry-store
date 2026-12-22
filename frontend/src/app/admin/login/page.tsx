"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, ShieldCheck, KeyRound, AlertCircle } from "lucide-react";

function AdminLoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/admin";

  const [email, setEmail] = useState("curator@yuexiatelier.com");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submitCredentials = async (
    targetEmail: string,
    targetPassword: string,
    targetTotp: string
  ) => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: targetEmail,
          password: targetPassword,
          totpCode: targetTotp,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          detail?: string;
        };
        setError(data.detail || data.error || "Authentication failed.");
        setLoading(false);
        return;
      }
      const safeNext = nextPath.startsWith("/admin") ? nextPath : "/admin";
      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Network error while signing in.");
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitCredentials(email, password, totpCode);
  };

  const handleDemoFillAndLogin = () => {
    setEmail("curator@yuexiatelier.com");
    setPassword("YuexiJade2026!");
    setTotpCode("482910");
    void submitCredentials(
      "curator@yuexiatelier.com",
      "YuexiJade2026!",
      "482910"
    );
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Admin Email
            </label>
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-jade-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Password
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter staff password"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-jade-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>2FA Authenticator Code</span>
              <span className="font-normal text-[11px] text-slate-400">
                Optional in dev · Enforced in prod
              </span>
            </label>
            <div className="relative mt-1">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="6-digit TOTP code"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3.5 font-mono text-sm tracking-widest focus:border-jade-700 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-jade-900 py-3 text-sm font-semibold text-white shadow-xs hover:bg-jade-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Lock className="h-4 w-4" />
            <span>{loading ? "Verifying Session..." : "Sign In to Admin"}</span>
          </button>

          {/* Local Prototype Helper */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <ShieldCheck className="h-4 w-4 text-jade-700" />
              <span>Security-First Gate Active</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              Sets an <code className="font-mono">HttpOnly</code>{" "}
              <code className="font-mono">SameSite=Lax</code> cookie verified by
              Next.js middleware. In production, set{" "}
              <code className="font-mono">ADMIN_ALLOWED_HOSTS</code> to isolate
              this console onto a dedicated subdomain behind Cloudflare Access.
            </p>
            <button
              type="button"
              onClick={handleDemoFillAndLogin}
              disabled={loading}
              className="mt-2.5 w-full rounded-lg border border-jade-900/20 bg-white py-2 text-xs font-semibold text-jade-900 hover:bg-jade-50 transition-colors cursor-pointer"
            >
              Use Prototype Demo Admin (curator@yuexiatelier.com)
            </button>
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
