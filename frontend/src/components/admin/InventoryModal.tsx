"use client";

import React, { useState } from "react";
import {
  X,
  Plus,
  Minus,
  Lock,
  Unlock,
  PackageCheck,
  Sparkles,
  Clock,
  CheckCircle2,
  Ban,
} from "lucide-react";
import { Product } from "@/lib/types";
import { useStore } from "@/context/StoreContext";

const ADJUSTMENT_REASONS = [
  "Restock / New Batch Arrived",
  "VIP Hold (WhatsApp / PayNow)",
  "Release VIP Hold",
  "Sold Offline (WhatsApp / Showroom)",
  "Customer Return Restocked",
  "Physical Safe Count Audit",
];

interface DraftRow {
  variantId: string;
  sku: string;
  labelEn: string;
  labelZh: string;
  stockQty: number;
  reservedQty: number;
}

export function InventoryModal({
  product,
  onClose,
  onSaved,
}: {
  product: Product;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { adjustInventory, auditLogs } = useStore();

  const [rows, setRows] = useState<DraftRow[]>(() =>
    product.variants.map((v) => ({
      variantId: v.id,
      sku: v.sku,
      labelEn: v.labelEn,
      labelZh: v.labelZh,
      stockQty: v.stockQty,
      reservedQty: v.reservedQty,
    }))
  );
  const [reason, setReason] = useState(ADJUSTMENT_REASONS[0]);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const productLogs = auditLogs
    .filter((l) => l.entityId === product.slug && l.action === "INVENTORY_ADJUSTED")
    .slice(0, 4);

  const updateRow = (idx: number, patch: Partial<DraftRow>) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const nextStock =
          patch.stockQty !== undefined
            ? product.isUnique
              ? Math.max(0, Math.min(1, patch.stockQty))
              : Math.max(0, patch.stockQty)
            : r.stockQty;
        const nextReserved =
          patch.reservedQty !== undefined
            ? Math.max(0, Math.min(nextStock, patch.reservedQty))
            : Math.min(nextStock, r.reservedQty);
        return { ...r, stockQty: nextStock, reservedQty: nextReserved };
      })
    );
  };

  // 1-click preset buttons for One-of-a-Kind 1/1 jade pieces
  const applyUniquePreset = (preset: "AVAILABLE" | "VIP_HOLD" | "SOLD_OFFLINE") => {
    if (preset === "AVAILABLE") {
      updateRow(0, { stockQty: 1, reservedQty: 0 });
      setReason("Release VIP Hold");
    } else if (preset === "VIP_HOLD") {
      updateRow(0, { stockQty: 1, reservedQty: 1 });
      setReason("VIP Hold (WhatsApp / PayNow)");
    } else {
      updateRow(0, { stockQty: 0, reservedQty: 0 });
      setReason("Sold Offline (WhatsApp / Showroom)");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg("");
    try {
      await adjustInventory({
        productId: product.id,
        updates: rows.map((r) => ({
          variantId: r.variantId,
          stockQty: r.stockQty,
          reservedQty: r.reservedQty,
        })),
        reason,
        note: note.trim() || undefined,
      });
      onSaved(
        `Inventory updated in PostgreSQL for "${product.titleEn}" (${reason}) — synced to storefront & audit log.`
      );
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update inventory."
      );
    } finally {
      setSaving(false);
    }
  };

  const totalOnHand = rows.reduce((s, r) => s + r.stockQty, 0);
  const totalReserved = rows.reduce((s, r) => s + r.reservedQty, 0);
  const totalAvailable = Math.max(0, totalOnHand - totalReserved);

  const uniqueRow = rows[0];
  const uniqueState =
    uniqueRow.stockQty === 0
      ? "SOLD_OFFLINE"
      : uniqueRow.reservedQty > 0
        ? "VIP_HOLD"
        : "AVAILABLE";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
        onClick={onClose}
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div className="min-w-0 pr-4">
            <div className="flex items-center gap-2">
              <PackageCheck className="h-5 w-5 text-jade-800 shrink-0" />
              <h2 className="truncate text-base font-bold text-slate-900">
                Manage Inventory: {product.titleEn}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {product.isUnique
                ? "One-of-a-Kind Unique Piece (strict 0 or 1 stock + VIP hold lock)"
                : `Multi-Variant SKU Inventory (${rows.length} sizes/options) · Audited delta log`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Summary Formula Bar */}
        <div className="grid grid-cols-3 divide-x divide-slate-200 border-b border-slate-200 bg-white text-center">
          <div className="py-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              On Hand (Safe)
            </div>
            <div className="mt-0.5 text-lg font-bold text-slate-900">
              {totalOnHand}
            </div>
          </div>
          <div className="py-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-700">
              Reserved / VIP Hold
            </div>
            <div className="mt-0.5 text-lg font-bold text-amber-700">
              {totalReserved}
            </div>
          </div>
          <div className="py-3 bg-jade-50/50">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-jade-900">
              Available to Buy
            </div>
            <div className="mt-0.5 text-lg font-bold text-jade-900">
              {totalAvailable}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {product.isUnique ? (
            /* One-of-a-Kind Quick State Controls */
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-700">
                <Sparkles className="h-3.5 w-3.5 text-gold-600" />
                <span>One-of-a-Kind Status ({uniqueRow.sku})</span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => applyUniquePreset("AVAILABLE")}
                  className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                    uniqueState === "AVAILABLE"
                      ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-600/15"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                    <Unlock className="h-4 w-4 text-emerald-700" />
                    <span>Available (1/1)</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">
                    Published & purchasable on storefront.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => applyUniquePreset("VIP_HOLD")}
                  className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                    uniqueState === "VIP_HOLD"
                      ? "border-amber-600 bg-amber-50 ring-2 ring-amber-600/15"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                    <Lock className="h-4 w-4 text-amber-700" />
                    <span>VIP Hold (Lock)</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">
                    Blocks public checkout while WhatsApp / PayNow buyer pays.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => applyUniquePreset("SOLD_OFFLINE")}
                  className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                    uniqueState === "SOLD_OFFLINE"
                      ? "border-slate-800 bg-slate-100 ring-2 ring-slate-800/15"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Ban className="h-4 w-4 text-slate-700" />
                    <span>Sold Offline (0)</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">
                    Sets stock = 0 & auto-marks piece SOLD_OUT.
                  </p>
                </button>
              </div>
            </div>
          ) : (
            /* Multi-Variant Per-SKU Stock Controls */
            <div className="space-y-2.5">
              <div className="grid grid-cols-12 gap-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <span className="col-span-4">SKU & Size / Length</span>
                <span className="col-span-3 text-center">On Hand</span>
                <span className="col-span-3 text-center">VIP Reserved</span>
                <span className="col-span-2 text-right">Available</span>
              </div>

              {rows.map((row, idx) => {
                const avail = Math.max(0, row.stockQty - row.reservedQty);
                return (
                  <div
                    key={row.variantId}
                    className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
                  >
                    <div className="col-span-4 min-w-0">
                      <div className="font-semibold text-slate-900 truncate">
                        {row.labelEn}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">
                        {row.sku} · {row.labelZh}
                      </div>
                    </div>

                    {/* On Hand stepper */}
                    <div className="col-span-3 flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateRow(idx, { stockQty: row.stockQty - 1 })
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        value={row.stockQty}
                        onChange={(e) =>
                          updateRow(idx, { stockQty: Number(e.target.value) })
                        }
                        className="w-12 rounded-lg border border-slate-200 bg-white py-1 text-center font-mono text-xs font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateRow(idx, { stockQty: row.stockQty + 1 })
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    {/* Reserved stepper */}
                    <div className="col-span-3 flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateRow(idx, { reservedQty: row.reservedQty - 1 })
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={row.stockQty}
                        value={row.reservedQty}
                        onChange={(e) =>
                          updateRow(idx, {
                            reservedQty: Number(e.target.value),
                          })
                        }
                        className="w-12 rounded-lg border border-amber-200 bg-amber-50/40 py-1 text-center font-mono text-xs font-semibold text-amber-900"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateRow(idx, { reservedQty: row.reservedQty + 1 })
                        }
                        disabled={row.reservedQty >= row.stockQty}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="col-span-2 text-right">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                          avail === 0
                            ? "bg-rose-50 text-rose-700"
                            : avail <= 2
                              ? "bg-amber-50 text-amber-800"
                              : "bg-emerald-50 text-emerald-800"
                        }`}
                      >
                        {avail}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Audited Adjustment Reason + Note */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2 text-xs">
            <div>
              <label className="block font-semibold text-slate-700">
                Adjustment Reason (Audit Log) *
              </label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
              >
                {ADJUSTMENT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700">
                Reference Note (Optional)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Held 24h for Mrs. Lim via WhatsApp"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          {/* Recent Movement History for this Product */}
          {productLogs.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Recent Stock Adjustments (This Piece)
              </div>
              <ul className="space-y-1.5">
                {productLogs.map((log) => (
                  <li
                    key={log.id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-[11px]"
                  >
                    <span className="text-slate-700">{log.summary}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-slate-400">
                      <Clock className="h-3 w-3" />
                      {log.createdAt.slice(0, 16).replace("T", " ")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-jade-900 px-5 py-2 text-xs font-semibold text-white hover:bg-jade-800 cursor-pointer"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Save Stock Adjustment</span>
          </button>
        </div>
      </form>
    </div>
  );
}
