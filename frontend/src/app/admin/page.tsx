"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  DollarSign,
  Gem,
  PackageCheck,
  Plus,
  ShieldAlert,
  Sparkles,
  Truck,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Pagination } from "@/components/shared/Pagination";
import { useStore } from "@/context/StoreContext";
import {
  formatUsd,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/i18n";

export default function AdminDashboardPage() {
  const { products, orders, auditLogs } = useStore();
  const [auditPage, setAuditPage] = useState(1);
  const auditPageSize = 4;
  const paginatedAuditLogs = auditLogs.slice(
    (auditPage - 1) * auditPageSize,
    auditPage * auditPageSize
  );

  const netRevenueCents = orders.reduce(
    (sum, o) =>
      o.status === "PAID" || o.status === "SHIPPED"
        ? sum + (o.totalCents - o.refundedCents)
        : sum,
    0
  );
  const activeUniqueCount = products.filter(
    (p) => p.isUnique && p.status === "PUBLISHED"
  ).length;
  const awaitingShipCount = orders.filter((o) => o.status === "PAID").length;
  const totalVariants = products.reduce(
    (sum, p) => sum + p.variants.length,
    0
  );

  return (
    <AdminShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Store Operations Overview
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Unified control center for Mainland China → Southeast Asia jade
              catalog, Cloudflare Stream videos, Airwallex orders & shipping
              zones.
            </p>
          </div>
          <Link
            href="/admin/products?new=1"
            className="inline-flex items-center gap-2 rounded-xl bg-jade-900 px-4 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-jade-800 transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Add Product & Video</span>
          </Link>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "Net Collected Revenue (USD)",
              value: formatUsd(netRevenueCents),
              sub: "Airwallex PayNow · SEA Wallets · Alipay+ · Cards",
              icon: DollarSign,
              accent: "text-emerald-700 bg-emerald-50",
            },
            {
              label: "Orders Awaiting Shipment",
              value: String(awaitingShipCount),
              sub: "Ready for courier tracking entry",
              icon: PackageCheck,
              accent: "text-amber-700 bg-amber-50",
            },
            {
              label: "Active Unique Jade (1/1)",
              value: String(activeUniqueCount),
              sub: "Auto-marks SOLD_OUT on purchase",
              icon: Sparkles,
              accent: "text-jade-800 bg-jade-50",
            },
            {
              label: "Catalog Products / SKUs",
              value: `${products.length} / ${totalVariants}`,
              sub: "Hybrid unique + variant inventory",
              icon: Gem,
              accent: "text-sky-700 bg-sky-50",
            },
          ].map((kpi, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  {kpi.label}
                </span>
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${kpi.accent}`}
                >
                  <kpi.icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 text-2xl font-bold text-slate-900">
                {kpi.value}
              </div>
              <div className="mt-1 text-xs text-slate-500">{kpi.sub}</div>
            </div>
          ))}
        </div>

        {/* Two-column main content */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Recent Orders */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Recent Orders
              </h2>
              <Link
                href="/admin/orders"
                className="inline-flex items-center gap-1 text-xs font-semibold text-jade-800 hover:text-jade-950"
              >
                <span>Manage All Orders</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-500">
                    <th className="pb-2.5 font-medium">Order</th>
                    <th className="pb-2.5 font-medium">Customer</th>
                    <th className="pb-2.5 font-medium">Payment</th>
                    <th className="pb-2.5 font-medium">Status</th>
                    <th className="pb-2.5 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.slice(0, 6).map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/80">
                      <td className="py-3 font-mono font-semibold text-jade-950">
                        <Link
                          href={`/admin/orders?selected=${o.id}`}
                          className="hover:underline"
                        >
                          {o.orderNumber}
                        </Link>
                      </td>
                      <td className="py-3">
                        <div className="font-medium text-slate-800">
                          {o.shippingAddress.fullName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {o.customerEmail}
                        </div>
                      </td>
                      <td className="py-3 text-slate-600">
                        {PAYMENT_METHOD_LABELS[o.paymentMethodType].en.split(
                          " ("
                        )[0]}
                      </td>
                      <td className="py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            ORDER_STATUS_LABELS[o.status].badgeClass
                          }`}
                        >
                          {ORDER_STATUS_LABELS[o.status].en}
                        </span>
                      </td>
                      <td className="py-3 text-right font-semibold text-slate-900">
                        {formatUsd(o.totalCents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Audit Log */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-base font-semibold text-slate-900">
                <ShieldAlert className="h-4 w-4 text-jade-800" />
                <span>Admin Audit Log</span>
              </h2>
              <span className="text-[11px] font-mono text-slate-400">
                admin_audit_logs
              </span>
            </div>

            <ul
              style={{ height: "420px" }}
              className="mt-4 space-y-3 overflow-y-auto pr-1"
            >
              {paginatedAuditLogs.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-jade-900/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-jade-900">
                      {entry.action}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                      <Clock className="h-3 w-3" />
                      {entry.createdAt.slice(0, 16).replace("T", " ")}
                    </span>
                  </div>
                  <p className="mt-1.5 text-slate-700 leading-relaxed">
                    {entry.summary}
                  </p>
                  <div className="mt-1 text-[10px] text-slate-400">
                    Actor: {entry.adminEmail} · Entity: {entry.entityId}
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
              <Pagination
                page={auditPage}
                pageSize={auditPageSize}
                totalItems={auditLogs.length}
                onPageChange={setAuditPage}
                variant="admin"
                itemLabelEn="logs"
              />
            </div>
          </div>
        </div>

        {/* Quick Links Row */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Link
            href="/admin/products"
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 hover:border-jade-700 transition-colors"
          >
            <div className="flex items-center gap-3">
              <Gem className="h-5 w-5 text-jade-800" />
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  Product, Video & Certificate Manager
                </div>
                <div className="text-xs text-slate-500">
                  Upload Cloudflare Stream videos & NGTC/GIA certs
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/admin/orders"
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 hover:border-jade-700 transition-colors"
          >
            <div className="flex items-center gap-3">
              <PackageCheck className="h-5 w-5 text-jade-800" />
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  Fulfillment & Airwallex Refunds
                </div>
                <div className="text-xs text-slate-500">
                  Enter tracking numbers & restock unique returns
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/admin/shipping"
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 hover:border-jade-700 transition-colors"
          >
            <div className="flex items-center gap-3">
              <Truck className="h-5 w-5 text-jade-800" />
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  SEA Shipping Zones & WhatsApp / WeChat
                </div>
                <div className="text-xs text-slate-500">
                  Configure flat-rate / free-over rules & concierge
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>
        </div>
      </div>
    </AdminShell>
  );
}
