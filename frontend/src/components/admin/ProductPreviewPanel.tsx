"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  Play,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Locale, Product } from "@/lib/types";
import {
  CATEGORY_LABELS,
  formatRmbApprox,
  formatSgdApprox,
  formatUsd,
  MATERIAL_LABELS,
  pickLocale,
  t,
} from "@/lib/i18n";
import { BilingualValidationReport } from "@/lib/product-validation";

export function ProductPreviewPanel({
  product,
  report,
}: {
  product: Product;
  report: BilingualValidationReport;
}) {
  const [previewLocale, setPreviewLocale] = useState<Locale>("en");
  const copy = t(previewLocale);

  const primaryPhoto =
    product.media.find((m) => m.mediaType === "IMAGE")?.thumbnailUrl ||
    "/images/bangle-imperial.jpg";
  const hasVideo = product.media.some(
    (m) => m.mediaType === "VIDEO" && m.status === "READY"
  );
  const minPrice = Math.min(...product.variants.map((v) => v.priceCentsUsd));
  const title =
    pickLocale(previewLocale, product.titleEn, product.titleZh).trim() ||
    (previewLocale === "en" ? "(Missing English Title)" : "（未填写中文标题）");
  const subtitle = pickLocale(
    previewLocale,
    `${product.originEn || "Origin"} · ${product.gradeEn || "Grade"}`,
    `${product.originZh || "产地"} · ${product.gradeZh || "鉴定级别"}`
  );
  const description =
    pickLocale(
      previewLocale,
      product.descriptionEn,
      product.descriptionZh
    ).trim() ||
    (previewLocale === "en"
      ? "(No English description entered yet)"
      : "（暂未填写中文详情描述）");

  return (
    <div className="space-y-5">
      {/* Top Preview Switcher + Quality Gate Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <Globe className="h-4 w-4 text-jade-800" />
          <span>Preview Customer Storefront As:</span>
        </div>
        <div className="inline-flex rounded-full border border-slate-200 bg-white p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setPreviewLocale("en")}
            className={`rounded-full px-3.5 py-1 transition-colors cursor-pointer ${
              previewLocale === "en"
                ? "bg-jade-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            English Storefront
          </button>
          <button
            type="button"
            onClick={() => setPreviewLocale("zh")}
            className={`rounded-full px-3.5 py-1 transition-colors cursor-pointer ${
              previewLocale === "zh"
                ? "bg-jade-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            中文商城预览
          </button>
        </div>
      </div>

      {/* Validation Status Banner */}
      {report.blockingForPublish.length > 0 ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
          <div className="flex items-center gap-1.5 font-bold">
            <XCircle className="h-4 w-4 text-rose-700" />
            <span>
              {report.blockingForPublish.length} item(s) required before
              publishing
            </span>
          </div>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-[11px]">
            {report.blockingForPublish.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      ) : report.warnings.length > 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
          <div className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-4 w-4 text-amber-700" />
            <span>
              Publishable, with {report.warnings.length} language/length
              warning(s)
            </span>
          </div>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-[11px]">
            {report.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>
            Bilingual check passed — both EN and 中文 titles, descriptions,
            provenance, and variant labels are complete and cleanly separated.
          </span>
        </div>
      )}

      {/* Two-column Live Customer View */}
      <div className="grid grid-cols-1 gap-6 rounded-2xl border border-stone-warm bg-alabaster p-5 md:grid-cols-12">
        {/* Left: Exact Storefront Catalog Card */}
        <div className="md:col-span-5">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
            1. Storefront Grid Card Preview
          </div>
          <div className="mx-auto max-w-[300px] overflow-hidden rounded-2xl border border-stone-warm/80 bg-white shadow-sm">
            <div className="relative aspect-square w-full overflow-hidden bg-parchment">
              <img
                src={primaryPhoto}
                alt={title}
                className="absolute inset-0 h-full w-full object-cover object-center"
              />
              <div className="absolute left-3 top-3">
                {product.isUnique ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-jade-950/88 px-2.5 py-0.5 text-[10px] font-medium text-gold-200">
                    <Sparkles className="h-3 w-3" />
                    {copy.uniqueBadge}
                  </span>
                ) : (
                  <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-medium text-jade-950">
                    {product.variants.length}{" "}
                    {previewLocale === "en" ? "options" : "款规格"}
                  </span>
                )}
              </div>
              <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between">
                {hasVideo && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] text-white">
                    <Play className="h-2.5 w-2.5 fill-current" />
                    {copy.videoBadge}
                  </span>
                )}
                {product.certificate && (
                  <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-white/92 px-2 py-0.5 text-[10px] font-medium text-jade-900">
                    <ShieldCheck className="h-2.5 w-2.5 text-jade-700" />
                    {copy.certBadge}
                  </span>
                )}
              </div>
            </div>
            <div
              style={{ height: "208px" }}
              className="flex flex-col overflow-hidden p-4"
            >
              <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                <span className="truncate">
                  {MATERIAL_LABELS[product.material][previewLocale]}
                </span>
                <span className="ml-2 shrink-0">
                  {CATEGORY_LABELS[product.category][previewLocale]}
                </span>
              </div>
              <h4
                style={{ height: "56px" }}
                className="mt-1.5 shrink-0 font-editorial text-lg font-semibold leading-snug text-jade-950 line-clamp-2"
              >
                {title}
              </h4>
              <p className="mt-1 h-4 text-[11px] text-ink-muted line-clamp-1">
                {subtitle}
              </p>
              <div className="mt-auto flex items-end justify-between border-t border-stone-warm/60 pt-2.5">
                <div className="text-sm font-semibold text-jade-950">
                  {formatUsd(minPrice)}
                </div>
                <span className="text-[11px] font-medium text-jade-800">
                  {copy.viewPiece} →
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Product Detail Copy & Specs Preview */}
        <div className="md:col-span-7">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
            2. Product Detail Page Copy Preview
          </div>
          <div className="rounded-2xl border border-stone-warm bg-white p-5 shadow-2xs">
            <h3 className="font-editorial text-2xl font-semibold leading-tight text-jade-950">
              {title}
            </h3>
            <p className="mt-1 text-xs text-ink-muted">{subtitle}</p>

            <div className="mt-3 flex flex-wrap items-baseline gap-2 border-y border-stone-warm/70 py-3">
              <span className="font-editorial text-2xl font-semibold text-jade-950">
                {formatUsd(minPrice)}
              </span>
              <span className="text-[11px] text-ink-muted">USD</span>
              <span className="rounded-full bg-gold-50 border border-gold-200 px-2 py-0.5 text-[11px] text-gold-600">
                ≈ {formatSgdApprox(minPrice)} SGD / {formatRmbApprox(minPrice)}{" "}
                RMB
              </span>
            </div>

            {/* Safe multi-paragraph plain-text rendering */}
            <div className="mt-4">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-jade-800">
                {previewLocale === "en" ? "Description" : "藏品详情描述"}
              </div>
              <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-ink/85">
                {description}
              </p>
            </div>

            {/* Variants preview */}
            <div className="mt-4 border-t border-stone-warm/60 pt-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                {previewLocale === "en" ? "Options" : "可选规格"}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {product.variants.map((v) => (
                  <span
                    key={v.id}
                    className="rounded-lg border border-stone-warm bg-alabaster px-2.5 py-1 text-[11px] text-ink"
                  >
                    {pickLocale(previewLocale, v.labelEn, v.labelZh)} ·{" "}
                    <strong>{formatUsd(v.priceCentsUsd)}</strong>
                  </span>
                ))}
              </div>
            </div>

            {/* Specs snippet */}
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-stone-warm/60 pt-3 text-[11px]">
              <div>
                <span className="text-ink-muted">{copy.specDimensions}: </span>
                <span className="font-medium text-ink">
                  {product.dimensionsText}
                </span>
              </div>
              <div>
                <span className="text-ink-muted">{copy.specWeight}: </span>
                <span className="font-medium text-ink">
                  {product.weightGrams} g
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
