"use client";

import React from "react";
import Link from "next/link";
import { MessageCircle, ShieldCheck, Truck, Award } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { t } from "@/lib/i18n";

export function StoreFooter() {
  const { locale, openWechatModal, contactSettings } = useStore();
  const copy = t(locale);

  return (
    <footer className="mt-20 border-t border-jade-900/15 bg-jade-950 text-alabaster/85">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-gold-500/40 bg-jade-900 text-gold-200">
                <span className="font-editorial text-lg font-semibold">玉</span>
              </div>
              <div>
                <div className="font-editorial text-xl font-semibold tracking-[0.14em] text-white">
                  {copy.brandName}
                </div>
                <div className="text-xs text-alabaster/60">{copy.brandSub}</div>
              </div>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-alabaster/70">
              {copy.footerCurrencyNote}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-alabaster/90">
                {locale === "en" ? "PayNow SG" : "PayNow 新加坡扫码"}
              </span>
              <span className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-alabaster/90">
                GrabPay · TnG · FPX
              </span>
              <span className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-alabaster/90">
                {locale === "en"
                  ? "Alipay+ · WeChat Pay"
                  : "支付宝 · 微信支付"}
              </span>
              <span className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-alabaster/90">
                {locale === "en"
                  ? "Visa / Mastercard / UnionPay"
                  : "Visa / 万事达 / 银联卡"}
              </span>
              <span className="rounded-md border border-gold-500/30 bg-gold-500/10 px-2.5 py-1 text-gold-200">
                {locale === "en" ? "Airwallex Checkout" : "Airwallex 安全收银台"}
              </span>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-200">
              {locale === "en" ? "Client Services" : "客户服务"}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-alabaster/75">
              <li>
                <Link
                  href="/#collection"
                  className="hover:text-white transition-colors"
                >
                  {copy.navCollection}
                </Link>
              </li>
              <li>
                <Link
                  href="/orders/lookup"
                  className="hover:text-white transition-colors"
                >
                  {copy.navOrderLookup}
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openWechatModal(null)}
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-gold-200" />
                  <span>
                    {locale === "en"
                      ? `WhatsApp: ${contactSettings.whatsapp}`
                      : `WhatsApp / 微信：${contactSettings.wechatId}`}
                  </span>
                </button>
              </li>
              <li className="text-xs text-alabaster/55">
                {contactSettings.email}
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-200">
              {locale === "en" ? "Atelier Guarantees" : "品质与服务保障"}
            </h3>
            <ul className="mt-4 space-y-3 text-xs text-alabaster/75">
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-200" />
                <span>
                  {locale === "en"
                    ? "100% Natural Grade-A untreated jade with NGTC / GIA lab reports"
                    : "承诺 100% 天然A货无优化，每件附带 NGTC / GIA 鉴定证书"}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Award className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-200" />
                <span>
                  {locale === "en"
                    ? "One-of-a-kind daylight studio video filmed for every unique piece"
                    : "孤品一物一拍自然光高清视频，所见即所得"}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-200" />
                <span>
                  {locale === "en"
                    ? "Fully insured DHL / FedEx / SF Express global shipping"
                    : "全球 DHL / FedEx / 顺丰国际全额保价直邮"}
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-alabaster/50 sm:flex-row">
          <p>
            © 2026{" "}
            {locale === "en"
              ? `${contactSettings.storeNameEn}. All rights reserved.`
              : `${contactSettings.storeNameZh}。保留所有权利。`}
          </p>
          <p>
            {locale === "en"
              ? "Certified Natural Jadeite & Fine Heirloom Jewelry"
              : "天然高货翡翠 · 传世典藏珠宝"}
          </p>
        </div>
      </div>
    </footer>
  );
}
