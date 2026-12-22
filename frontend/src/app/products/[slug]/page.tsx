"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Lock,
  MessageCircle,
  Play,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from "lucide-react";
import { StoreShell } from "@/components/store/StoreShell";
import { IntroVideoPlayer } from "@/components/store/IntroVideoPlayer";
import { CertificateLightbox } from "@/components/store/CertificateLightbox";
import { useStore } from "@/context/StoreContext";
import {
  CATEGORY_LABELS,
  formatRmbApprox,
  formatSgdApprox,
  formatUsd,
  MATERIAL_LABELS,
  pickLocale,
  t,
} from "@/lib/i18n";

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const { locale, products, cart, addToCart, openWechatModal } = useStore();
  const copy = t(locale);

  const product = useMemo(
    () => products.find((p) => p.slug === params?.slug),
    [products, params?.slug]
  );

  const sortedMedia = useMemo(() => {
    if (!product) return [];
    return [...product.media].sort((a, b) => a.sortOrder - b.sortOrder);
  }, [product]);

  const [activeMediaId, setActiveMediaId] = useState<string>("");
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [justAdded, setJustAdded] = useState(false);

  if (!product) {
    return (
      <StoreShell>
        <div className="mx-auto max-w-3xl px-4 py-24 text-center">
          <h1 className="font-editorial text-3xl font-semibold text-jade-950">
            {locale === "en" ? "Piece Not Found" : "未找到该藏品"}
          </h1>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-jade-900 px-6 py-3 text-sm font-medium text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{copy.continueShopping}</span>
          </Link>
        </div>
      </StoreShell>
    );
  }

  const activeMedia =
    sortedMedia.find((m) => m.id === activeMediaId) || sortedMedia[0];
  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ||
    product.variants.find((v) => v.stockQty - v.reservedQty > 0) ||
    product.variants[0];

  const availableQty = Math.max(
    0,
    activeVariant.stockQty - activeVariant.reservedQty
  );
  const isSoldOut =
    product.status === "SOLD_OUT" || activeVariant.stockQty <= 0;
  const isReservedHold = !isSoldOut && availableQty === 0;
  const isUnavailable = isSoldOut || isReservedHold;
  const alreadyInBagUnique =
    product.isUnique && cart.some((c) => c.variantId === activeVariant.id);

  const handleAddToBag = () => {
    if (isUnavailable) return;
    addToCart(product.id, activeVariant.id, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  };

  return (
    <StoreShell>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        {/* Breadcrumb */}
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/#collection"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-jade-900 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>
              {locale === "en" ? "Back to Collection" : "返回全部藏品"}
            </span>
          </Link>
          <span className="font-mono text-xs text-ink-muted">
            SKU: {activeVariant.sku}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Intro Video Player + Photo Gallery */}
          <div className="lg:col-span-6">
            {activeMedia?.mediaType === "VIDEO" ? (
              <IntroVideoPlayer media={activeMedia} product={product} />
            ) : (
              <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-stone-warm bg-parchment shadow-sm">
                <img
                  src={activeMedia?.playbackUrl || "/images/bangle-imperial.jpg"}
                  alt={locale === "en" ? product.titleEn : product.titleZh}
                  className="absolute inset-0 h-full w-full object-cover object-center"
                />
                {activeMedia?.captionEn && (
                  <div className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-xs text-white backdrop-blur-xs">
                    {locale === "en"
                      ? activeMedia.captionEn
                      : activeMedia.captionZh}
                  </div>
                )}
              </div>
            )}

            {/* Thumbnail Strip */}
            <div className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-5">
              {sortedMedia.map((m) => {
                const isSelected = activeMedia?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setActiveMediaId(m.id)}
                    className={`group relative aspect-square overflow-hidden rounded-xl border-2 transition-all cursor-pointer ${
                      isSelected
                        ? "border-jade-900 ring-2 ring-jade-900/15"
                        : "border-stone-warm/80 hover:border-jade-700/50"
                    }`}
                  >
                    <img
                      src={m.thumbnailUrl}
                      alt={m.captionEn || "Gallery thumbnail"}
                      className="absolute inset-0 h-full w-full object-cover object-center"
                    />
                    {m.mediaType === "VIDEO" && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35 text-white">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-jade-950 shadow-sm">
                          <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                        </span>
                        <span className="mt-1 text-[9px] font-semibold uppercase tracking-wider">
                          {locale === "en" ? "Video" : "视频"}
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Details, Variant Selector, CTAs, Specs & Certificate */}
          <div className="lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              {product.isUnique ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-jade-950 px-3 py-1 text-xs font-medium text-gold-200">
                  <Sparkles className="h-3.5 w-3.5" />
                  {copy.uniqueBadge}
                </span>
              ) : (
                <span className="rounded-full bg-jade-50 border border-jade-900/15 px-3 py-1 text-xs font-medium text-jade-900">
                  {locale === "en"
                    ? "Small-Batch Atelier Edition"
                    : "工坊精选多规格现货"}
                </span>
              )}
              {isSoldOut && (
                <span className="rounded-full bg-ink px-3 py-1 text-xs font-medium text-white">
                  {copy.soldOutBadge}
                </span>
              )}
              {isReservedHold && (
                <span className="rounded-full bg-amber-900 px-3 py-1 text-xs font-medium text-amber-100">
                  {locale === "en" ? "On Hold · VIP Reserved" : "VIP 预留锁单中"}
                </span>
              )}
            </div>

            <h1 className="mt-3 font-editorial text-3xl font-semibold leading-tight text-jade-950 sm:text-4xl">
              {pickLocale(locale, product.titleEn, product.titleZh)}
            </h1>
            <p className="mt-1.5 text-sm text-ink-muted">
              {pickLocale(
                locale,
                `${product.originEn} · ${product.gradeEn}`,
                `${product.originZh} · ${product.gradeZh}`
              )}
            </p>

            {/* Price USD + RMB reference */}
            <div className="mt-5 flex flex-wrap items-baseline gap-3 border-y border-stone-warm/80 py-4">
              <span className="font-editorial text-3xl font-semibold text-jade-950">
                {formatUsd(activeVariant.priceCentsUsd)}
              </span>
              <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                USD
              </span>
              <span className="rounded-full bg-gold-50 border border-gold-200 px-2.5 py-0.5 text-xs text-gold-600">
                {locale === "en"
                  ? `≈ ${formatSgdApprox(activeVariant.priceCentsUsd)} SGD / ${formatRmbApprox(activeVariant.priceCentsUsd)} RMB at Airwallex Checkout`
                  : `Airwallex 结账约 ${formatSgdApprox(activeVariant.priceCentsUsd)} 新元 / ${formatRmbApprox(activeVariant.priceCentsUsd)} 人民币`}
              </span>
            </div>

            {/* Description (safe plain-text with preserved line breaks) */}
            <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-ink/85">
              {pickLocale(locale, product.descriptionEn, product.descriptionZh)}
            </p>

            {/* Hybrid Inventory Selector */}
            <div className="mt-6">
              {product.isUnique ? (
                <div className="flex items-center gap-2.5 rounded-xl border border-gold-200 bg-gold-50/70 px-4 py-3 text-xs text-gold-600">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span className="font-medium">
                    {isSoldOut
                      ? locale === "en"
                        ? "This one-of-a-kind jade piece has been collected. Contact our WhatsApp/WeChat concierge to source a comparable piece."
                        : "此天然孤品已被藏家结缘。欢迎联系 WhatsApp / 微信顾问，为您私定寻找同级别料子。"
                      : isReservedHold
                        ? locale === "en"
                          ? "Currently held on VIP reservation. Message our WhatsApp / WeChat concierge to join the waitlist."
                          : "此孤品目前正为藏家预留锁单中，可联系顾问登记候补。"
                        : copy.uniqueStockNote}
                  </span>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-ink">
                      {copy.selectVariant}
                    </span>
                    <span className="text-xs text-ink-muted">
                      {availableQty > 0
                        ? `${availableQty} ${copy.stockLeft}`
                        : isReservedHold
                          ? locale === "en"
                            ? "Temporarily reserved"
                            : "预留锁单中"
                          : locale === "en"
                            ? "Out of stock"
                            : "暂时缺货"}
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-2">
                    {product.variants.map((v) => {
                      const selected = v.id === activeVariant.id;
                      const varAvail = Math.max(0, v.stockQty - v.reservedQty);
                      const out = varAvail <= 0;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVariantId(v.id)}
                          className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition-all cursor-pointer ${
                            selected
                              ? "border-jade-900 bg-jade-900 text-white shadow-xs"
                              : out
                                ? "border-stone-warm/60 bg-parchment/60 text-ink-muted/60 line-through"
                                : "border-stone-warm bg-white text-ink hover:border-jade-700"
                          }`}
                        >
                          <span className="font-medium">
                            {locale === "en" ? v.labelEn : v.labelZh}
                          </span>
                          <span
                            className={`ml-2 font-mono text-[11px] ${
                              selected ? "text-gold-200" : "text-ink-muted"
                            }`}
                          >
                            {out
                              ? locale === "en"
                                ? "Sold"
                                : "售罄"
                              : formatUsd(v.priceCentsUsd)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                disabled={isUnavailable}
                onClick={handleAddToBag}
                className={`flex flex-1 items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-medium transition-all ${
                  isUnavailable
                    ? "cursor-not-allowed bg-stone-warm text-ink-muted"
                    : "cursor-pointer bg-jade-900 text-white shadow-sm hover:bg-jade-800"
                }`}
              >
                {isSoldOut ? (
                  <span>{copy.soldOutBtn}</span>
                ) : isReservedHold ? (
                  <span>
                    {locale === "en"
                      ? "Reserved — On VIP Hold"
                      : "已预留 · 暂不可拍"}
                  </span>
                ) : justAdded ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>{copy.addedToBag}</span>
                  </>
                ) : alreadyInBagUnique ? (
                  <>
                    <ShoppingBag className="h-4 w-4" />
                    <span>{copy.inBagUnique}</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" />
                    <span>
                      {copy.addToBag} · {formatUsd(activeVariant.priceCentsUsd)}
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => openWechatModal(product)}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-jade-900/30 bg-white px-5 py-3.5 text-sm font-medium text-jade-950 hover:border-jade-900 hover:bg-jade-50 transition-colors cursor-pointer"
              >
                <MessageCircle className="h-4 w-4 text-emerald-700" />
                <span>{copy.inquireConcierge}</span>
              </button>
            </div>

            {/* Shipping & Payment Assurance Micro-bar */}
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="h-3.5 w-3.5 text-jade-700" />
                {locale === "en"
                  ? "2–4 day insured SF Express / DHL to SG, MY & SEA"
                  : "顺丰国际 / DHL 2–4 天保价直邮新马及东南亚"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-jade-700" />
                {locale === "en"
                  ? "PayNow · GrabPay · TnG · Alipay+ · WeChat · Cards (Airwallex)"
                  : "Airwallex 安全支持 PayNow / 东南亚钱包 / 支付宝 / 微信 / 信用卡"}
              </span>
            </div>

            {/* Structured Gemological Specifications */}
            <div className="mt-8 rounded-2xl border border-stone-warm bg-white p-5">
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-jade-900">
                {copy.specsTitle}
              </h2>
              <dl className="mt-3.5 grid grid-cols-1 gap-x-6 gap-y-3 text-xs sm:grid-cols-2">
                {[
                  {
                    label: copy.specCategory,
                    value: CATEGORY_LABELS[product.category][locale],
                  },
                  {
                    label: copy.specMaterial,
                    value: MATERIAL_LABELS[product.material][locale],
                  },
                  {
                    label: copy.specOrigin,
                    value: locale === "en" ? product.originEn : product.originZh,
                  },
                  {
                    label: copy.specGrade,
                    value: locale === "en" ? product.gradeEn : product.gradeZh,
                  },
                  {
                    label: copy.specDimensions,
                    value: product.dimensionsText,
                  },
                  {
                    label: copy.specWeight,
                    value: `${product.weightGrams} g`,
                  },
                ].map((row, idx) => (
                  <div
                    key={idx}
                    className="border-b border-stone-warm/60 pb-2.5"
                  >
                    <dt className="text-[11px] text-ink-muted">{row.label}</dt>
                    <dd className="mt-0.5 font-medium text-ink">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Authenticity Certificate Viewer */}
            {product.certificate && (
              <div className="mt-5">
                <CertificateLightbox certificate={product.certificate} />
              </div>
            )}
          </div>
        </div>
      </div>
    </StoreShell>
  );
}
