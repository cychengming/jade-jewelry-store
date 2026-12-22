"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Mail,
  Package,
  Search,
  ShieldCheck,
  Truck,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { StoreShell } from "@/components/store/StoreShell";
import { useStore } from "@/context/StoreContext";
import { Order } from "@/lib/types";
import {
  formatUsd,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  t,
} from "@/lib/i18n";

function OrderLookupInner() {
  const searchParams = useSearchParams();
  const { locale, orders } = useStore();
  const copy = t(locale);

  const [orderNumber, setOrderNumber] = useState(
    searchParams.get("orderNumber") || ""
  );
  const [token, setToken] = useState(searchParams.get("token") || "");
  const [submitted, setSubmitted] = useState(
    Boolean(searchParams.get("orderNumber"))
  );
  const [matchedOrder, setMatchedOrder] = useState<Order | undefined>(
    undefined
  );
  const [searching, setSearching] = useState(false);
  const isFreshCheckout = searchParams.get("fresh") === "1";

  const performLookup = async (num: string, tok: string) => {
    const cleanNum = num.trim();
    const cleanTok = tok.trim();
    if (!cleanNum || !cleanTok) {
      setMatchedOrder(undefined);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(
        `/api/v1/orders/lookup?orderNumber=${encodeURIComponent(cleanNum)}&token=${encodeURIComponent(cleanTok)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const found = (await res.json()) as Order;
        setMatchedOrder(found);
      } else {
        setMatchedOrder(undefined);
      }
    } catch {
      setMatchedOrder(undefined);
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    const qOrder = searchParams.get("orderNumber");
    const qToken = searchParams.get("token");
    if (qOrder) {
      setOrderNumber(qOrder);
      setToken(qToken || "");
      setSubmitted(true);
      void performLookup(qOrder, qToken || "");
    }
  }, [searchParams]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    void performLookup(orderNumber, token);
  };

  const quickSelectOrder = (num: string, tok: string) => {
    setOrderNumber(num);
    setToken(tok);
    setSubmitted(true);
    void performLookup(num, tok);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-jade-900/15 bg-white px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-jade-800">
          <ShieldCheck className="h-3.5 w-3.5" />
          {locale === "en" ? "Private Guest Access" : "免注册私密查询"}
        </span>
        <h1 className="mt-3 font-editorial text-3xl font-semibold text-jade-950 sm:text-4xl">
          {copy.orderLookupTitle}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">{copy.orderLookupDesc}</p>
      </div>

      {/* Fresh checkout celebration banner */}
      {isFreshCheckout && matchedOrder && (
        <div className="mt-7 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          <div className="text-sm">
            <div className="font-semibold">
              {locale === "en"
                ? `Thank you! Order ${matchedOrder.orderNumber} is confirmed.`
                : `感谢结缘！订单 ${matchedOrder.orderNumber} 已支付成功。`}
            </div>
            <p className="mt-1 text-xs text-emerald-800 leading-relaxed">
              {locale === "en"
                ? `Airwallex payment webhook committed your order and emailed your secure lookup link to ${matchedOrder.customerEmail}. Any unique 1/1 jade pieces in this order have been automatically marked SOLD_OUT.`
                : `系统已收到 Airwallex 支付确认并向 ${matchedOrder.customerEmail} 发送了含安全查询链接的邮件。订单中的天然孤品已自动下架归档。`}
            </p>
          </div>
        </div>
      )}

      {/* Lookup Form */}
      <form
        onSubmit={handleSubmit}
        className="mt-8 rounded-2xl border border-stone-warm bg-white p-6 shadow-2xs"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label className="block text-xs font-medium text-ink-muted">
              {locale === "en" ? "Order Number" : "订单编号"}
            </label>
            <input
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="YX-2026-1039"
              className="mt-1 w-full rounded-xl border border-stone-warm bg-alabaster/60 px-3.5 py-2.5 font-mono text-sm focus:border-jade-700 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs font-medium text-ink-muted">
              {locale === "en" ? "Private Lookup Token" : "私密查询令牌 (Token)"}
            </label>
            <input
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="tok_3d7e1c9a"
              className="mt-1 w-full rounded-xl border border-stone-warm bg-alabaster/60 px-3.5 py-2.5 font-mono text-sm focus:border-jade-700 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex items-end sm:col-span-3">
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-jade-900 py-2.5 text-sm font-medium text-white hover:bg-jade-800 transition-colors cursor-pointer"
            >
              <Search className="h-4 w-4" />
              <span>{copy.lookupBtn}</span>
            </button>
          </div>
        </div>

        {/* Quick Demo Order Chips (shown only if orders exist in current session) */}
        {orders.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-stone-warm/60 pt-4 text-xs">
            <span className="text-ink-muted">{copy.demoOrdersHint}</span>
            {orders.slice(0, 4).map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => quickSelectOrder(o.orderNumber, o.lookupToken)}
                className="inline-flex items-center gap-1.5 rounded-full border border-stone-warm bg-parchment/70 px-3 py-1 font-mono text-[11px] font-medium text-jade-950 hover:border-jade-700 hover:bg-jade-50 transition-colors cursor-pointer"
              >
                <span>{o.orderNumber}</span>
                <span className="font-sans text-[10px] text-ink-muted">
                  ({ORDER_STATUS_LABELS[o.status][locale]})
                </span>
              </button>
            ))}
          </div>
        )}
      </form>

      {/* Lookup Result */}
      {submitted && !searching && !matchedOrder && (
        <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50/70 p-6 text-center text-sm text-rose-900">
          {locale === "en"
            ? "No order matched that Order Number and Lookup Token. Try selecting one of the demo orders above."
            : "未找到匹配的订单号与查询令牌，请核对邮件信息或点击上方演示订单。"}
        </div>
      )}

      {matchedOrder && (
        <div className="mt-8 overflow-hidden rounded-2xl border border-stone-warm bg-white shadow-sm">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-warm bg-parchment/50 px-6 py-5">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="font-mono text-lg font-bold text-jade-950">
                  {matchedOrder.orderNumber}
                </h2>
                <span
                  className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${
                    ORDER_STATUS_LABELS[matchedOrder.status].badgeClass
                  }`}
                >
                  {ORDER_STATUS_LABELS[matchedOrder.status][locale]}
                </span>
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                {locale === "en" ? "Placed on " : "下单时间："}
                {matchedOrder.createdAt.slice(0, 16).replace("T", " ")} UTC ·{" "}
                {PAYMENT_METHOD_LABELS[matchedOrder.paymentMethodType][locale]}
              </p>
            </div>
            <div className="text-right">
              <div className="font-editorial text-2xl font-semibold text-jade-950">
                {formatUsd(matchedOrder.totalCents)}
              </div>
              {matchedOrder.refundedCents > 0 && (
                <div className="text-xs font-medium text-rose-700">
                  {locale === "en" ? "Refunded: " : "已退款："}
                  {formatUsd(matchedOrder.refundedCents)}
                </div>
              )}
            </div>
          </div>

          {/* Fulfillment & Tracking Banner */}
          <div className="border-b border-stone-warm px-6 py-5">
            {matchedOrder.status === "SHIPPED" && matchedOrder.trackingNumber ? (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-sky-200 bg-sky-50/70 p-4">
                <div className="flex items-start gap-3">
                  <Truck className="mt-0.5 h-5 w-5 text-sky-700" />
                  <div>
                    <div className="text-sm font-semibold text-sky-950">
                      {locale === "en"
                        ? `Shipped via ${matchedOrder.trackingCarrier}`
                        : `已由 ${matchedOrder.trackingCarrier} 保价发出`}
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-sky-900">
                      {locale === "en" ? "Tracking #: " : "国际运单号："}
                      <span className="font-bold">
                        {matchedOrder.trackingNumber}
                      </span>
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-sky-900 border border-sky-200">
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>
                    {locale === "en" ? "Insured Parcel Active" : "保价物流追踪中"}
                  </span>
                </span>
              </div>
            ) : matchedOrder.status === "PAID" ? (
              <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs text-emerald-950">
                <Package className="h-5 w-5 text-emerald-700 shrink-0" />
                <div>
                  <span className="font-semibold">
                    {locale === "en"
                      ? "Payment Verified — Preparing Luxury Packaging & Lab Certificate"
                      : "款项已确认 — 正在封装礼盒与核验鉴定证书"}
                  </span>
                  <p className="mt-0.5 text-emerald-800">
                    {locale === "en"
                      ? "Once your insured parcel is dispatched, your courier tracking number will appear here and be sent automatically to your email."
                      : "藏品完成封装发出后，国际保价快递单号将同步更新于此页面，并自动发送至您的联系邮箱。"}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-xl border border-stone-warm bg-parchment/50 p-4 text-xs text-ink-muted">
                <Sparkles className="h-4 w-4" />
                <span>
                  {locale === "en"
                    ? `Current status: ${ORDER_STATUS_LABELS[matchedOrder.status].en}`
                    : `当前状态：${ORDER_STATUS_LABELS[matchedOrder.status].zh}`}
                </span>
              </div>
            )}
          </div>

          {/* Items + Shipping Info */}
          <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12">
            <div className="md:col-span-7">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-jade-900">
                {locale === "en" ? "Collected Pieces" : "订单藏品明细"}
              </h3>
              <ul className="mt-3 divide-y divide-stone-warm/60">
                {matchedOrder.items.map((item, idx) => (
                  <li key={idx} className="flex gap-3.5 py-3">
                    <img
                      src={item.thumbnailUrl}
                      alt={item.snapshotTitleEn}
                      className="h-16 w-16 rounded-lg object-cover border border-stone-warm"
                    />
                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/products/${item.slug}`}
                        className="text-sm font-medium text-ink hover:text-jade-800"
                      >
                        {locale === "en"
                          ? item.snapshotTitleEn
                          : item.snapshotTitleZh}
                      </Link>
                      <div className="text-xs text-ink-muted">
                        {locale === "en"
                          ? item.variantLabelEn
                          : item.variantLabelZh}{" "}
                        · <span className="font-mono">{item.sku}</span> ×{" "}
                        {item.quantity}
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-jade-950">
                      {formatUsd(item.unitPriceCents * item.quantity)}
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-5 space-y-5">
              <div className="rounded-xl border border-stone-warm bg-alabaster/70 p-4 text-xs">
                <h3 className="font-semibold uppercase tracking-wider text-jade-900">
                  {locale === "en" ? "Shipping Destination" : "收货信息"}
                </h3>
                <p className="mt-2 font-medium text-ink">
                  {matchedOrder.shippingAddress.fullName}
                </p>
                <p className="mt-0.5 text-ink-muted">
                  {matchedOrder.shippingAddress.line1}
                  <br />
                  {matchedOrder.shippingAddress.city},{" "}
                  {matchedOrder.shippingAddress.state}{" "}
                  {matchedOrder.shippingAddress.postalCode}
                  <br />
                  {matchedOrder.shippingAddress.country}
                </p>
                <p className="mt-1.5 text-ink-muted">
                  {matchedOrder.customerEmail} ·{" "}
                  {matchedOrder.shippingAddress.phone}
                </p>
              </div>

              <div className="rounded-xl border border-stone-warm bg-alabaster/70 p-4 text-xs">
                <h3 className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-jade-900">
                  <Mail className="h-3.5 w-3.5" />
                  <span>
                    {locale === "en"
                      ? "Email Notifications Log"
                      : "邮件通知记录"}
                  </span>
                </h3>
                <ul className="mt-2 space-y-1.5 text-[11px] text-ink-muted">
                  {matchedOrder.emailSentLog.map((log, i) => (
                    <li key={i} className="leading-relaxed">
                      • {log}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function OrderLookupPage() {
  return (
    <StoreShell>
      <Suspense
        fallback={
          <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-ink-muted">
            Loading order lookup...
          </div>
        }
      >
        <OrderLookupInner />
      </Suspense>
    </StoreShell>
  );
}
