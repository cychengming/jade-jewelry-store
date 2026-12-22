"use client";

import React from "react";
import Link from "next/link";
import { X, Plus, Minus, Trash2, Lock, Sparkles, ArrowRight } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatRmbApprox, formatSgdApprox, formatUsd, t } from "@/lib/i18n";

export function CartDrawer() {
  const {
    locale,
    cart,
    products,
    cartOpen,
    setCartOpen,
    updateCartQty,
    removeFromCart,
    shippingZones,
  } = useStore();
  const copy = t(locale);

  if (!cartOpen) return null;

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

  const seaZone = shippingZones.find((z) => z.code === "SEA_SG_MY");
  const freeTarget = seaZone?.freeThresholdCents ?? 60000;
  const remainingForFree = Math.max(0, freeTarget - subtotalCents);
  const progressPct = Math.min(100, (subtotalCents / freeTarget) * 100);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-jade-950/45 backdrop-blur-[2px] transition-opacity"
        onClick={() => setCartOpen(false)}
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-alabaster shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-warm px-6 py-4">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-jade-950">
              {copy.cartTitle}
            </h2>
            <p className="text-xs text-ink-muted">
              {enriched.reduce((s, i) => s + i.ci.quantity, 0)}{" "}
              {locale === "en" ? "item(s) selected" : "件已选藏品"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-warm bg-white text-ink-muted hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Free shipping progress */}
        {enriched.length > 0 && seaZone && (
          <div className="border-b border-stone-warm/70 bg-jade-50/70 px-6 py-3">
            <div className="flex items-center justify-between text-xs text-jade-900">
              {remainingForFree === 0 ? (
                <span className="font-medium">
                  {locale === "en"
                    ? "✓ Qualifies for complimentary insured SG & MY express shipping"
                    : "✓ 已享新加坡 / 马来西亚保价特快免运费"}
                </span>
              ) : (
                <span>
                  {locale === "en"
                    ? `Add ${formatUsd(remainingForFree)} more for complimentary SG & MY shipping`
                    : `再添 ${formatUsd(remainingForFree)} 即享新加坡 / 马来西亚免运费`}
                </span>
              )}
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-jade-100">
              <div
                className="h-full rounded-full bg-jade-700 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {enriched.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-parchment text-jade-800">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-editorial text-xl font-semibold text-jade-950">
                {copy.cartEmptyTitle}
              </h3>
              <p className="mt-1.5 max-w-xs text-sm text-ink-muted">
                {copy.cartEmptyDesc}
              </p>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="mt-6 rounded-full bg-jade-900 px-6 py-2.5 text-sm font-medium text-white hover:bg-jade-800 transition-colors cursor-pointer"
              >
                {copy.continueShopping}
              </button>
            </div>
          ) : (
            <ul className="space-y-4">
              {enriched.map(({ ci, product, variant, thumb }) => (
                <li
                  key={variant.id}
                  className="flex gap-4 rounded-xl border border-stone-warm/80 bg-white p-3.5 shadow-2xs"
                >
                  <Link
                    href={`/products/${product.slug}`}
                    onClick={() => setCartOpen(false)}
                    className="h-22 w-22 shrink-0 overflow-hidden rounded-lg bg-parchment"
                  >
                    <img
                      src={thumb}
                      alt={locale === "en" ? product.titleEn : product.titleZh}
                      className="h-full w-full object-cover"
                    />
                  </Link>
                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/products/${product.slug}`}
                          onClick={() => setCartOpen(false)}
                          className="text-sm font-medium text-ink hover:text-jade-800 line-clamp-2"
                        >
                          {locale === "en" ? product.titleEn : product.titleZh}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeFromCart(variant.id)}
                          className="text-ink-muted hover:text-rose-700 p-1 cursor-pointer"
                          title="Remove"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {locale === "en" ? variant.labelEn : variant.labelZh} ·{" "}
                        <span className="font-mono text-[11px]">
                          {variant.sku}
                        </span>
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      {product.isUnique ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gold-50 border border-gold-200 px-2.5 py-0.5 text-[11px] font-medium text-gold-600">
                          <Lock className="h-3 w-3" />
                          {locale === "en" ? "Unique 1/1" : "孤品 1/1"}
                        </span>
                      ) : (
                        <div className="inline-flex items-center rounded-full border border-stone-warm bg-alabaster">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(variant.id, ci.quantity - 1)
                            }
                            className="p-1.5 text-ink-muted hover:text-ink cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-7 text-center text-xs font-medium">
                            {ci.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(variant.id, ci.quantity + 1)
                            }
                            disabled={ci.quantity >= variant.stockQty}
                            className="p-1.5 text-ink-muted hover:text-ink disabled:opacity-35 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      )}

                      <div className="text-right">
                        <div className="text-sm font-semibold text-jade-950">
                          {formatUsd(variant.priceCentsUsd * ci.quantity)}
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        {enriched.length > 0 && (
          <div className="border-t border-stone-warm bg-white px-6 py-5">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-ink">
                {copy.subtotal}
              </span>
              <div className="text-right">
                <div className="font-editorial text-2xl font-semibold text-jade-950">
                  {formatUsd(subtotalCents)}
                </div>
                <div className="text-[11px] text-ink-muted">
                  {locale === "en"
                    ? `≈ ${formatSgdApprox(subtotalCents)} SGD / ${formatRmbApprox(subtotalCents)} RMB at Airwallex Checkout`
                    : `Airwallex 结账参考约 ${formatSgdApprox(subtotalCents)} 新元 / ${formatRmbApprox(subtotalCents)} 人民币`}
                </div>
              </div>
            </div>
            <p className="mt-2 text-xs text-ink-muted">{copy.shippingNote}</p>

            <Link
              href="/checkout"
              onClick={() => setCartOpen(false)}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-jade-900 py-3.5 text-sm font-medium text-white shadow-sm hover:bg-jade-800 transition-colors"
            >
              <span>{copy.proceedCheckout}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
