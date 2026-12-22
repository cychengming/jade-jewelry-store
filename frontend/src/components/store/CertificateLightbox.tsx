"use client";

import React, { useState } from "react";
import {
  ShieldCheck,
  ZoomIn,
  ZoomOut,
  X,
  Copy,
  Check,
  Award,
} from "lucide-react";
import { ProductCertificate } from "@/lib/types";
import { useStore } from "@/context/StoreContext";
import { t } from "@/lib/i18n";

export function CertificateLightbox({
  certificate,
}: {
  certificate: ProductCertificate;
}) {
  const { locale } = useStore();
  const copy = t(locale);
  const [open, setOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(certificate.certNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <>
      <div className="rounded-2xl border border-jade-900/15 bg-jade-50/55 p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="group relative h-28 w-36 shrink-0 overflow-hidden rounded-xl border border-stone-warm bg-white shadow-2xs cursor-pointer"
          >
            <img
              src={certificate.imageUrl}
              alt={certificate.certNumber}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-jade-950/25 opacity-0 transition-opacity group-hover:opacity-100">
              <span className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-jade-950 shadow-sm">
                <ZoomIn className="h-3 w-3" />
                {locale === "en" ? "Inspect" : "查看大图"}
              </span>
            </div>
          </button>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-jade-800">
              <ShieldCheck className="h-4 w-4 text-jade-700" />
              <span>{copy.certSectionTitle}</span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-semibold text-jade-950">
                {certificate.certNumber}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-full border border-jade-900/15 bg-white px-2 py-0.5 text-[11px] font-medium text-jade-800 hover:bg-jade-100 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3" />
                    <span>{locale === "en" ? "Copied" : "已复制"}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>{locale === "en" ? "Copy ID" : "复制编号"}</span>
                  </>
                )}
              </button>
            </div>

            <p className="mt-1 text-xs font-medium text-ink">
              {locale === "en"
                ? certificate.issuerNameEn
                : certificate.issuerNameZh}{" "}
              · <span className="text-ink-muted">{certificate.issuedDate}</span>
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              {locale === "en"
                ? certificate.verifiedNoteEn
                : certificate.verifiedNoteZh}
            </p>

            <button
              type="button"
              onClick={() => setOpen(true)}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-jade-900 underline underline-offset-4 hover:text-jade-700 cursor-pointer"
            >
              <Award className="h-3.5 w-3.5" />
              <span>{copy.certInspectBtn}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Lightbox Modal */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-jade-950/70 backdrop-blur-xs"
            onClick={() => {
              setOpen(false);
              setZoomed(false);
            }}
          />
          <div className="relative z-10 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-stone-warm bg-alabaster shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-warm bg-white px-5 py-3.5">
              <div>
                <h3 className="font-editorial text-xl font-semibold text-jade-950">
                  {copy.certSectionTitle} ·{" "}
                  <span className="font-mono text-base">
                    {certificate.certNumber}
                  </span>
                </h3>
                <p className="text-xs text-ink-muted">
                  {locale === "en"
                    ? certificate.issuerNameEn
                    : certificate.issuerNameZh}{" "}
                  ({certificate.issuedDate})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-stone-warm bg-alabaster px-3 py-1.5 text-xs font-medium text-ink hover:border-jade-700 cursor-pointer"
                >
                  {zoomed ? (
                    <>
                      <ZoomOut className="h-3.5 w-3.5" />
                      <span>100%</span>
                    </>
                  ) : (
                    <>
                      <ZoomIn className="h-3.5 w-3.5" />
                      <span>175%</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setZoomed(false);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-warm bg-white text-ink-muted hover:text-ink cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-parchment p-5">
              <div className="flex justify-center">
                <img
                  src={certificate.imageUrl}
                  alt={certificate.certNumber}
                  className={`rounded-xl border border-stone-warm bg-white shadow-md transition-transform duration-300 ${
                    zoomed ? "scale-150 origin-top my-10" : "max-h-[58vh] w-auto"
                  }`}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-warm bg-white px-5 py-3.5 text-xs">
              <p className="max-w-xl text-ink-muted">
                {locale === "en"
                  ? certificate.verifiedNoteEn
                  : certificate.verifiedNoteZh}
              </p>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-full bg-jade-900 px-4 py-2 font-medium text-white hover:bg-jade-800 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>{locale === "en" ? "ID Copied" : "编号已复制"}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>
                      {locale === "en"
                        ? `Copy ${certificate.certNumber}`
                        : `复制 ${certificate.certNumber}`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
