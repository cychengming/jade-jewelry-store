"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  Mail,
  RotateCcw,
  Truck,
  AlertTriangle,
  Search,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Pagination } from "@/components/shared/Pagination";
import { useStore } from "@/context/StoreContext";
import { OrderStatus } from "@/lib/types";
import {
  formatUsd,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/i18n";

const CARRIERS = [
  "SF Express International",
  "DHL Express",
  "FedEx Priority Insured",
  "UPS Worldwide Expedited",
];

function AdminOrdersInner() {
  const searchParams = useSearchParams();
  const { orders, shipOrder, refundOrder } = useStore();

  const [statusFilter, setStatusFilter] = useState<OrderStatus | "ALL">("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(4);
  const [selectedId, setSelectedId] = useState<string>(
    searchParams.get("selected") || orders[0]?.id || ""
  );

  // Shipping form state
  const [carrier, setCarrier] = useState(CARRIERS[0]);
  const [trackingNumber, setTrackingNumber] = useState("");

  // Refund form state
  const [refundDollars, setRefundDollars] = useState("");
  const [restockItems, setRestockItems] = useState(true);
  const [refundReason, setRefundReason] = useState("Customer Return Received");
  const [actionBanner, setActionBanner] = useState("");

  const filtered = orders.filter((o) => {
    if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return [
      o.orderNumber,
      o.customerEmail,
      o.shippingAddress.fullName,
      o.shippingAddress.country,
      o.trackingNumber || "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedOrders = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );
  const selected =
    orders.find((o) => o.id === selectedId) ||
    paginatedOrders[0] ||
    filtered[0] ||
    orders[0];

  const handleSelectOrder = (id: string) => {
    setSelectedId(id);
    const ord = orders.find((o) => o.id === id);
    if (ord) {
      setCarrier(ord.trackingCarrier || CARRIERS[0]);
      setTrackingNumber(ord.trackingNumber || "");
      const refundable = Math.max(0, ord.totalCents - ord.refundedCents);
      setRefundDollars(String((refundable / 100).toFixed(2)));
    }
    setActionBanner("");
  };

  const handleShip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !trackingNumber.trim()) return;
    try {
      await shipOrder(selected.id, carrier, trackingNumber.trim());
      setActionBanner(
        `Order ${selected.orderNumber} marked SHIPPED in PostgreSQL (${carrier}: ${trackingNumber.trim()}) & tracking email dispatched to ${selected.customerEmail}.`
      );
    } catch (err) {
      setActionBanner(
        err instanceof Error ? err.message : "Failed to ship order."
      );
    }
  };

  const handleRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const maxRefundable = selected.totalCents - selected.refundedCents;
    const requestedCents = Math.min(
      maxRefundable,
      Math.round(Number(refundDollars || maxRefundable / 100) * 100)
    );
    if (requestedCents <= 0) return;
    try {
      await refundOrder(selected.id, requestedCents, restockItems, refundReason);
      setActionBanner(
        `Airwallex Refund of ${formatUsd(requestedCents)} recorded in PostgreSQL for ${selected.orderNumber}.${restockItems ? " Returned items restocked & unique pieces republished." : ""}`
      );
    } catch (err) {
      setActionBanner(
        err instanceof Error ? err.message : "Failed to refund order."
      );
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Orders, SEA Fulfillment & Airwallex Refunds
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter SF Express / DHL tracking numbers to trigger buyer notifications,
          or issue full/partial Airwallex refunds with optional unique-item
          restocking.
        </p>
      </div>

      {actionBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-950">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{actionBanner}</span>
        </div>
      )}

      {/* Status Filter + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(["ALL", "PAID", "SHIPPED", "REFUNDED"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === st
                  ? "bg-jade-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {st} (
              {st === "ALL"
                ? orders.length
                : orders.filter((o) => o.status === st).length}
              )
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder="Search order #, buyer, country..."
            className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-jade-700 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Order List — fixed container height locks pagination bar in place on partial pages */}
        <div className="flex flex-col lg:col-span-5">
          <div
            className="space-y-3 overflow-y-auto pr-0.5"
            style={{ height: `${Math.min(pageSize, 6) * 116}px` }}
          >
            {paginatedOrders.map((o) => {
              const active = selected?.id === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => handleSelectOrder(o.id)}
                  className={`flex h-[104px] w-full flex-col justify-between rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                    active
                      ? "border-jade-900 bg-white ring-2 ring-jade-900/15 shadow-sm"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-jade-950">
                      {o.orderNumber}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        ORDER_STATUS_LABELS[o.status].badgeClass
                      }`}
                    >
                      {ORDER_STATUS_LABELS[o.status].en}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600">
                    <span>{o.shippingAddress.fullName}</span>
                    <span className="font-semibold text-slate-900">
                      {formatUsd(o.totalCents)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                    <span>
                      {PAYMENT_METHOD_LABELS[o.paymentMethodType].en.split(" (")[0]}
                    </span>
                    <span>{o.createdAt.slice(0, 10)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <Pagination
              page={safePage}
              pageSize={pageSize}
              totalItems={filtered.length}
              pageSizeOptions={[4, 10, 20]}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              variant="admin"
              itemLabelEn="orders"
            />
          </div>
        </div>

        {/* Selected Order Console */}
        {selected && (
          <div className="space-y-5 lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-mono text-lg font-bold text-slate-900">
                      {selected.orderNumber}
                    </h2>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        ORDER_STATUS_LABELS[selected.status].badgeClass
                      }`}
                    >
                      {ORDER_STATUS_LABELS[selected.status].en}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    {selected.paymentProvider.toUpperCase()} ID:{" "}
                    {selected.providerPaymentId} ·{" "}
                    {PAYMENT_METHOD_LABELS[selected.paymentMethodType].en}
                  </p>
                </div>

                <Link
                  href={`/orders/lookup?orderNumber=${selected.orderNumber}&token=${selected.lookupToken}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-jade-900 hover:bg-jade-50"
                >
                  <span>Guest Lookup Link</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>

              {/* Items */}
              <div className="mt-4 space-y-2.5">
                {selected.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs"
                  >
                    <img
                      src={item.thumbnailUrl}
                      alt={item.snapshotTitleEn}
                      className="h-12 w-12 rounded-lg object-cover border border-slate-200"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-slate-900">
                        {item.snapshotTitleEn}
                      </div>
                      <div className="text-slate-500">
                        {item.variantLabelEn} ·{" "}
                        <span className="font-mono">{item.sku}</span> ×{" "}
                        {item.quantity}
                        {item.isUnique && (
                          <span className="ml-2 rounded bg-gold-50 px-1.5 py-0.5 text-[10px] font-semibold text-gold-600">
                            Unique 1/1
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="font-semibold text-slate-900">
                      {formatUsd(item.unitPriceCents * item.quantity)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Shipping Address */}
              <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 text-xs sm:grid-cols-2">
                <div>
                  <div className="font-semibold text-slate-700">
                    Shipping Destination ({selected.shippingZoneCode})
                  </div>
                  <div className="mt-1 text-slate-500 leading-relaxed">
                    {selected.shippingAddress.fullName}
                    <br />
                    {selected.shippingAddress.line1}
                    <br />
                    {selected.shippingAddress.city},{" "}
                    {selected.shippingAddress.state}{" "}
                    {selected.shippingAddress.postalCode},{" "}
                    {selected.shippingAddress.country}
                  </div>
                </div>
                <div className="space-y-1 text-right">
                  <div className="text-slate-500">
                    Subtotal: {formatUsd(selected.subtotalCents)}
                  </div>
                  <div className="text-slate-500">
                    Shipping: {formatUsd(selected.shippingCents)}
                  </div>
                  <div className="text-base font-bold text-slate-900">
                    Total: {formatUsd(selected.totalCents)}
                  </div>
                  {selected.refundedCents > 0 && (
                    <div className="font-semibold text-rose-600">
                      Refunded: -{formatUsd(selected.refundedCents)}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Fulfillment / Tracking Number Entry */}
            <form
              onSubmit={handleShip}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Truck className="h-4 w-4 text-jade-800" />
                  <span>Fulfillment & Tracking Number Entry</span>
                </h3>
                {selected.trackingNumber && (
                  <span className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-sky-800">
                    {selected.trackingCarrier}: {selected.trackingNumber}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Transitions order PAID → SHIPPED and sends an automatic tracking
                email via Resend to {selected.customerEmail}.
              </p>

              <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-medium text-slate-600">
                    Courier
                  </label>
                  <select
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  >
                    {CARRIERS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-7">
                  <label className="block text-[11px] font-medium text-slate-600">
                    Tracking Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="e.g. DHL9948271604US"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={selected.status === "REFUNDED"}
                className="mt-3.5 inline-flex items-center gap-2 rounded-xl bg-jade-900 px-4 py-2 text-xs font-semibold text-white hover:bg-jade-800 disabled:opacity-45 cursor-pointer"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>
                  {selected.status === "SHIPPED"
                    ? "Update Tracking & Resend Email"
                    : "Mark Shipped & Email Buyer"}
                </span>
              </button>
            </form>

            {/* Airwallex Refund Controls */}
            <form
              onSubmit={handleRefund}
              className="rounded-2xl border border-rose-200/80 bg-rose-50/35 p-5"
            >
              <h3 className="flex items-center gap-2 text-sm font-bold text-rose-950">
                <RotateCcw className="h-4 w-4 text-rose-700" />
                <span>Airwallex Refund & Restock Controls</span>
              </h3>
              <p className="mt-1 text-xs text-rose-900/75">
                Calls Airwallex Refund API for{" "}
                <span className="font-mono">{selected.providerPaymentId}</span>{" "}
                and writes an immutable entry to <code>admin_audit_logs</code>.
              </p>

              <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium text-rose-900">
                    Refund Amount (USD) — Max{" "}
                    {formatUsd(
                      Math.max(0, selected.totalCents - selected.refundedCents)
                    )}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={(selected.totalCents - selected.refundedCents) / 100}
                    value={refundDollars}
                    onChange={(e) => setRefundDollars(e.target.value)}
                    placeholder={String(
                      (
                        Math.max(
                          0,
                          selected.totalCents - selected.refundedCents
                        ) / 100
                      ).toFixed(2)
                    )}
                    className="mt-1 w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-rose-900">
                    Reason
                  </label>
                  <select
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs"
                  >
                    <option value="Customer Return Received">
                      Customer Return Received
                    </option>
                    <option value="Sizing Exchange">Sizing Exchange</option>
                    <option value="Requested by Customer">
                      Requested by Customer
                    </option>
                  </select>
                </div>
              </div>

              <label className="mt-3 flex items-center gap-2 text-xs font-medium text-rose-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={restockItems}
                  onChange={(e) => setRestockItems(e.target.checked)}
                  className="h-4 w-4 accent-rose-700"
                />
                <span>
                  Restock returned items (re-publishes unique 1/1 jade pieces
                  from SOLD_OUT → PUBLISHED)
                </span>
              </label>

              <button
                type="submit"
                disabled={selected.totalCents - selected.refundedCents <= 0}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-45 cursor-pointer"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>
                  {selected.totalCents - selected.refundedCents <= 0
                    ? "Fully Refunded"
                    : "Issue Airwallex Refund"}
                </span>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminOrdersPage() {
  return (
    <AdminShell>
      <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading orders...</div>}>
        <AdminOrdersInner />
      </Suspense>
    </AdminShell>
  );
}
