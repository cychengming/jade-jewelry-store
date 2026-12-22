"use client";

import React, { useState } from "react";
import {
  X,
  Copy,
  Check,
  MessageCircle,
  Mail,
  ExternalLink,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";

function StylizedWeChatQrSvg() {
  const cells = [
    "11111110101101111111",
    "10000010011001000001",
    "10111010100101011101",
    "10111010111001011101",
    "10111010010101011101",
    "10000010101001000001",
    "11111110101011111111",
    "00000000110100000000",
    "10110111001011011010",
    "01101001100100101101",
    "11010110011011010011",
    "00101101100101101100",
    "00000000101101010110",
    "11111110010110101001",
    "10000010111001011101",
    "10111010001110100110",
    "10111010110010110011",
    "10111010011011001100",
    "10000010100100110101",
    "11111110110101011011",
  ];
  return (
    <svg
      viewBox="0 0 220 220"
      className="h-40 w-40 rounded-lg bg-white p-2 shadow-inner border border-stone-warm"
      aria-label="Seller WeChat QR Code"
    >
      {cells.map((row, r) =>
        row.split("").map((val, c) =>
          val === "1" ? (
            <rect
              key={`${r}-${c}`}
              x={10 + c * 10}
              y={10 + r * 10}
              width="9"
              height="9"
              rx="1.5"
              fill="#11382c"
            />
          ) : null
        )
      )}
      <rect
        x="86"
        y="86"
        width="48"
        height="48"
        rx="10"
        fill="#faf8f4"
        stroke="#11382c"
        strokeWidth="2.5"
      />
      <text
        x="110"
        y="117"
        textAnchor="middle"
        fontSize="22"
        fontWeight="600"
        fill="#11382c"
        fontFamily="serif"
      >
        玉
      </text>
    </svg>
  );
}

export function WeChatModal() {
  const {
    locale,
    wechatModalOpen,
    wechatModalProduct,
    closeWechatModal,
    contactSettings,
  } = useStore();
  const [copiedId, setCopiedId] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);

  if (!wechatModalOpen) return null;

  const sku = wechatModalProduct?.variants[0]?.sku;
  const cert = wechatModalProduct?.certificate?.certNumber;
  const inquiryMessage = wechatModalProduct
    ? locale === "en"
      ? `${contactSettings.defaultInquiryEn} "${wechatModalProduct.titleEn}" (SKU: ${sku}${cert ? `, Cert: ${cert}` : ""}).`
      : `${contactSettings.defaultInquiryZh}「${wechatModalProduct.titleZh}」（货号：${sku}${cert ? `，证书：${cert}` : ""}）。`
    : locale === "en"
      ? contactSettings.defaultInquiryEn
      : contactSettings.defaultInquiryZh;

  const whatsappDigits = contactSettings.whatsapp.replace(/[^0-9]/g, "");
  const whatsappUrl = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(inquiryMessage)}`;

  const copyText = (text: string, type: "id" | "msg") => {
    navigator.clipboard?.writeText(text);
    if (type === "id") {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } else {
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 1800);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-jade-950/55 backdrop-blur-xs"
        onClick={closeWechatModal}
      />

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-stone-warm bg-alabaster shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between bg-jade-950 px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <MessageCircle className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="font-editorial text-xl font-semibold leading-none">
                {locale === "en"
                  ? "WhatsApp & WeChat Concierge"
                  : "WhatsApp / 微信一对一品鉴顾问"}
              </h2>
              <p className="mt-0.5 text-[11px] text-alabaster/70">
                {locale === "en"
                  ? "Live daylight videos · Bangle sizing · VIP PayNow / Wire"
                  : "自然光细节视频 · 圈口测算 · 高货大额支付协助"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeWechatModal}
            className="rounded-full p-1.5 text-alabaster/70 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Primary SEA WhatsApp CTA */}
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-between rounded-xl bg-[#128C7E] px-4 py-3 text-white shadow-xs hover:bg-[#0f766a] transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <MessageCircle className="h-5 w-5 fill-white/15" />
              <div className="text-left">
                <div className="text-sm font-semibold leading-tight">
                  {locale === "en"
                    ? "Chat Instantly on WhatsApp"
                    : "点击立即打开 WhatsApp 咨询"}
                </div>
                <div className="text-[11px] text-emerald-100">
                  {contactSettings.whatsapp} ·{" "}
                  {locale === "en"
                    ? "Pre-filled with this piece"
                    : "自动带入当前藏品货号与证书号"}
                </div>
              </div>
            </div>
            <ExternalLink className="h-4 w-4 shrink-0" />
          </a>

          {/* WeChat QR Area */}
          <div className="flex flex-col items-center rounded-xl border border-stone-warm bg-white p-4 text-center">
            {contactSettings.wechatQrCustomUrl ? (
              <img
                src={contactSettings.wechatQrCustomUrl}
                alt="WeChat QR"
                className="h-40 w-40 rounded-lg object-cover border border-stone-warm"
              />
            ) : (
              <StylizedWeChatQrSvg />
            )}

            <p className="mt-2.5 text-xs text-ink-muted">
              {locale === "en"
                ? contactSettings.wechatQrLabelEn
                : contactSettings.wechatQrLabelZh}
            </p>

            {/* Copyable WeChat ID */}
            <div className="mt-2.5 flex items-center gap-2 rounded-full border border-jade-900/15 bg-jade-50 px-4 py-1.5">
              <span className="text-xs text-jade-800">
                {locale === "en" ? "WeChat ID:" : "微信号："}
              </span>
              <span className="font-mono text-xs font-semibold text-jade-950">
                {contactSettings.wechatId}
              </span>
              <button
                type="button"
                onClick={() => copyText(contactSettings.wechatId, "id")}
                className="ml-1 inline-flex items-center gap-1 rounded-full bg-jade-900 px-2.5 py-0.5 text-[11px] font-medium text-white hover:bg-jade-800 cursor-pointer"
              >
                {copiedId ? (
                  <>
                    <Check className="h-3 w-3" />
                    <span>{locale === "en" ? "Copied" : "已复制"}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>{locale === "en" ? "Copy" : "复制"}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Pre-filled inquiry message */}
          <div className="rounded-xl border border-stone-warm bg-parchment/60 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                {locale === "en" ? "Ready-to-Send Inquiry" : "快捷咨询话术"}
              </span>
              <button
                type="button"
                onClick={() => copyText(inquiryMessage, "msg")}
                className="inline-flex items-center gap-1 text-xs font-medium text-jade-800 hover:text-jade-950 cursor-pointer"
              >
                {copiedMsg ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>{locale === "en" ? "Copied!" : "已复制"}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>{locale === "en" ? "Copy text" : "复制话术"}</span>
                  </>
                )}
              </button>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink">
              {inquiryMessage}
            </p>
          </div>

          {/* Email link */}
          <a
            href={`mailto:${contactSettings.email}?subject=${encodeURIComponent(
              wechatModalProduct
                ? locale === "en"
                  ? `Inquiry: ${wechatModalProduct.titleEn}`
                  : `藏品咨询：${wechatModalProduct.titleZh}`
                : locale === "en"
                  ? "Jade Concierge Inquiry"
                  : "珠宝品鉴咨询"
            )}&body=${encodeURIComponent(inquiryMessage)}`}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-stone-warm bg-white px-3 py-2 text-xs font-medium text-ink hover:border-jade-700 transition-colors"
          >
            <Mail className="h-3.5 w-3.5 text-jade-800" />
            <span>
              {locale === "en"
                ? `Email Concierge (${contactSettings.email})`
                : `邮件咨询 (${contactSettings.email})`}
            </span>
          </a>
        </div>
      </div>
    </div>
  );
}
