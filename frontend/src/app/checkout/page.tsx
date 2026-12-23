"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Smartphone,
  Truck,
  Wallet,
  X,
} from "lucide-react";
import { StoreShell } from "@/components/store/StoreShell";
import { CheckoutSessionResult, useStore } from "@/context/StoreContext";
import { PaymentMethodType, ShippingZoneCode } from "@/lib/types";
import {
  formatMyrApprox,
  formatRmbApprox,
  formatSgdApprox,
  formatUsd,
  t,
  USD_TO_MYR_RATE,
  USD_TO_RMB_RATE,
  USD_TO_SGD_RATE,
} from "@/lib/i18n";

export default function GuestCheckoutPage() {
  const router = useRouter();
  const {
    locale,
    cart,
    products,
    shippingZones,
    calculateShippingCents,
    createCheckoutSession,
    confirmSandboxPayment,
    cancelSandboxPayment,
    openWechatModal,
  } = useStore();
  const copy = t(locale);

  const enabledZones = shippingZones.filter((z) => z.enabled);
  const [zoneCode, setZoneCode] = useState<ShippingZoneCode>(
    enabledZones[0]?.code || "SEA_SG_MY"
  );
  const [email, setEmail] = useState("collector@example.sg");
  const [fullName, setFullName] = useState("Claire Lim");
  const [phone, setPhone] = useState("+65 9876 5432");
  const [line1, setLine1] = useState("391 Orchard Road, #18-04 Ngee Ann City");
  const [city, setCity] = useState("Singapore");
  const [stateRegion, setStateRegion] = useState("Central");
  const [postalCode, setPostalCode] = useState("238872");
  const [country, setCountry] = useState("Singapore");

  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [activeSession, setActiveSession] =
    useState<CheckoutSessionResult | null>(null);
  const [acceptedCustoms, setAcceptedCustoms] = useState(true);
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethodType>("paynow");
  const [lockSeconds, setLockSeconds] = useState(30 * 60);
  const [reserving, setReserving] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");

  useEffect(() => {
    if (!checkoutModalOpen || !activeSession) return;
    const computeRemaining = () => {
      const diff = Math.floor(
        (new Date(activeSession.reservationExpiresAt).getTime() - Date.now()) /
          1000
      );
      return Math.max(0, diff);
    };
    setLockSeconds(computeRemaining());
    const interval = window.setInterval(() => {
      setLockSeconds(computeRemaining());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [checkoutModalOpen, activeSession]);

  const enriched = cart
    .map((ci) => {
      const product = products.find((p) => p.id === ci.productId);
      const variant = product?.variants.find((v) => v.id === ci.variantId);
      if (!product || !variant) return null;
      const thumb =
        product.media.find((m) => m.mediaType === "IMAGE")?.thumbnailUrl ||
        product.media[0]?.thumbnailUrl ||
        "/images/bangle-imperial.jpg";
      return { ci, product, variant, thumb };
    })
    .filter(Boolean) as Array<{
    ci: (typeof cart)[number];
    product: (typeof products)[number];
    variant: (typeof products)[number]["variants"][number];
    thumb: string;
  }>;

  const subtotalCents = enriched.reduce(
    (sum, item) => sum + item.variant.priceCentsUsd * item.ci.quantity,
    0
  );
  const shippingCents = calculateShippingCents(subtotalCents, zoneCode);
  const totalCents = subtotalCents + shippingCents;
  const hasUniqueItem = enriched.some((i) => i.product.isUnique);
  const isHighTicket = totalCents >= 300000;

  const lockMin = Math.floor(lockSeconds / 60);
  const lockSec = lockSeconds % 60;

  const handleOpenCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enriched.length === 0 || reserving) return;
    setReserving(true);
    setCheckoutError("");
    try {
      const session = await createCheckoutSession({
        customerEmail: email.trim() || "guest@example.sg",
        shippingZoneCode: zoneCode,
        shippingAddress: {
          fullName,
          line1,
          city,
          state: stateRegion,
          postalCode,
          country,
          phone,
        },
        paymentMethodType: paymentMethod,
      });

      if (session.checkoutUrl) {
        // Real Airwallex Hosted Payment Page redirect when live/sandbox keys are configured
        window.location.href = session.checkoutUrl;
        return;
      }

      setActiveSession(session);
      setCheckoutModalOpen(true);
    } catch (err) {
      setCheckoutError(
        err instanceof Error
          ? err.message
          : "Could not reserve stock for checkout."
      );
    } finally {
      setReserving(false);
    }
  };

  const handleCancelCheckout = async () => {
    if (processing) return;
    const sessionToCancel = activeSession;
    setCheckoutModalOpen(false);
    setActiveSession(null);
    if (sessionToCancel) {
      await cancelSandboxPayment({
        orderNumber: sessionToCancel.order.orderNumber,
        lookupToken: sessionToCancel.order.lookupToken,
      });
    }
  };

  const handleSimulatePayment = async () => {
    if (!activeSession) return;
    setProcessing(true);
    setCheckoutError("");
    try {
      const order = await confirmSandboxPayment({
        orderNumber: activeSession.order.orderNumber,
        lookupToken: activeSession.order.lookupToken,
        paymentMethodType: paymentMethod,
      });
      setCheckoutModalOpen(false);
      setActiveSession(null);
      router.push(
        `/orders/lookup?orderNumber=${encodeURIComponent(
          order.orderNumber
        )}&token=${encodeURIComponent(order.lookupToken)}&fresh=1`
      );
    } catch (err) {
      setCheckoutError(
        err instanceof Error
          ? err.message
          : "Checkout failed. Please review your cart and try again."
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <StoreShell>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <Link
          href="/#collection"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-jade-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{copy.continueShopping}</span>
        </Link>

        <div className="mt-4">
          <h1 className="font-editorial text-3xl font-semibold text-jade-950 sm:text-4xl">
            {copy.checkoutTitle}
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            {copy.checkoutNoAccount}
          </p>
        </div>

        {enriched.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-stone-warm bg-white px-6 py-16 text-center">
            <h2 className="font-editorial text-2xl font-semibold text-jade-950">
              {copy.cartEmptyTitle}
            </h2>
            <p className="mt-2 text-sm text-ink-muted">{copy.cartEmptyDesc}</p>
            <Link
              href="/#collection"
              className="mt-6 inline-flex rounded-full bg-jade-900 px-6 py-3 text-sm font-medium text-white hover:bg-jade-800"
            >
              {copy.heroCtaPrimary}
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleOpenCheckout}
            className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12"
          >
            {/* Left: Contact, Shipping Address & Zone Selection */}
            <div className="space-y-6 lg:col-span-7">
              <div className="rounded-2xl border border-stone-warm bg-white p-6 shadow-2xs">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-jade-900">
                  1. {copy.contactDetails}
                </h2>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-ink-muted">
                      {locale === "en"
                        ? "Email for Order Confirmation & Lookup Link *"
                        : "接收订单确认与私密查询链接的邮箱 *"}
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-warm bg-alabaster/50 px-3.5 py-2.5 text-sm focus:border-jade-700 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-muted">
                      {locale === "en" ? "Recipient Full Name *" : "收件人姓名 *"}
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-warm bg-alabaster/50 px-3.5 py-2.5 text-sm focus:border-jade-700 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-muted">
                      {locale === "en"
                        ? "WhatsApp / Mobile (for Courier) *"
                        : "联系电话 / WhatsApp（快递派送）*"}
                    </label>
                    <input
                      type="text"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-warm bg-alabaster/50 px-3.5 py-2.5 text-sm focus:border-jade-700 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-ink-muted">
                      {locale === "en" ? "Street Address *" : "详细地址 *"}
                    </label>
                    <input
                      type="text"
                      required
                      value={line1}
                      onChange={(e) => setLine1(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-warm bg-alabaster/50 px-3.5 py-2.5 text-sm focus:border-jade-700 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-muted">
                      {locale === "en" ? "City *" : "城市 *"}
                    </label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-warm bg-alabaster/50 px-3.5 py-2.5 text-sm focus:border-jade-700 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-ink-muted">
                        {locale === "en" ? "State / Region" : "州 / 地区"}
                      </label>
                      <input
                        type="text"
                        value={stateRegion}
                        onChange={(e) => setStateRegion(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-stone-warm bg-alabaster/50 px-3.5 py-2.5 text-sm focus:border-jade-700 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-ink-muted">
                        {locale === "en" ? "Postal Code" : "邮编"}
                      </label>
                      <input
                        type="text"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-stone-warm bg-alabaster/50 px-3.5 py-2.5 text-sm focus:border-jade-700 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-ink-muted">
                      {locale === "en" ? "Country / Region *" : "国家 / 地区 *"}
                    </label>
                    <input
                      type="text"
                      required
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-warm bg-alabaster/50 px-3.5 py-2.5 text-sm focus:border-jade-700 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* SEA Shipping Zone Selector */}
              <div className="rounded-2xl border border-stone-warm bg-white p-6 shadow-2xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-jade-900">
                    2. {copy.shippingMethod}
                  </h2>
                  <Truck className="h-4 w-4 text-jade-700" />
                </div>

                <div className="mt-4 space-y-3">
                  {enabledZones.map((zone) => {
                    const cost = calculateShippingCents(
                      subtotalCents,
                      zone.code
                    );
                    const selected = zoneCode === zone.code;
                    return (
                      <label
                        key={zone.code}
                        className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-4 transition-all ${
                          selected
                            ? "border-jade-900 bg-jade-50/70 ring-1 ring-jade-900/20"
                            : "border-stone-warm hover:border-jade-700/50"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="radio"
                            name="shippingZone"
                            checked={selected}
                            onChange={() => setZoneCode(zone.code)}
                            className="mt-1 accent-jade-900"
                          />
                          <div>
                            <div className="text-sm font-semibold text-jade-950">
                              {locale === "en" ? zone.nameEn : zone.nameZh}
                            </div>
                            <div className="text-xs text-ink-muted">
                              {locale === "en" ? zone.regionsEn : zone.regionsZh}
                            </div>
                            <div className="mt-1 text-[11px] text-jade-800">
                              {locale === "en"
                                ? `${zone.estimatedDaysEn} · Free over ${formatUsd(zone.freeThresholdCents)}`
                                : `${zone.estimatedDaysZh} · 满 ${formatUsd(zone.freeThresholdCents)} 免运费`}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 text-right text-sm font-semibold text-jade-950">
                          {cost === 0 ? (
                            <span className="text-emerald-700">
                              {copy.freeShipping}
                            </span>
                          ) : (
                            formatUsd(cost)
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: Order Summary & Airwallex Hosted Checkout CTA */}
            <div className="lg:col-span-5">
              <div className="sticky top-24 rounded-2xl border border-stone-warm bg-white p-6 shadow-sm">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-jade-900">
                  {copy.orderSummary}
                </h2>

                <ul className="mt-4 divide-y divide-stone-warm/60">
                  {enriched.map(({ ci, product, variant, thumb }) => (
                    <li key={variant.id} className="flex gap-3.5 py-3.5">
                      <img
                        src={thumb}
                        alt={product.titleEn}
                        className="h-16 w-16 rounded-lg object-cover border border-stone-warm"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-ink line-clamp-1">
                          {locale === "en" ? product.titleEn : product.titleZh}
                        </div>
                        <div className="text-xs text-ink-muted">
                          {locale === "en" ? variant.labelEn : variant.labelZh} ×{" "}
                          {ci.quantity}
                        </div>
                        {product.isUnique && (
                          <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-gold-600">
                            <Lock className="h-3 w-3" />
                            {locale === "en"
                              ? "Atomic 30-min stock lock"
                              : "孤品 30 分钟原子锁库"}
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-semibold text-jade-950">
                        {formatUsd(variant.priceCentsUsd * ci.quantity)}
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 space-y-2 border-t border-stone-warm pt-4 text-sm">
                  <div className="flex justify-between text-ink-muted">
                    <span>{copy.subtotal}</span>
                    <span>{formatUsd(subtotalCents)}</span>
                  </div>
                  <div className="flex justify-between text-ink-muted">
                    <span>{locale === "en" ? "Insured Shipping" : "保价运费"}</span>
                    <span>
                      {shippingCents === 0 ? (
                        <span className="font-medium text-emerald-700">
                          {copy.freeShipping}
                        </span>
                      ) : (
                        formatUsd(shippingCents)
                      )}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between border-t border-stone-warm pt-3">
                    <span className="font-semibold text-ink">
                      {locale === "en" ? "Total (USD)" : "应付总额 (USD)"}
                    </span>
                    <div className="text-right">
                      <div className="font-editorial text-2xl font-semibold text-jade-950">
                        {formatUsd(totalCents)}
                      </div>
                      <div className="text-[11px] text-ink-muted">
                        ≈ {formatSgdApprox(totalCents)} SGD ·{" "}
                        {formatMyrApprox(totalCents)} MYR ·{" "}
                        {formatRmbApprox(totalCents)} RMB
                      </div>
                    </div>
                  </div>
                </div>

                {/* Payment Gateway Assurance */}
                <div className="mt-5 rounded-xl bg-parchment/75 p-3.5 text-xs text-ink-muted">
                  <div className="flex items-center gap-1.5 font-medium text-jade-950">
                    <ShieldCheck className="h-4 w-4 text-jade-700" />
                    <span>
                      {locale === "en"
                        ? "Airwallex Hosted Checkout (SEA & Global)"
                        : "Airwallex 空中云汇安全收银台"}
                    </span>
                  </div>
                  <p className="mt-1 leading-relaxed">
                    {locale === "en"
                      ? "Supports Singapore PayNow, GrabPay, Touch 'n Go, FPX, DANA, GCash, Alipay+, WeChat Pay, and Visa / Mastercard / UnionPay."
                      : "支持新加坡 PayNow、GrabPay、Touch 'n Go、FPX、DANA、支付宝、微信支付及 Visa / 万事达 / 银联卡。"}
                  </p>
                </div>

                {/* High-ticket VIP concierge note */}
                {isHighTicket && (
                  <div className="mt-3 rounded-xl border border-gold-200 bg-gold-50/70 p-3 text-xs text-gold-600">
                    <div className="font-semibold">
                      {locale === "en"
                        ? "High-Value Collector Piece ($3,000+)"
                        : "高货典藏专属提示 ($3,000+)"}
                    </div>
                    <p className="mt-0.5 leading-relaxed text-ink-muted">
                      {locale === "en"
                        ? "Some SEA e-wallets cap single transfers. PayNow, Visa/Mastercard, or our WhatsApp/WeChat concierge (wire / split PayNow) are recommended."
                        : "部分东南亚电子钱包有单笔限额，建议使用 PayNow、信用卡，或联系顾问协助银行转账/分笔支付。"}
                    </p>
                    <button
                      type="button"
                      onClick={() => openWechatModal(enriched[0]?.product)}
                      className="mt-1.5 inline-flex items-center gap-1 font-semibold text-jade-900 underline underline-offset-2 cursor-pointer"
                    >
                      <MessageCircle className="h-3 w-3" />
                      <span>
                        {locale === "en"
                          ? "Message Concierge on WhatsApp / WeChat"
                          : "联系 WhatsApp / 微信顾问"}
                      </span>
                    </button>
                  </div>
                )}

                {/* SEA Customs & Import GST/Duty Disclosure (DAP) */}
                <label className="mt-4 flex items-start gap-2.5 rounded-xl border border-stone-warm bg-alabaster/80 p-3 text-xs text-ink-muted cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={acceptedCustoms}
                    onChange={(e) => setAcceptedCustoms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-jade-900"
                  />
                  <span className="leading-relaxed">
                    {locale === "en" ? (
                      <>
                        <strong className="text-ink">
                          Insured Cross-Border Delivery (DAP):
                        </strong>{" "}
                        Shipped insured via SF Express / DHL. Destination import
                        GST or customs duties (e.g., Singapore 9% GST / Malaysia
                        SST, if applicable) are settled directly with the
                        courier upon clearance.
                      </>
                    ) : (
                      <>
                        <strong className="text-ink">
                          跨境保价直邮与清关说明 (DAP)：
                        </strong>
                        由顺丰国际 / DHL 全额保价发出。目的地进口消费税或关税（如新加坡
                        9% GST、马来西亚 SST 等，如产生）由快递公司清关时向收件人代收。
                      </>
                    )}
                  </span>
                </label>

                {checkoutError && !checkoutModalOpen && (
                  <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                    {checkoutError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!acceptedCustoms || reserving}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-jade-900 py-3.5 text-sm font-medium text-white shadow-sm hover:bg-jade-800 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Lock className="h-4 w-4" />
                  <span>
                    {reserving
                      ? locale === "en"
                        ? "Reserving Stock in PostgreSQL..."
                        : "正在锁定数据库库存..."
                      : copy.openCheckoutBtn}
                  </span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Simulated Airwallex Hosted Checkout Modal (SEA + Global) */}
      {checkoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
            onClick={() => void handleCancelCheckout()}
          />
          <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200">
            {/* Airwallex-style header */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="rounded-md bg-[#612FFF] px-2.5 py-1 text-xs font-bold tracking-wide text-white">
                  Airwallex
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {locale === "en"
                      ? "YUEXI ATELIER · Hosted Checkout Preview"
                      : "月溪玉轩 · Airwallex 托管收银台演示"}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {locale === "en"
                      ? `Cross-Border Acquiring · Expires in ${lockMin}:${lockSec < 10 ? "0" : ""}${lockSec}`
                      : `跨境合规收单 · 锁库倒计时 ${lockMin}:${lockSec < 10 ? "0" : ""}${lockSec}`}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={processing}
                onClick={() => void handleCancelCheckout()}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Atomic Reservation Banner */}
            <div className="flex items-center justify-between bg-emerald-50 border-b border-emerald-200 px-6 py-2.5 text-xs text-emerald-900">
              <span className="flex items-center gap-2 font-medium">
                <Clock className="h-3.5 w-3.5 text-emerald-700" />
                {hasUniqueItem
                  ? locale === "en"
                    ? "Unique jade piece(s) atomically reserved in PostgreSQL for 30 minutes"
                    : "孤品翡翠已在数据库原子锁库 30 分钟，防止超卖"
                  : locale === "en"
                    ? "Inventory reserved for 30 minutes until Airwallex webhook settlement"
                    : "库存已锁定 30 分钟，等待 Airwallex Webhook 确认"}
              </span>
              <span className="font-mono font-semibold">
                {lockMin}:{lockSec < 10 ? "0" : ""}
                {lockSec}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12">
              {/* Summary side */}
              <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-slate-200 pb-4 md:pb-0 md:pr-5">
                <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  {locale === "en" ? "Pay YUEXI ATELIER" : "向月溪玉轩支付"}
                </div>
                <div className="mt-1 text-3xl font-bold text-slate-900">
                  {formatUsd(totalCents)}
                </div>
                {paymentMethod === "paynow" && (
                  <div className="mt-1.5 inline-flex items-center rounded-md bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-800">
                    ≈ {formatSgdApprox(totalCents)} SGD (1 USD ≈{" "}
                    {USD_TO_SGD_RATE} SGD)
                  </div>
                )}
                {paymentMethod === "sea_wallets" && (
                  <div className="mt-1.5 inline-flex items-center rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                    ≈ {formatSgdApprox(totalCents)} SGD /{" "}
                    {formatMyrApprox(totalCents)} MYR
                  </div>
                )}
                {(paymentMethod === "alipay" ||
                  paymentMethod === "wechat_pay") && (
                  <div className="mt-1.5 inline-flex items-center rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
                    ≈ {formatRmbApprox(totalCents)} RMB (1 USD ≈{" "}
                    {USD_TO_RMB_RATE} CNY)
                  </div>
                )}

                <div className="mt-5 space-y-2 text-xs text-slate-600">
                  {enriched.map(({ ci, product, variant }) => (
                    <div
                      key={variant.id}
                      className="flex justify-between gap-2"
                    >
                      <span className="truncate">
                        {locale === "en" ? product.titleEn : product.titleZh} ×
                        {ci.quantity}
                      </span>
                      <span className="font-medium text-slate-900">
                        {formatUsd(variant.priceCentsUsd * ci.quantity)}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t border-slate-100 pt-2">
                    <span>{locale === "en" ? "Shipping" : "保价运费"}</span>
                    <span>
                      {shippingCents === 0
                        ? copy.freeShipping
                        : formatUsd(shippingCents)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Payment method tabs */}
              <div className="md:col-span-7">
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {(
                    [
                      {
                        id: "paynow",
                        label: locale === "en" ? "PayNow SG" : "PayNow",
                        icon: QrCode,
                      },
                      {
                        id: "sea_wallets",
                        label: locale === "en" ? "SEA Wallets" : "东南亚钱包",
                        icon: Wallet,
                      },
                      {
                        id: "alipay",
                        label: locale === "en" ? "Alipay+" : "支付宝",
                        icon: Smartphone,
                      },
                      {
                        id: "wechat_pay",
                        label: locale === "en" ? "WeChat" : "微信支付",
                        icon: QrCode,
                      },
                      {
                        id: "card",
                        label: locale === "en" ? "Cards" : "银行卡",
                        icon: CreditCard,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPaymentMethod(tab.id)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[11px] font-semibold transition-all cursor-pointer ${
                        paymentMethod === tab.id
                          ? "border-[#612FFF] bg-[#612FFF]/8 text-[#4c1d95]"
                          : "border-slate-200 text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      <tab.icon className="h-3.5 w-3.5" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  ))}
                </div>

                {/* Method details */}
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-700">
                  {paymentMethod === "paynow" && (
                    <div className="flex items-center gap-4">
                      <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg border border-purple-200 bg-white text-purple-800">
                        <QrCode className="h-14 w-14" />
                      </div>
                      <div>
                        <div className="font-semibold text-purple-900">
                          {locale === "en"
                            ? "PayNow QR (Singapore) · Lowest Fee (~1%)"
                            : "新加坡 PayNow 扫码支付 · 低费率 (~1%)"}
                        </div>
                        <p className="mt-1 leading-relaxed">
                          {locale === "en"
                            ? `Scan with DBS, OCBC, UOB, or any SG banking app to pay ${formatSgdApprox(totalCents)} SGD instantly. Settled into your Airwallex account.`
                            : `使用星展 (DBS)、华侨 (OCBC)、大华 (UOB) 等新加坡银行 App 扫码支付约 ${formatSgdApprox(totalCents)} 新元，实时入账。`}
                        </p>
                      </div>
                    </div>
                  )}

                  {paymentMethod === "sea_wallets" && (
                    <div>
                      <div className="font-semibold text-emerald-800">
                        {locale === "en"
                          ? "Southeast Asia Local Wallets & Bank Rails"
                          : "东南亚本地电子钱包与网银直连"}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                        {[
                          "GrabPay (SG/MY)",
                          "Touch 'n Go (MY)",
                          "FPX Banking (MY)",
                          "DANA / GoPay (ID)",
                          "TrueMoney (TH)",
                          "GCash (PH)",
                        ].map((w) => (
                          <span
                            key={w}
                            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700"
                          >
                            {w}
                          </span>
                        ))}
                      </div>
                      <p className="mt-2 leading-relaxed text-slate-600">
                        {locale === "en"
                          ? `Auto-converts ${formatUsd(totalCents)} USD to buyer's local currency (e.g. ${formatMyrApprox(totalCents)} MYR at 1 USD ≈ ${USD_TO_MYR_RATE} MYR).`
                          : `自动将 ${formatUsd(totalCents)} 美元折算为买家当地货币（如约 ${formatMyrApprox(totalCents)} 马币）。`}
                      </p>
                    </div>
                  )}

                  {paymentMethod === "alipay" && (
                    <div>
                      <div className="font-semibold text-[#1677FF]">
                        {locale === "en"
                          ? "Alipay / Alipay+ Cross-Border Checkout"
                          : "支付宝 / Alipay+ 跨境自动汇兑支付"}
                      </div>
                      <p className="mt-1.5 leading-relaxed">
                        {locale === "en"
                          ? `Supports Mainland Alipay, AlipayHK, and Alipay+ partner wallets across SEA. Authorizes ≈ ${formatRmbApprox(totalCents)} RMB.`
                          : `支持中国大陆支付宝、AlipayHK 及东南亚 Alipay+ 合作钱包，实时折算约 ${formatRmbApprox(totalCents)} 人民币。`}
                      </p>
                    </div>
                  )}

                  {paymentMethod === "wechat_pay" && (
                    <div className="flex items-center gap-4">
                      <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-white text-emerald-700">
                        <QrCode className="h-14 w-14" />
                      </div>
                      <div>
                        <div className="font-semibold text-emerald-700">
                          {locale === "en"
                            ? "WeChat Pay Web QR Checkout"
                            : "微信扫码支付"}
                        </div>
                        <p className="mt-1 leading-relaxed">
                          {locale === "en"
                            ? `Scan with WeChat to pay ≈ ${formatRmbApprox(totalCents)} RMB (settled via Airwallex cross-border acquiring).`
                            : `微信扫一扫支付约 ${formatRmbApprox(totalCents)} 人民币（Airwallex 合规跨境收单结算）。`}
                        </p>
                      </div>
                    </div>
                  )}

                  {paymentMethod === "card" && (
                    <div className="space-y-2.5">
                      <div>
                        <label className="text-[11px] text-slate-500">
                          {locale === "en"
                            ? "Visa / Mastercard / UnionPay (3DS2 Enabled)"
                            : "Visa / 万事达 / 银联卡（支持 3DS2 安全验证）"}
                        </label>
                        <input
                          type="text"
                          readOnly
                          value="4242 •••• •••• 4242"
                          className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          readOnly
                          value="12 / 29"
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs"
                        />
                        <input
                          type="text"
                          readOnly
                          value="424"
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {checkoutError && (
                  <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                    {checkoutError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={processing}
                  onClick={() => void handleSimulatePayment()}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#612FFF] py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#5022e0] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {processing
                      ? locale === "en"
                        ? "Processing Airwallex Webhook..."
                        : "正在模拟 Airwallex Webhook 回调..."
                      : locale === "en"
                        ? `Pay ${formatUsd(totalCents)} (Simulate Success)`
                        : `模拟支付成功 (${formatUsd(totalCents)})`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </StoreShell>
  );
}
