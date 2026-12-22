"use client";

import React from "react";
import Link from "next/link";
import {
  ShoppingBag,
  MessageCircle,
  PackageSearch,
  Globe,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { t } from "@/lib/i18n";

export function StoreHeader() {
  const { locale, setLocale, cart, setCartOpen, openWechatModal } = useStore();
  const copy = t(locale);
  const totalCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <header className="sticky top-0 z-40 border-b border-stone-warm/80 bg-alabaster/92 backdrop-blur-md">
      {/* Subtle top currency / payment banner */}
      <div className="bg-jade-950 text-alabaster/90 text-[11px] tracking-wide">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5 sm:px-6 lg:px-8">
          <p className="truncate">
            {locale === "en"
              ? "Insured SEA Express · PayNow, GrabPay, TnG, Alipay+, WeChat Pay & Cards via Airwallex"
              : "顺丰/DHL 保价直邮东南亚 · Airwallex 支持 PayNow / GrabPay / 支付宝 / 微信 / 信用卡"}
          </p>
          <div className="hidden items-center gap-4 sm:flex">
            <button
              type="button"
              onClick={() => openWechatModal(null)}
              className="flex items-center gap-1 text-gold-200 hover:text-white transition-colors cursor-pointer"
            >
              <MessageCircle className="h-3 w-3" />
              <span>{copy.navConcierge}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main navigation bar */}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href="/" className="group flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-jade-900/20 bg-jade-900 text-gold-200 shadow-xs transition-transform group-hover:scale-105">
            <span className="font-editorial text-lg font-semibold leading-none">
              玉
            </span>
          </div>
          <div>
            <div className="font-editorial text-xl font-semibold tracking-[0.14em] text-jade-950 leading-none">
              {copy.brandName}
            </div>
            <div className="mt-0.5 text-[10px] tracking-[0.16em] text-ink-muted uppercase">
              {copy.brandSub}
            </div>
          </div>
        </Link>

        {/* Center Nav */}
        <nav className="hidden items-center gap-8 text-sm font-medium text-ink/80 md:flex">
          <Link
            href="/#collection"
            className="hover:text-jade-800 transition-colors"
          >
            {copy.navCollection}
          </Link>
          <Link
            href="/?type=unique#collection"
            className="hover:text-jade-800 transition-colors"
          >
            {copy.navUnique}
          </Link>
          <Link
            href="/orders/lookup"
            className="flex items-center gap-1.5 hover:text-jade-800 transition-colors"
          >
            <PackageSearch className="h-4 w-4 text-jade-700" />
            <span>{copy.navOrderLookup}</span>
          </Link>
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Bilingual Switcher */}
          <div
            className="inline-flex items-center rounded-full border border-stone-warm bg-white p-0.5 text-xs font-medium shadow-2xs"
            role="group"
            aria-label="Language switcher"
          >
            <button
              type="button"
              onClick={() => setLocale("en")}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 transition-all cursor-pointer ${
                locale === "en"
                  ? "bg-jade-900 text-white shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <Globe className="h-3 w-3" />
              <span>EN</span>
            </button>
            <button
              type="button"
              onClick={() => setLocale("zh")}
              className={`rounded-full px-2.5 py-1 transition-all cursor-pointer ${
                locale === "zh"
                  ? "bg-jade-900 text-white shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              中文
            </button>
          </div>

          {/* Mobile Order Lookup icon */}
          <Link
            href="/orders/lookup"
            title={copy.navOrderLookup}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-warm bg-white text-ink hover:border-jade-700 hover:text-jade-900 transition-colors md:hidden"
          >
            <PackageSearch className="h-4 w-4" />
          </Link>

          {/* WeChat Concierge quick button */}
          <button
            type="button"
            onClick={() => openWechatModal(null)}
            title={copy.navConcierge}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-warm bg-white text-jade-800 hover:border-jade-700 hover:bg-jade-50 transition-colors cursor-pointer"
          >
            <MessageCircle className="h-4 w-4" />
          </button>

          {/* Shopping Bag */}
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="relative flex h-9 items-center gap-2 rounded-full bg-jade-900 px-3.5 text-xs font-medium text-white shadow-xs hover:bg-jade-800 transition-colors cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">
              {locale === "en" ? "Bag" : "购物袋"}
            </span>
            {totalCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gold-500 px-1 text-[11px] font-semibold text-white">
                {totalCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
