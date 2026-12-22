"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  ShieldCheck,
  Video,
  CreditCard,
  Globe2,
  SlidersHorizontal,
  Play,
  Sparkles,
  X,
} from "lucide-react";
import { StoreShell } from "@/components/store/StoreShell";
import { ProductCard } from "@/components/store/ProductCard";
import { Pagination } from "@/components/shared/Pagination";
import { useStore } from "@/context/StoreContext";
import { ProductCategory, ProductMaterial } from "@/lib/types";
import { CATEGORY_LABELS, MATERIAL_LABELS, t } from "@/lib/i18n";

function StorefrontHomeInner() {
  const searchParams = useSearchParams();
  const { locale, products, loadingCatalog, openWechatModal } = useStore();
  const copy = t(locale);

  const typeParam = searchParams.get("type");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ProductCategory | "ALL">("ALL");
  const [material, setMaterial] = useState<ProductMaterial | "ALL">("ALL");
  const [inventoryType, setInventoryType] = useState<
    "ALL" | "UNIQUE" | "VARIANTS"
  >(() => (typeParam === "unique" ? "UNIQUE" : "ALL"));
  const [maxPriceUsd, setMaxPriceUsd] = useState<number>(0);
  const [includeSoldArchive, setIncludeSoldArchive] = useState<boolean>(true);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(6);

  useEffect(() => {
    if (typeParam === "unique") {
      setInventoryType("UNIQUE");
    } else {
      setInventoryType("ALL");
    }
  }, [typeParam]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (p.status === "DRAFT" || p.status === "ARCHIVED") return false;
      const totalStock = p.variants.reduce((sum, v) => sum + v.stockQty, 0);
      const isSoldOut = p.status === "SOLD_OUT" || totalStock === 0;
      if (!includeSoldArchive && isSoldOut) return false;
      if (category !== "ALL" && p.category !== category) return false;
      if (material !== "ALL" && p.material !== material) return false;
      if (inventoryType === "UNIQUE" && !p.isUnique) return false;
      if (inventoryType === "VARIANTS" && p.isUnique) return false;

      const minPriceDollars =
        Math.min(...p.variants.map((v) => v.priceCentsUsd)) / 100;
      if (maxPriceUsd > 0 && minPriceDollars > maxPriceUsd) return false;

      if (q) {
        const haystack = [
          p.titleEn,
          p.titleZh,
          p.descriptionEn,
          p.descriptionZh,
          p.originEn,
          p.originZh,
          p.gradeEn,
          p.gradeZh,
          CATEGORY_LABELS[p.category].en,
          CATEGORY_LABELS[p.category].zh,
          MATERIAL_LABELS[p.material].en,
          MATERIAL_LABELS[p.material].zh,
          ...p.variants.map((v) => `${v.sku} ${v.labelEn} ${v.labelZh}`),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    products,
    query,
    category,
    material,
    inventoryType,
    maxPriceUsd,
    includeSoldArchive,
  ]);

  const hasActiveFilters =
    query.trim() !== "" ||
    category !== "ALL" ||
    material !== "ALL" ||
    inventoryType !== "ALL" ||
    maxPriceUsd > 0 ||
    !includeSoldArchive;

  const resetFilters = () => {
    setQuery("");
    setCategory("ALL");
    setMaterial("ALL");
    setInventoryType("ALL");
    setMaxPriceUsd(0);
    setIncludeSoldArchive(true);
    setPage(1);
  };

  // Reset to page 1 whenever search or filters change
  useEffect(() => {
    setPage(1);
  }, [query, category, material, inventoryType, maxPriceUsd, includeSoldArchive]);

  const paginatedProducts = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredProducts.slice(start, start + pageSize);
  }, [filteredProducts, page, pageSize]);

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
  };

  return (
    <StoreShell>
      {/* Editorial Hero Section */}
      <section className="relative overflow-hidden border-b border-stone-warm bg-parchment">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-jade-900/15 bg-white/80 px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.14em] text-jade-900 uppercase shadow-2xs">
              <Sparkles className="h-3.5 w-3.5 text-gold-600" />
              <span>{copy.heroEyebrow}</span>
            </div>

            <h1 className="mt-5 font-editorial text-4xl font-semibold leading-[1.08] tracking-tight text-jade-950 sm:text-5xl lg:text-6xl">
              {copy.heroTitle}
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-relaxed text-ink-muted sm:text-base">
              {copy.heroDesc}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <a
                href="#collection"
                className="inline-flex items-center justify-center rounded-full bg-jade-900 px-7 py-3.5 text-sm font-medium text-white shadow-sm hover:bg-jade-800 transition-colors"
              >
                {copy.heroCtaPrimary}
              </a>
              <Link
                href="/products/imperial-emerald-jadeite-bangle"
                className="inline-flex items-center gap-2 rounded-full border border-jade-900/25 bg-white px-6 py-3.5 text-sm font-medium text-jade-950 hover:border-jade-900 hover:bg-jade-50 transition-colors"
              >
                <Play className="h-4 w-4 fill-jade-900 text-jade-900" />
                <span>{copy.heroCtaSecondary}</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <Link
              href="/products/imperial-emerald-jadeite-bangle"
              className="group relative block overflow-hidden rounded-3xl border border-stone-warm bg-white shadow-xl"
            >
              <div className="aspect-[16/11] w-full overflow-hidden">
                <img
                  src="/images/hero-jadeite.jpg"
                  alt="Imperial Emerald Jadeite Bangle"
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
              </div>
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-jade-950/90 via-jade-950/45 to-transparent p-5 text-white sm:p-6">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-gold-500/90 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                      {locale === "en" ? "Signature 1/1 Piece" : "镇店孤品 · 1/1"}
                    </span>
                    <h2 className="mt-1.5 font-editorial text-xl font-semibold sm:text-2xl">
                      {locale === "en"
                        ? "Imperial Emerald Burmese Jadeite Bangle"
                        : "冰种阳绿天然缅甸翡翠圆条手镯"}
                    </h2>
                    <p className="text-xs text-alabaster/80">
                      NGTC-2026-884129 · 56.2 mm · $4,850 USD
                    </p>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/95 text-jade-950 shadow-md transition-transform group-hover:scale-110">
                    <Play className="h-4 w-4 fill-current ml-0.5" />
                  </span>
                </div>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Four-Pillar Trust Strip */}
      <section className="border-b border-stone-warm/80 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 divide-y divide-stone-warm/60 px-4 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x sm:px-6 lg:px-8">
          {[
            {
              icon: ShieldCheck,
              title: copy.trustCertTitle,
              sub: copy.trustCertSub,
            },
            {
              icon: Video,
              title: copy.trustVideoTitle,
              sub: copy.trustVideoSub,
            },
            {
              icon: CreditCard,
              title: copy.trustPayTitle,
              sub: copy.trustPaySub,
            },
            {
              icon: Globe2,
              title: copy.trustShipTitle,
              sub: copy.trustShipSub,
            },
          ].map((item, idx) => (
            <div key={idx} className="flex items-start gap-3.5 px-4 py-5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-jade-50 text-jade-800">
                <item.icon className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-jade-950">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  {item.sub}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bilingual Search, Filters & Product Catalog */}
      <section
        id="collection"
        style={{ overflowAnchor: "none" }}
        className="mx-auto max-w-7xl scroll-mt-24 px-4 py-14 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h2 className="font-editorial text-3xl font-semibold text-jade-950 sm:text-4xl">
              {copy.catalogTitle}
            </h2>
            <p className="mt-1.5 text-sm text-ink-muted">
              {copy.catalogSubtitle}
            </p>
          </div>
          <div className="text-xs font-medium text-ink-muted">
            {filteredProducts.length} {copy.piecesFound}
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="mt-7 rounded-2xl border border-stone-warm bg-white p-4 shadow-2xs sm:p-5">
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
            {/* Bilingual Search Input */}
            <div className="relative lg:col-span-5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="w-full rounded-xl border border-stone-warm bg-alabaster/60 py-2.5 pl-10 pr-9 text-sm text-ink placeholder:text-ink-muted/70 focus:border-jade-700 focus:bg-white focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Category Select */}
            <div className="lg:col-span-2">
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as ProductCategory | "ALL")
                }
                className="w-full rounded-xl border border-stone-warm bg-alabaster/60 px-3 py-2.5 text-sm text-ink focus:border-jade-700 focus:bg-white focus:outline-none"
              >
                <option value="ALL">{copy.allCategories}</option>
                {(
                  Object.keys(CATEGORY_LABELS) as Array<ProductCategory>
                ).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat][locale]}
                  </option>
                ))}
              </select>
            </div>

            {/* Material Select */}
            <div className="lg:col-span-3">
              <select
                value={material}
                onChange={(e) =>
                  setMaterial(e.target.value as ProductMaterial | "ALL")
                }
                className="w-full rounded-xl border border-stone-warm bg-alabaster/60 px-3 py-2.5 text-sm text-ink focus:border-jade-700 focus:bg-white focus:outline-none"
              >
                <option value="ALL">{copy.allMaterials}</option>
                {(
                  Object.keys(MATERIAL_LABELS) as Array<ProductMaterial>
                ).map((mat) => (
                  <option key={mat} value={mat}>
                    {MATERIAL_LABELS[mat][locale]}
                  </option>
                ))}
              </select>
            </div>

            {/* Price Ceiling */}
            <div className="lg:col-span-2">
              <select
                value={maxPriceUsd}
                onChange={(e) => setMaxPriceUsd(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-warm bg-alabaster/60 px-3 py-2.5 text-sm text-ink focus:border-jade-700 focus:bg-white focus:outline-none"
              >
                <option value={0}>{copy.noMaxPrice}</option>
                <option value={1000}>≤ $1,000 USD</option>
                <option value={2000}>≤ $2,000 USD</option>
                <option value={3500}>≤ $3,500 USD</option>
                <option value={5000}>≤ $5,000 USD</option>
              </select>
            </div>
          </div>

          {/* Secondary Filter Pills */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-warm/60 pt-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5 text-ink-muted mr-1" />
              {(
                [
                  { id: "ALL", label: copy.allTypes },
                  { id: "UNIQUE", label: copy.onlyUnique },
                  { id: "VARIANTS", label: copy.onlyVariants },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInventoryType(tab.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    inventoryType === tab.id
                      ? "bg-jade-900 text-white"
                      : "bg-parchment text-ink-muted hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={!includeSoldArchive}
                  onChange={(e) => setIncludeSoldArchive(!e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-stone-warm accent-jade-900"
                />
                <span>{copy.inStockOnly}</span>
              </label>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-medium text-jade-800 underline underline-offset-4 hover:text-jade-950 cursor-pointer"
                >
                  {copy.resetFilters}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Product Grid */}
        {loadingCatalog && products.length === 0 ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={`skel-${idx}`}
                className="overflow-hidden rounded-2xl border border-stone-warm bg-white"
              >
                <div className="aspect-square w-full animate-pulse bg-parchment" />
                <div
                  style={{ height: "208px" }}
                  className="space-y-3 p-4"
                >
                  <div className="h-3 w-24 animate-pulse rounded bg-parchment" />
                  <div className="h-5 w-4/5 animate-pulse rounded bg-parchment" />
                  <div className="h-3 w-3/5 animate-pulse rounded bg-parchment" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-stone-warm bg-white px-6 py-16 text-center">
            <p className="font-editorial text-2xl font-semibold text-jade-950">
              {locale === "en"
                ? "No matching pieces found"
                : "未找到符合条件的藏品"}
            </p>
            <p className="mt-2 text-sm text-ink-muted">
              {locale === "en"
                ? "Try clearing a filter or searching in English/Chinese, or reach our concierge for bespoke sourcing."
                : "可尝试清除筛选条件、切换中英文关键词，或联系微信品鉴顾问定制寻货。"}
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-full bg-jade-900 px-5 py-2.5 text-xs font-medium text-white hover:bg-jade-800 cursor-pointer"
              >
                {copy.resetFilters}
              </button>
              <button
                type="button"
                onClick={() => openWechatModal(null)}
                className="rounded-full border border-jade-900/25 bg-white px-5 py-2.5 text-xs font-medium text-jade-900 hover:bg-jade-50 cursor-pointer"
              >
                {copy.inquireConcierge}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div
              style={{ overflowAnchor: "none" }}
              className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
            >
              {Array.from({
                length:
                  filteredProducts.length > pageSize
                    ? pageSize
                    : paginatedProducts.length,
              }).map((_, slotIdx) => {
                const product = paginatedProducts[slotIdx];
                if (product) {
                  return (
                    <div key={`slot-${slotIdx}`} className="flex flex-col">
                      <ProductCard product={product} />
                    </div>
                  );
                }
                return (
                  <div
                    key={`slot-${slotIdx}`}
                    aria-hidden="true"
                    style={{ flexDirection: "column" }}
                    className="hidden sm:flex flex-col overflow-hidden rounded-2xl border border-transparent invisible pointer-events-none select-none"
                  >
                    <div className="aspect-square w-full shrink-0" />
                    <div
                      style={{ height: "208px" }}
                      className="w-full shrink-0"
                    />
                  </div>
                );
              })}
            </div>
            <Pagination
              page={page}
              pageSize={pageSize}
              totalItems={filteredProducts.length}
              pageSizeOptions={[6, 9, 12]}
              onPageChange={handlePageChange}
              onPageSizeChange={setPageSize}
              locale={locale}
              variant="store"
              itemLabelEn="pieces"
              itemLabelZh="件藏品"
            />
          </>
        )}
      </section>
    </StoreShell>
  );
}

export default function StorefrontHomePage() {
  return (
    <Suspense
      fallback={
        <StoreShell>
          <div className="mx-auto max-w-7xl px-4 py-20 text-center text-sm text-ink-muted">
            Loading collection...
          </div>
        </StoreShell>
      }
    >
      <StorefrontHomeInner />
    </Suspense>
  );
}
