"use client";

import React from "react";
import Link from "next/link";
import { Play, ShieldCheck, Sparkles } from "lucide-react";
import { Product } from "@/lib/types";
import { useStore } from "@/context/StoreContext";
import {
  CATEGORY_LABELS,
  formatUsd,
  MATERIAL_LABELS,
  pickLocale,
  t,
} from "@/lib/i18n";

export function ProductCard({ product }: { product: Product }) {
  const { locale } = useStore();
  const copy = t(locale);

  const primaryPhoto =
    product.media.find((m) => m.mediaType === "IMAGE")?.thumbnailUrl ||
    product.media[0]?.thumbnailUrl ||
    "/images/bangle-imperial.jpg";
  const hasVideo = product.media.some(
    (m) => m.mediaType === "VIDEO" && m.status === "READY"
  );
  const minPrice = Math.min(...product.variants.map((v) => v.priceCentsUsd));
  const maxPrice = Math.max(...product.variants.map((v) => v.priceCentsUsd));
  const totalStock = product.variants.reduce((sum, v) => sum + v.stockQty, 0);
  const totalAvailable = product.variants.reduce(
    (sum, v) => sum + Math.max(0, v.stockQty - v.reservedQty),
    0
  );
  const isSoldOut = product.status === "SOLD_OUT" || totalStock === 0;
  const isReservedHold = !isSoldOut && totalAvailable === 0;

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-stone-warm/80 bg-white shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:border-jade-800/30 hover:shadow-lg"
    >
      {/* Photo container — absolute inset-0 guarantees an exact 1:1 square crop for any photo dimensions */}
      <div className="relative aspect-square w-full shrink-0 overflow-hidden bg-parchment">
        <img
          src={primaryPhoto}
          alt={locale === "en" ? product.titleEn : product.titleZh}
          className={`absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-105 ${
            isSoldOut ? "opacity-75 grayscale-[25%]" : ""
          }`}
        />

        {/* Top Badges */}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {isSoldOut ? (
            <span className="rounded-full bg-ink/85 px-3 py-1 text-[11px] font-medium tracking-wide text-white backdrop-blur-xs">
              {copy.soldOutBadge}
            </span>
          ) : isReservedHold ? (
            <span className="rounded-full bg-amber-900/90 px-3 py-1 text-[11px] font-medium tracking-wide text-amber-100 backdrop-blur-xs">
              {locale === "en" ? "On Hold · VIP Reserved" : "VIP 预留锁单中"}
            </span>
          ) : product.isUnique ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-jade-950/88 px-3 py-1 text-[11px] font-medium tracking-wide text-gold-200 backdrop-blur-xs">
              <Sparkles className="h-3 w-3" />
              {copy.uniqueBadge}
            </span>
          ) : (
            <span className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-jade-950 backdrop-blur-xs">
              {product.variants.length}{" "}
              {locale === "en" ? "options" : "款规格"}
            </span>
          )}
        </div>

        {/* Bottom Media & Certificate indicators */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
          {hasVideo && (
            <span className="inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
              <Play className="h-3 w-3 fill-current" />
              {copy.videoBadge}
            </span>
          )}
          {product.certificate && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-white/92 px-2.5 py-1 text-[11px] font-medium text-jade-900 shadow-2xs backdrop-blur-xs">
              <ShieldCheck className="h-3 w-3 text-jade-700" />
              {copy.certBadge}
            </span>
          )}
        </div>
      </div>

      {/* Content (strict inline height so every card & placeholder is pixel-identical across EN/ZH) */}
      <div
        style={{ height: "208px" }}
        className="flex shrink-0 flex-col overflow-hidden p-4 sm:p-5"
      >
        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-ink-muted">
          <span className="truncate">{MATERIAL_LABELS[product.material][locale]}</span>
          <span className="ml-2 shrink-0">{CATEGORY_LABELS[product.category][locale]}</span>
        </div>

        <h3
          style={{ height: "56px" }}
          className="mt-1.5 shrink-0 font-editorial text-xl font-semibold leading-snug text-jade-950 group-hover:text-jade-800 transition-colors line-clamp-2"
        >
          {pickLocale(locale, product.titleEn, product.titleZh)}
        </h3>

        <p className="mt-1 h-4 text-xs text-ink-muted line-clamp-1">
          {pickLocale(
            locale,
            `${product.originEn} · ${product.gradeEn}`,
            `${product.originZh} · ${product.gradeZh}`
          )}
        </p>

        <div className="mt-auto flex items-end justify-between gap-2 border-t border-stone-warm/60 pt-3">
          <div className="min-w-0">
            <div className="truncate text-base font-semibold text-jade-950">
              {minPrice === maxPrice
                ? formatUsd(minPrice)
                : `${locale === "en" ? "From " : ""}${formatUsd(minPrice)}`}
            </div>
            <div className="truncate text-[11px] text-ink-muted">
              {isSoldOut
                ? locale === "en"
                  ? "Archived provenance"
                  : "已结缘留档"
                : isReservedHold
                  ? locale === "en"
                    ? "Temporarily reserved"
                    : "已为藏家预留"
                  : product.isUnique
                    ? locale === "en"
                      ? "1 available · Certified"
                      : "孤品现货 · 附权威证书"
                    : `${totalAvailable} ${copy.stockLeft}`}
            </div>
          </div>

          <span className="shrink-0 whitespace-nowrap text-xs font-medium text-jade-800 group-hover:translate-x-0.5 transition-transform">
            {copy.viewPiece} →
          </span>
        </div>
      </div>
    </Link>
  );
}
