"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Gem,
  PackageCheck,
  Truck,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
  LogOut,
  KeyRound,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  {
    href: "/admin/products",
    label: "Products & Media",
    icon: Gem,
    exact: false,
  },
  {
    href: "/admin/orders",
    label: "Orders & Refunds",
    icon: PackageCheck,
    exact: false,
  },
  {
    href: "/admin/shipping",
    label: "Shipping & WeChat",
    icon: Truck,
    exact: false,
  },
  {
    href: "/admin/security",
    label: "Security & 2FA",
    icon: KeyRound,
    exact: false,
  },
];

interface AdminIdentity {
  email: string;
  role: string;
  totpEnabled: boolean;
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { orders, refreshFromServer } = useStore();
  const awaitingShipment = orders.filter((o) => o.status === "PAID").length;
  const [adminMe, setAdminMe] = useState<AdminIdentity | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/auth/me", {
      credentials: "include",
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AdminIdentity | null) => {
        if (active && data?.email) {
          setAdminMe(data);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [pathname]);

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await refreshFromServer();
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth/logout", {
      method: "POST",
      credentials: "include",
    });
    window.location.assign("/admin/login");
  };

  return (
    <div className="flex min-h-screen bg-[#f5f6f4] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-jade-950 text-alabaster lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-jade-800 text-gold-200 font-editorial text-lg font-semibold">
            玉
          </div>
          <div>
            <div className="text-sm font-semibold tracking-wider text-white">
              YUEXI ADMIN
            </div>
            <div className="text-[10px] text-alabaster/60">
              Catalog · Orders · Media
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-white/12 text-white shadow-xs"
                    : "text-alabaster/70 hover:bg-white/6 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <item.icon className="h-4 w-4 text-gold-200" />
                  <span>{item.label}</span>
                </span>
                {item.href === "/admin/orders" && awaitingShipment > 0 && (
                  <span className="rounded-full bg-gold-500 px-2 py-0.5 text-[10px] font-bold text-white">
                    {awaitingShipment}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4 space-y-2.5">
          <div className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-[11px] text-alabaster/80">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-white truncate">
                {adminMe?.email || "Authenticated Staff"}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[10px]">
                <span className="text-emerald-300">ROLE_ADMIN</span>
                <span className="text-white/30">·</span>
                <span
                  className={
                    adminMe?.totpEnabled ? "text-emerald-300" : "text-amber-300"
                  }
                >
                  {adminMe?.totpEnabled ? "2FA Active" : "2FA Off"}
                </span>
              </div>
            </div>
          </div>

          <Link
            href="/"
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-alabaster hover:bg-white/10 transition-colors"
          >
            <span>Open Customer Storefront</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="font-editorial text-lg font-semibold text-jade-950 lg:hidden"
            >
              YUEXI ADMIN
            </Link>
            <div className="hidden items-center gap-2 text-xs text-slate-500 lg:flex">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
              <span>
                Live PostgreSQL Console · Synced with Storefront (/)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void handleRefresh()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Refresh Data</span>
            </button>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-jade-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-jade-800 transition-colors"
            >
              <span>Storefront</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>

        {/* Mobile Nav Strip */}
        <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 lg:hidden">
          {NAV_ITEMS.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  active
                    ? "bg-jade-900 text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                <item.icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
